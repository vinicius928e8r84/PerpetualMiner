"""O medidor da medição de custo (#1036): grava cada chamada que o Envio faz, com o `usage` real e o tempo, e trava o gasto.

Envolve, sem mudar o código do produto, só enquanto o roteiro roda:
- `openai_http._Pedido.resposta`: texto do Cartão, triagem, juiz e imagem gerada (o JSON inteiro da resposta, com o `usage`
  que o motor joga fora na imagem, e a `quality` e o `size` que a API escolheu);
- `voz_da_openai.pedir_o_audio`: a voz de reserva (paga pelo número de letras);
- `voz.pedir_o_audio`: a voz do Google (grátis; só o tempo);
- `MotorDoCartao._o_texto`, `ImagemDoCartao.imagem`, `AudioDoCartao.vozes`: o tempo de cada etapa do Cartão;
- `urllib.request.urlopen`: o endereço e o tempo de toda chamada de rede (sem o corpo), para ver se algo pago escapou.

A trava: antes de cada chamada paga, se o gasto somado (o desta rodada e o das anteriores, no `gasto.json`) já chegou ao
limite, a chamada não sai e o Envio recebe `openai_no_credit`, como se o crédito tivesse acabado.
"""
import json
import os
import re
import threading
import time
import urllib.request
from contextlib import ExitStack, contextmanager

from complemento import voz, voz_da_openai
from complemento.audio_do_cartao import AudioDoCartao
from complemento.imagem_do_cartao import ImagemDoCartao
from complemento.motor import openai_http
from complemento.motor_do_cartao import MotorDoCartao

PASTA = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(PASTA))

# Entrada em cache, US$ por 1M de tokens (developers.openai.com/api/docs/pricing). O `precos.json` do motor não a tem;
# um modelo fora daqui paga a entrada em cache pelo preço cheio (a conta erra para mais, nunca para menos).
ENTRADA_EM_CACHE = {"gpt-4o": 1.25, "gpt-4o-mini": 0.075, "gpt-4.1": 0.50, "gpt-4.1-mini": 0.10}
# Um modelo de texto que não está na tabela paga pelo mais caro que ela tem, e a chamada sai marcada.
TEXTO_DESCONHECIDO = {"entrada": 10.0, "saida": 40.0}
# Uma imagem sem `usage` paga como a mais cara que o motor pode pedir (qualidade high, 1536 px), e sai marcada.
IMAGEM_SEM_USAGE_USD = 0.25

JUIZ = "You are an expert visual selector"
TRIAGEM = "You are a classifier"


def ler_os_precos():
    with open(os.path.join(RAIZ, "engine", "precos.json"), encoding="utf-8") as arquivo:
        precos = json.load(arquivo)
    return precos["texto"], precos["imagem"]


class Precos:
    def __init__(self):
        self.texto, self.imagem = ler_os_precos()

    def do_texto(self, modelo, uso):
        tabela = self.texto.get(modelo)
        conhecido = tabela is not None
        tabela = tabela or TEXTO_DESCONHECIDO
        entrada = int(uso.get("prompt_tokens") or 0)
        em_cache = int((uso.get("prompt_tokens_details") or {}).get("cached_tokens") or 0)
        saida = int(uso.get("completion_tokens") or 0)
        cache = ENTRADA_EM_CACHE.get(modelo, tabela["entrada"])
        usd = ((entrada - em_cache) * tabela["entrada"] + em_cache * cache + saida * tabela["saida"]) / 1e6
        return usd, {"entrada": entrada, "em_cache": em_cache, "saida": saida}, conhecido

    def da_imagem(self, modelo, uso):
        tarifa = (self.imagem.get(modelo) or {}).get("tarifa_por_1m_de_tokens")
        if not uso or not tarifa:
            return IMAGEM_SEM_USAGE_USD, {}, False
        detalhe = uso.get("input_tokens_details") or {}
        texto_in = int(detalhe.get("text_tokens") or 0)
        imagem_in = int(detalhe.get("image_tokens") or 0)
        if not detalhe:
            texto_in = int(uso.get("input_tokens") or 0)
        saida = int(uso.get("output_tokens") or 0)
        usd = (texto_in * tarifa["entrada_de_texto"] + imagem_in * tarifa["entrada_de_imagem"] + saida * tarifa["saida_de_imagem"]) / 1e6
        return usd, {"entrada_de_texto": texto_in, "entrada_de_imagem": imagem_in, "saida": saida, "detalhe_da_saida": uso.get("output_tokens_details")}, True


def _partes(mensagem):
    return mensagem if isinstance(mensagem, list) else [{"type": "text", "text": str(mensagem)}]


def classificar(url, corpo):
    """A etapa de uma chamada à OpenAI, pelo endereço e pela instrução de sistema."""
    caminho = url.split("://", 1)[-1].split("/", 1)[-1]
    if caminho.endswith("images/generations"):
        return "imagem_gerada", {"tamanho_pedido": corpo.get("size"), "qualidade_pedida": corpo.get("quality")}
    if not caminho.endswith("chat/completions"):
        return "outra", {"caminho": "/" + caminho}
    sistema = str(corpo["messages"][0]["content"])
    if sistema.startswith(JUIZ):
        partes = _partes(corpo["messages"][1]["content"])
        fotos = [p["image_url"]["url"] for p in partes if p.get("type") == "image_url"]
        modo = re.search(r"Mode: (\w+)", partes[0].get("text", ""))
        return "juiz", {"modo_do_juiz": modo.group(1) if modo else None, "fotos": len(fotos), "bytes_das_fotos": sum(len(f) for f in fotos)}
    if sistema.startswith(TRIAGEM):
        return "triagem", {}
    return "texto", {"bytes_da_instrucao": len(sistema.encode("utf-8"))}


class Medidor:
    def __init__(self, saida, limite_usd, gasto_antes, livro, modo):
        self.saida, self.limite, self.livro, self.modo = saida, float(limite_usd), livro, modo
        self.gasto_antes = float(gasto_antes)
        self.gasto_aqui = 0.0
        self.precos = Precos()
        self.frase = None
        self.parou = False
        self.bloqueadas = 0
        self._tranca = threading.Lock()
        self._textos_da_frase = {}
        os.makedirs(saida, exist_ok=True)
        self._chamadas = open(os.path.join(saida, "chamadas.jsonl"), "a", encoding="utf-8")
        self._rede = open(os.path.join(saida, "rede.jsonl"), "a", encoding="utf-8")
        self._etapas = open(os.path.join(saida, "etapas.jsonl"), "a", encoding="utf-8")

    @property
    def gasto_total(self):
        return self.gasto_antes + self.gasto_aqui

    def fechar(self):
        for arquivo in (self._chamadas, self._rede, self._etapas):
            arquivo.close()

    def _id(self):
        return self.frase["id"] if self.frase else None

    def _gravar(self, arquivo, registro):
        with self._tranca:
            arquivo.write(json.dumps(dict(registro, modo=self.modo, frase=self._id()), ensure_ascii=False) + "\n")
            arquivo.flush()

    def conferir_a_trava(self, etapa):
        with self._tranca:
            if self.gasto_total < self.limite:
                return True
            self.parou = True
            self.bloqueadas += 1
        self._gravar(self._chamadas, {"etapa": etapa, "bloqueada": True, "gasto_total_usd": round(self.gasto_total, 6), "em": time.time()})
        return False

    def anotar_o_gasto(self, usd):
        with self._tranca:
            self.gasto_aqui += usd
            total = self.gasto_total
        self.livro.anotar(self.modo, total)
        return total

    def tentativa_do_texto(self):
        with self._tranca:
            chave = self._id()
            self._textos_da_frase[chave] = self._textos_da_frase.get(chave, 0) + 1
            return self._textos_da_frase[chave]

    # As chamadas à OpenAI que o motor faz por JSON (texto, triagem, juiz, imagem).
    def resposta(self, original, pedido):
        etapa, extra = classificar(pedido.url, pedido.corpo)
        modelo = pedido.corpo.get("model")
        if etapa == "texto":
            extra["tentativa"] = self.tentativa_do_texto()
        if not self.conferir_a_trava(etapa):
            raise openai_http.ErroDaOpenAI(openai_http.SEM_CREDITO, 402)
        comeco, em = time.monotonic(), time.time()
        registro = {"etapa": etapa, "modelo": modelo, "em": em, **extra}
        try:
            dados = original(pedido)
        except openai_http.ErroDaOpenAI as erro:
            self._gravar(self._chamadas, dict(registro, segundos=round(time.monotonic() - comeco, 3), erro=erro.codigo, status=erro.status, usd=0.0))
            raise
        segundos = round(time.monotonic() - comeco, 3)
        uso = dados.get("usage") or {}
        if etapa == "imagem_gerada":
            usd, tokens, medido = self.precos.da_imagem(modelo, uso)
            registro.update(qualidade=dados.get("quality"), tamanho=dados.get("size"), formato=dados.get("output_format"), fundo=dados.get("background"))
        else:
            usd, tokens, medido = self.precos.do_texto(modelo, uso)
            medido = medido and bool(uso)
        total = self.anotar_o_gasto(usd)
        self._gravar(self._chamadas, dict(registro, segundos=segundos, tokens=tokens, usage=uso, usd=round(usd, 6), medido=medido,
                                          gasto_total_usd=round(total, 6)))
        return dados

    def voz_paga(self, original, base, chave, texto):
        if not self.conferir_a_trava("voz_de_reserva"):
            raise voz.ErroDaVoz("openai_no_credit")
        comeco, em = time.monotonic(), time.time()
        try:
            audio = original(base, chave, texto)
        except voz.ErroDaVoz as erro:
            self._gravar(self._chamadas, {"etapa": "voz_de_reserva", "modelo": voz_da_openai.MODELO, "em": em, "erro": erro.codigo, "usd": 0.0,
                                          "segundos": round(time.monotonic() - comeco, 3)})
            raise
        usd = len(texto) * voz_da_openai.DOLARES_POR_MIL_LETRAS / 1000
        total = self.anotar_o_gasto(usd)
        self._gravar(self._chamadas, {"etapa": "voz_de_reserva", "modelo": voz_da_openai.MODELO, "em": em, "letras": len(texto), "usd": round(usd, 6),
                                      "medido": False, "segundos": round(time.monotonic() - comeco, 3), "gasto_total_usd": round(total, 6)})
        return audio

    def voz_gratis(self, original, *argumentos):
        comeco = time.monotonic()
        erro = None
        try:
            return original(*argumentos)
        except voz.ErroDaVoz as falha:
            erro = falha.codigo
            raise
        finally:
            self._gravar(self._chamadas, {"etapa": "voz_do_google", "usd": 0.0, "erro": erro, "segundos": round(time.monotonic() - comeco, 3), "em": time.time()})

    def etapa(self, nome, original):
        medidor = self

        def medida(objeto, *argumentos, **opcoes):
            comeco = time.monotonic()
            try:
                return original(objeto, *argumentos, **opcoes)
            finally:
                medidor._gravar(medidor._etapas, {"etapa": nome, "segundos": round(time.monotonic() - comeco, 3)})
        return medida

    def rede(self, original):
        medidor = self

        def aberta(pedido, *argumentos, **opcoes):
            url = pedido.full_url if isinstance(pedido, urllib.request.Request) else str(pedido)
            metodo = pedido.get_method() if isinstance(pedido, urllib.request.Request) else "GET"
            sem_consulta = url.split("?", 1)[0]
            comeco = time.monotonic()
            try:
                resposta = original(pedido, *argumentos, **opcoes)
            except Exception as erro:
                medidor._gravar(medidor._rede, {"metodo": metodo, "url": sem_consulta, "erro": type(erro).__name__, "segundos": round(time.monotonic() - comeco, 3)})
                raise
            return _RespostaMedida(resposta, lambda: medidor._gravar(medidor._rede, {
                "metodo": metodo, "url": sem_consulta, "status": getattr(resposta, "status", None), "segundos": round(time.monotonic() - comeco, 3)}))
        return aberta

    @contextmanager
    def instalado(self):
        medidor = self
        with ExitStack() as pilha:
            def trocar(dono, nome, nova):
                antiga = getattr(dono, nome)
                setattr(dono, nome, nova)
                pilha.callback(setattr, dono, nome, antiga)

            resposta = openai_http._Pedido.resposta
            trocar(openai_http._Pedido, "resposta", lambda pedido: medidor.resposta(resposta, pedido))
            paga = voz_da_openai.pedir_o_audio
            trocar(voz_da_openai, "pedir_o_audio", lambda base, chave, texto: medidor.voz_paga(paga, base, chave, texto))
            gratis = voz.pedir_o_audio
            trocar(voz, "pedir_o_audio", lambda *argumentos: medidor.voz_gratis(gratis, *argumentos))
            trocar(MotorDoCartao, "_o_texto", self.etapa("texto", MotorDoCartao._o_texto))
            trocar(ImagemDoCartao, "imagem", self.etapa("imagem", ImagemDoCartao.imagem))
            trocar(AudioDoCartao, "vozes", self.etapa("voz", AudioDoCartao.vozes))
            trocar(urllib.request, "urlopen", self.rede(urllib.request.urlopen))
            yield self


class _RespostaMedida:
    """A resposta de rede como veio, que anota o tempo quando é fechada (com `with` ou `close()`)."""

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


class LivroDoGasto:
    """O `gasto.json`: o total gasto em todas as rodadas pagas desta pasta de saída. A trava soma tudo, então rodar de novo
    depois de uma queda não zera o teto."""

    def __init__(self, arquivo):
        self.arquivo = arquivo
        self._tranca = threading.Lock()
        self.dados = self._ler()

    def _ler(self):
        try:
            with open(self.arquivo, encoding="utf-8") as lido:
                return json.load(lido)
        except FileNotFoundError:
            return {"total_usd": 0.0, "por_modo": {}}

    @property
    def total(self):
        return float(self.dados["total_usd"])

    def comecar(self, modo):
        with self._tranca:
            self._base = self.total
            self._base_do_modo = float(self.dados["por_modo"].get(modo, 0.0))
        return self._base

    def anotar(self, modo, total):
        with self._tranca:
            gasto_agora = total - self._base
            self.dados["total_usd"] = round(total, 6)
            self.dados["por_modo"][modo] = round(self._base_do_modo + gasto_agora, 6)
            provisorio = self.arquivo + ".novo"
            with open(provisorio, "w", encoding="utf-8") as escrito:
                json.dump(self.dados, escrito, indent=2)
            os.replace(provisorio, self.arquivo)
