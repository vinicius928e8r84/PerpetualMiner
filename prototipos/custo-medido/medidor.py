import json
import os
import threading
import time
import urllib.request
from contextlib import ExitStack, contextmanager

from complemento import voz, voz_da_openai
from complemento.audio_do_cartao import AudioDoCartao
from complemento.imagem_do_cartao import ImagemDoCartao
from complemento.motor import openai_http
from complemento.motor_do_cartao import MotorDoCartao

from etapas import classificar
from geradas import guardar_a_gerada
from precos import Precos

DETALHES_DA_IMAGEM_GERADA = {"qualidade": "quality", "tamanho": "size", "formato": "output_format", "fundo": "background"}


def _segundos_desde(comeco):
    return round(time.monotonic() - comeco, 3)


def _detalhes_da_resposta(etapa, dados):
    if etapa == "imagem_gerada":
        return {nome: dados.get(campo) for nome, campo in DETALHES_DA_IMAGEM_GERADA.items()}
    return {"nivel_de_servico": dados.get("service_tier")}


class Medidor:
    def __init__(self, saida, limite_usd, livro, modo):
        self.limite, self.livro, self.modo = float(limite_usd), livro, modo
        self.gasto_antes = livro.comecar(modo)
        self.gasto_aqui = 0.0
        self.precos = Precos()
        self.frase = None
        self.parou = False
        self.bloqueadas = 0
        self._tranca = threading.Lock()
        self._contagem_da_frase = {}
        self.pasta_das_geradas = os.path.join(saida, "geradas")
        os.makedirs(saida, exist_ok=True)
        self._arquivos = {nome: open(os.path.join(saida, nome + ".jsonl"), "a", encoding="utf-8") for nome in ("chamadas", "rede", "etapas")}

    @property
    def gasto_total(self):
        return self.gasto_antes + self.gasto_aqui

    @property
    def no_limite(self):
        return self.parou or self.gasto_total >= self.limite

    def fechar(self):
        for arquivo in self._arquivos.values():
            arquivo.close()

    def _id(self):
        return self.frase["id"] if self.frase else None

    def gravar(self, nome, registro):
        with self._tranca:
            arquivo = self._arquivos[nome]
            arquivo.write(json.dumps(dict(registro, modo=self.modo, frase=self._id()), ensure_ascii=False) + "\n")
            arquivo.flush()

    def liberar(self, etapa):
        with self._tranca:
            liberada = self.gasto_total < self.limite
            self.parou = self.parou or not liberada
            self.bloqueadas += 0 if liberada else 1
        if not liberada:
            self.gravar("chamadas", {"etapa": etapa, "bloqueada": True, "gasto_total_usd": round(self.gasto_total, 6), "em": time.time()})
        return liberada

    def anotar_o_gasto(self, usd):
        with self._tranca:
            self.gasto_aqui += usd
            total = self.gasto_total
        self.livro.anotar(self.modo, total)
        return round(total, 6)

    def contar(self, etapa):
        with self._tranca:
            chave = (etapa, self._id())
            self._contagem_da_frase[chave] = self._contagem_da_frase.get(chave, 0) + 1
            return self._contagem_da_frase[chave]

    def tentativa_do_texto(self):
        return self.contar("texto")

    def _guardar_a_gerada(self, dados):
        nome = "%s-%s-%d" % (self.modo, self._id(), self.contar("imagem_gerada"))
        return guardar_a_gerada(self.pasta_das_geradas, nome, dados)

    def _preco(self, etapa, modelo, dados):
        uso = dados.get("usage") or {}
        if etapa == "imagem_gerada":
            return self.precos.da_imagem(modelo, uso), uso
        return self.precos.do_texto(modelo, uso), uso

    def resposta(self, original, pedido):
        etapa, registro = classificar(pedido.url, pedido.corpo)
        registro.update(etapa=etapa, modelo=pedido.corpo.get("model"), em=time.time())
        if etapa == "texto":
            registro["tentativa"] = self.tentativa_do_texto()
        if not self.liberar(etapa):
            raise openai_http.ErroDaOpenAI(openai_http.SEM_CREDITO, 402)
        comeco = time.monotonic()
        try:
            dados = original(pedido)
        except Exception as erro:
            self.gravar("chamadas", dict(registro, segundos=_segundos_desde(comeco), usd=0.0, **_o_erro(erro)))
            raise
        segundos = _segundos_desde(comeco)
        (usd, tokens, medido), uso = self._preco(etapa, registro["modelo"], dados)
        registro.update(_detalhes_da_resposta(etapa, dados), segundos=segundos, tokens=tokens, usage=uso, usd=round(usd, 6), medido=medido)
        if etapa == "imagem_gerada":
            registro["arquivo"] = self._guardar_a_gerada(dados)
        self.gravar("chamadas", dict(registro, gasto_total_usd=self.anotar_o_gasto(usd)))
        return dados

    def voz_paga(self, original, base, chave, texto):
        if not self.liberar("voz_de_reserva"):
            raise voz.ErroDaVoz("openai_no_credit")
        registro = {"etapa": "voz_de_reserva", "modelo": voz_da_openai.MODELO, "em": time.time(), "letras": len(texto), "medido": False}
        comeco = time.monotonic()
        try:
            audio = original(base, chave, texto)
        except voz.ErroDaVoz as erro:
            self.gravar("chamadas", dict(registro, erro=erro.codigo, usd=0.0, segundos=_segundos_desde(comeco)))
            raise
        usd = len(texto) * voz_da_openai.DOLARES_POR_MIL_LETRAS / 1000
        self.gravar("chamadas", dict(registro, usd=round(usd, 6), segundos=_segundos_desde(comeco), gasto_total_usd=self.anotar_o_gasto(usd)))
        return audio

    def voz_gratis(self, original, *argumentos):
        registro = {"etapa": "voz_do_google", "usd": 0.0, "erro": None}
        comeco = time.monotonic()
        try:
            return original(*argumentos)
        except voz.ErroDaVoz as falha:
            registro["erro"] = falha.codigo
            raise
        finally:
            self.gravar("chamadas", dict(registro, segundos=_segundos_desde(comeco), em=time.time()))

    def etapa(self, nome, original):
        medidor = self

        def medida(objeto, *argumentos, **opcoes):
            comeco = time.monotonic()
            try:
                return original(objeto, *argumentos, **opcoes)
            finally:
                medidor.gravar("etapas", {"etapa": nome, "segundos": _segundos_desde(comeco)})
        return medida

    def rede(self, original):
        medidor = self

        def aberta(pedido, *argumentos, **opcoes):
            registro = _pedido_de_rede(pedido)
            comeco = time.monotonic()
            try:
                resposta = original(pedido, *argumentos, **opcoes)
            except Exception as erro:
                medidor.gravar("rede", dict(registro, erro=type(erro).__name__, segundos=_segundos_desde(comeco)))
                raise
            return _RespostaMedida(resposta, lambda: medidor.gravar("rede", dict(
                registro, status=getattr(resposta, "status", None), segundos=_segundos_desde(comeco))))
        return aberta

    @contextmanager
    def instalado(self):
        with ExitStack() as pilha:
            for dono, nome, nova in self._trocas():
                pilha.callback(setattr, dono, nome, getattr(dono, nome))
                setattr(dono, nome, nova)
            yield self

    def _trocas(self):
        resposta, paga, gratis = openai_http._Pedido.resposta, voz_da_openai.pedir_o_audio, voz.pedir_o_audio
        return (
            (openai_http._Pedido, "resposta", lambda pedido: self.resposta(resposta, pedido)),
            (voz_da_openai, "pedir_o_audio", lambda base, chave, texto: self.voz_paga(paga, base, chave, texto)),
            (voz, "pedir_o_audio", lambda *argumentos: self.voz_gratis(gratis, *argumentos)),
            (MotorDoCartao, "_o_texto", self.etapa("texto", MotorDoCartao._o_texto)),
            (ImagemDoCartao, "imagem", self.etapa("imagem", ImagemDoCartao.imagem)),
            (AudioDoCartao, "vozes", self.etapa("voz", AudioDoCartao.vozes)),
            (urllib.request, "urlopen", self.rede(urllib.request.urlopen)),
        )


def _o_erro(erro):
    return {"erro": getattr(erro, "codigo", type(erro).__name__), "status": getattr(erro, "status", None), "detalhe": str(erro)[:200]}


def _pedido_de_rede(pedido):
    if isinstance(pedido, urllib.request.Request):
        return {"metodo": pedido.get_method(), "url": pedido.full_url.split("?", 1)[0]}
    return {"metodo": "GET", "url": str(pedido).split("?", 1)[0]}


class _RespostaMedida:
    def __init__(self, resposta, ao_fechar):
        self._resposta, self._ao_fechar, self._fechada = resposta, ao_fechar, False

    def __getattr__(self, nome):
        return getattr(self._resposta, nome)

    def __iter__(self):
        return iter(self._resposta)

    def __enter__(self):
        self._resposta.__enter__()
        return self

    def __exit__(self, *erro):
        try:
            return self._resposta.__exit__(*erro)
        finally:
            self._anotar()

    def close(self):
        try:
            self._resposta.close()
        finally:
            self._anotar()

    def _anotar(self):
        if not self._fechada:
            self._fechada = True
            self._ao_fechar()
