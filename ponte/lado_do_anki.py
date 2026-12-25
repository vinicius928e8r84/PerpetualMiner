import http.client
import json
import secrets
import threading

from complemento.baralhos import OutroPerfil, PerfilSumiu
from complemento.configuracao import ENDERECO
from complemento.pareamento import (
    CABECALHO_DA_ASSINATURA, CABECALHO_DA_PROVA, CABECALHO_DA_SESSAO, CABECALHO_DO_CLIENTE, CABECALHO_DO_NONCE, Selo, assinatura_do_pedido, prova_da_resposta,
    prova_do_servidor,
)

from . import segredo_do_canal
from .atendente_da_ponte import ESPERA_DA_PERGUNTA_S, FEITO, OLA, PERFIL, PROXIMO, SAIR
from .embrulho import desembrulhar, embrulhar, embrulhar_o_erro

ACOES = frozenset((
    "perfil_aberto", "nomes_dos_baralhos", "cartoes_do_baralho", "tipo_de_nota", "tipos_de_nota", "guids_existentes", "adicionar_nota", "gravar_cartao", "cartao_renderizado",
    "nota_gravada", "abrir_no_navegador", "arquivo_de_midia", "criar_tipo_de_nota", "modelos_do_tipo_de_nota", "trocar_o_modelo", "criar_baralhos_da_instalacao_nova",
    "frases_a_corrigir", "gravar_correcao", "entrar_no_perfil_fixo", "trocar_para_o_perfil_fixo",
))
MUDAM_O_PERFIL = frozenset(("entrar_no_perfil_fixo", "trocar_para_o_perfil_fixo"))
PAUSA_S = 1


class PonteNaoConfere(Exception):
    pass


FALHAS_DA_LIGACAO = (OSError, ValueError, LookupError, http.client.HTTPException, PonteNaoConfere)


class PerfilDoPedido:
    def __init__(self, nome):
        self._nome = nome

    def marcado(self):
        return self._nome

    def conferir(self, aberto, existentes):
        if self._nome is None:
            return
        if self._nome not in existentes:
            raise PerfilSumiu(self._nome, aberto)
        if aberto != self._nome:
            raise OutroPerfil(aberto, self._nome)


class _Ligacao:
    def __init__(self, acesso):
        self._acesso = acesso
        desafio = secrets.token_urlsafe(24)
        status, _, corpo = self._mandar(OLA, {"cliente": acesso["cliente"], "desafio": desafio}, lambda corpo: {})
        resposta = json.loads(corpo)
        if status != 200:
            raise PonteNaoConfere()
        self._sessao = resposta["sessao"]
        if resposta["prova"] != prova_do_servidor(acesso["segredo"], desafio, self._sessao):
            raise PonteNaoConfere()

    def _mandar(self, caminho, dados, cabecalhos):
        corpo = json.dumps(dados, ensure_ascii=False).encode("utf-8")
        ligacao = http.client.HTTPConnection(ENDERECO, self._acesso["porta"], timeout=ESPERA_DA_PERGUNTA_S + 10)
        try:
            ligacao.request("POST", caminho, corpo, {"Content-Type": "application/json", **cabecalhos(corpo)})
            resposta = ligacao.getresponse()
            return resposta.status, resposta.headers, resposta.read()
        finally:
            ligacao.close()

    def pedir(self, caminho, dados):
        selo = Selo(self._acesso["segredo"], self._sessao, secrets.token_urlsafe(18))

        def assinado(corpo):
            return {
                CABECALHO_DO_CLIENTE: self._acesso["cliente"], CABECALHO_DA_SESSAO: selo.sessao, CABECALHO_DO_NONCE: selo.nonce,
                CABECALHO_DA_ASSINATURA: assinatura_do_pedido(selo, "POST", caminho, corpo),
            }

        status, cabecalhos, corpo = self._mandar(caminho, dados, assinado)
        if status != 200 or cabecalhos.get(CABECALHO_DA_PROVA) != prova_da_resposta(selo, status, corpo):
            raise PonteNaoConfere()
        return json.loads(corpo)


class LadoDoAnki:
    def __init__(self, arquivo, colecao, logger):
        self._arquivo, self._colecao, self._logger = arquivo, colecao, logger
        self._anki = secrets.token_hex(16)
        self._parar = threading.Event()
        self._thread = threading.Thread(target=self._atender_sempre, name="perpetualminer-canal", daemon=True)

    def iniciar(self):
        self._thread.start()

    def parar(self):
        self._parar.set()
        self._avisar(SAIR, {})

    def perfil_mudou(self):
        self._avisar(PERFIL, {"perfil": self._colecao.perfil_aberto()})

    def _avisar(self, caminho, dados):
        acesso = segredo_do_canal.ler(self._arquivo)
        try:
            if acesso is not None:
                _Ligacao(acesso).pedir(caminho, {"anki": self._anki, **dados})
        except FALHAS_DA_LIGACAO as erro:
            self._logger.debug("canal: o aviso não chegou (%s)", type(erro).__name__)

    def _atender_sempre(self):
        while not self._parar.is_set():
            acesso = segredo_do_canal.ler(self._arquivo)
            try:
                if acesso is not None:
                    self._atender(_Ligacao(acesso))
            except FALHAS_DA_LIGACAO as erro:
                self._logger.debug("canal: a Ponte não respondeu (%s)", type(erro).__name__)
            self._parar.wait(PAUSA_S)

    def _atender(self, ligacao):
        while not self._parar.is_set():
            pedido = ligacao.pedir(PROXIMO, {"anki": self._anki, "perfil": self._colecao.perfil_aberto()})["pedido"]
            if pedido is not None and not self._parar.is_set():
                ligacao.pedir(FEITO, {"anki": self._anki, "numero": pedido["numero"], "resposta": {**self._fazer(pedido), "perfil": self._colecao.perfil_aberto()}})

    def _fazer(self, pedido):
        acao = pedido["acao"]
        try:
            if acao not in ACOES:
                raise PermissionError(acao)
            perfil = PerfilDoPedido(pedido["perfil"])
            self._colecao.fixar_o_perfil(perfil)
            if acao not in MUDAM_O_PERFIL:
                perfil.conferir(self._colecao.perfil_aberto(), self._colecao.perfis())
            return {"valor": embrulhar(getattr(self._colecao, acao)(*desembrulhar(pedido["argumentos"])))}
        except Exception as erro:
            self._logger.info("canal: %s não deu (%s)", acao, type(erro).__name__)
            return {"erro": embrulhar_o_erro(erro)}
