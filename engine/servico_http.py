import http.client
import json
import re
import socket
import urllib.request
from collections import namedtuple
from urllib.error import HTTPError

if __package__:
    from .openai_http import ErroDaOpenAI, contexto_tls
else:
    from openai_http import ErroDaOpenAI, contexto_tls

SERVICO_BASE = None
CAMINHO = "/cartoes/texto"
TEXTO_DO_CARTAO = "texto_do_cartao"
TEMPO_DO_TEXTO = 45
TETO_DA_RESPOSTA = 256 * 1024

SEM_CREDENCIAL = "service_no_credential"
CREDENCIAL_RECUSADA = "service_credential_rejected"
PEDIDO_RECUSADO = "service_request_rejected"
CARTAO_EM_ANDAMENTO = "service_card_in_progress"
CARTAO_DE_OUTRO_PEDIDO = "service_card_mismatch"
PEDIDOS_DO_CARTAO_ACABARAM = "service_card_requests_exhausted"
DIA_DA_PESSOA_ACABOU = "service_person_day_limit"
TENTATIVAS_DO_DIA_ACABARAM = "service_person_attempts_limit"
SERVICO_CHEIO = "service_full"
FORNECEDOR_FORA = "service_provider_down"
TEXTO_NAO_SAIU = "service_no_text"
DESLIGADO = "service_off"
FORA_DO_AR = "service_unreachable"
TEMPO_ESGOTADO = "service_timeout"

_RECUSAS = {
    "pedido_invalido": PEDIDO_RECUSADO,
    "sem_credencial": CREDENCIAL_RECUSADA,
    "cartao_em_andamento": CARTAO_EM_ANDAMENTO,
    "cartao_de_outro_pedido": CARTAO_DE_OUTRO_PEDIDO,
    "pedidos_do_cartao_acabaram": PEDIDOS_DO_CARTAO_ACABARAM,
    "dia_da_pessoa_acabou": DIA_DA_PESSOA_ACABOU,
    "tentativas_do_dia_acabaram": TENTATIVAS_DO_DIA_ACABARAM,
    "servico_cheio": SERVICO_CHEIO,
    "fornecedor_fora": FORNECEDOR_FORA,
    "texto_nao_saiu": TEXTO_NAO_SAIU,
    "desligado": DESLIGADO,
}
_CAMPOS = ("cartao", "frase", "termo", "contexto", "idioma", "nivel", "explicacao")
_HORA_EM_UTC = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z")
_SEGUNDOS = re.compile(r"[0-9]{1,9}")

Volta = namedtuple("Volta", "em segundos", defaults=(None, None))
Resposta = namedtuple("Resposta", "status dados retry_after")


class ErroDoServico(ErroDaOpenAI):
    def __init__(self, codigo, status=None, campo=None, volta=Volta()):
        super().__init__(codigo, status)
        self.campo, self.volta = campo, volta


class _SemRedirecionar(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *_):
        return None


def _que_casa(forma, valor):
    return valor if isinstance(valor, str) and forma.fullmatch(valor) else None


def _objeto(bruto):
    try:
        dados = json.loads(bruto.decode("utf-8"))
    except ValueError:
        return {}
    return dados if isinstance(dados, dict) else {}


def _buscar(pedido, tempo):
    abridor = urllib.request.build_opener(urllib.request.HTTPSHandler(context=contexto_tls()), _SemRedirecionar())
    try:
        resposta = abridor.open(pedido, timeout=tempo)
    except HTTPError as recusa:
        resposta = recusa
    with resposta:
        return Resposta(resposta.status, _objeto(resposta.read(TETO_DA_RESPOSTA)), resposta.headers.get("Retry-After"))


def _falha_da_rede(erro):
    return TEMPO_ESGOTADO if isinstance(getattr(erro, "reason", erro), socket.timeout) else FORA_DO_AR


def _resposta_ou_falha(pedido, tempo):
    try:
        return _buscar(pedido, tempo), None
    except (OSError, http.client.HTTPException) as erro:
        return None, _falha_da_rede(erro)


def _codigo_da_recusa(status, erro):
    conhecida = _RECUSAS.get(erro) if isinstance(erro, str) else None
    if conhecida:
        return conhecida
    return PEDIDO_RECUSADO if 400 <= status < 500 else FORA_DO_AR


def _recusa(resposta):
    status, dados, retry_after = resposta
    campo = dados.get("campo")
    segundos = _que_casa(_SEGUNDOS, retry_after)
    volta = Volta(_que_casa(_HORA_EM_UTC, dados.get("voltaEm")), int(segundos) if segundos else None)
    return ErroDoServico(_codigo_da_recusa(status, dados.get("erro")), status, campo if campo in _CAMPOS else None, volta)


def _texto_da_resposta(dados):
    texto = dados.get("texto")
    return texto.strip() if isinstance(texto, str) else ""


def _uso(dados):
    restam = dados.get("restam")
    return {"restam": restam} if type(restam) is int and restam >= 0 else {}


def cabe_no_cabecalho(credencial):
    return credencial.isascii() and credencial.isprintable()


def _impedimento(cred):
    if not (cred.get("base") or SERVICO_BASE):
        return DESLIGADO
    if not cred.get("segredo"):
        return SEM_CREDENCIAL
    return None if cabe_no_cabecalho(cred["segredo"]) else CREDENCIAL_RECUSADA


def _pedido(cred, dados):
    corpo = json.dumps({campo: valor for campo, valor in dados.items() if valor is not None}).encode("utf-8")
    cabecalhos = {"Authorization": "Bearer " + cred["segredo"], "Content-Type": "application/json"}
    return urllib.request.Request((cred.get("base") or SERVICO_BASE) + CAMINHO, data=corpo, method="POST", headers=cabecalhos)


def perguntar(papel, dados, tempo=None):
    if papel != TEXTO_DO_CARTAO:
        raise ErroDoServico(PEDIDO_RECUSADO)
    return dados, tempo or TEMPO_DO_TEXTO


def texto(cred, dados, tempo):
    impedimento = _impedimento(cred)
    if impedimento:
        raise ErroDoServico(impedimento)
    resposta, falha = _resposta_ou_falha(_pedido(cred, dados), tempo)
    if falha:
        raise ErroDoServico(falha)
    escrito = _texto_da_resposta(resposta.dados)
    if resposta.status == 200 and escrito:
        return escrito, _uso(resposta.dados)
    raise _recusa(resposta)


def imagem(*_):
    raise ErroDoServico(PEDIDO_RECUSADO)
