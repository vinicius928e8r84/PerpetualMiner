import base64
import http.client
import json
import re
import socket
import urllib.request
from collections import namedtuple
from urllib.error import HTTPError
from urllib.parse import urlsplit

if __package__:
    from .openai_http import ErroDaOpenAI, contexto_tls
else:
    from openai_http import ErroDaOpenAI, contexto_tls

SERVICO_BASE = None
ROTA_DO_TEXTO = ("POST", "/cartoes/texto")
ROTA_DA_IMAGEM = ("POST", "/cartoes/imagem")
ROTA_DE_CRIAR = ("POST", "/credencial")
ROTA_DE_REVOGAR = ("DELETE", "/credencial")
TEXTO_DO_CARTAO = "texto_do_cartao"
TERMO_ERRADO = "termo_errado"
FRASE_ALTERADA = "frase_alterada"
TEMPO_DO_CARTAO = 45
TEMPO_DA_CREDENCIAL = 20
TETO_DA_RESPOSTA = 4 * 1024 * 1024

SEM_CREDENCIAL = "service_no_credential"
CREDENCIAL_RECUSADA = "service_credential_rejected"
PEDIDO_RECUSADO = "service_request_rejected"
CARTAO_EM_ANDAMENTO = "service_card_in_progress"
CARTAO_DE_OUTRO_PEDIDO = "service_card_mismatch"
CARTAO_SEM_TEXTO = "service_card_without_text"
PEDIDOS_DO_CARTAO_ACABARAM = "service_card_requests_exhausted"
DIA_DA_PESSOA_ACABOU = "service_person_day_limit"
TENTATIVAS_DO_DIA_ACABARAM = "service_person_attempts_limit"
REDE_CHEIA = "service_network_day_limit"
SERVICO_CHEIO = "service_full"
FORNECEDOR_FORA = "service_provider_down"
TEXTO_NAO_SAIU = "service_no_text"
IMAGEM_NAO_SAIU = "service_no_image"
DESLIGADO = "service_off"
FORA_DO_AR = "service_unreachable"
TEMPO_ESGOTADO = "service_timeout"

_RECUSAS = {
    "pedido_invalido": PEDIDO_RECUSADO,
    "sem_credencial": CREDENCIAL_RECUSADA,
    "cartao_em_andamento": CARTAO_EM_ANDAMENTO,
    "cartao_de_outro_pedido": CARTAO_DE_OUTRO_PEDIDO,
    "cartao_sem_texto": CARTAO_SEM_TEXTO,
    "pedidos_do_cartao_acabaram": PEDIDOS_DO_CARTAO_ACABARAM,
    "dia_da_pessoa_acabou": DIA_DA_PESSOA_ACABOU,
    "tentativas_do_dia_acabaram": TENTATIVAS_DO_DIA_ACABARAM,
    "rede_cheia": REDE_CHEIA,
    "servico_cheio": SERVICO_CHEIO,
    "fornecedor_fora": FORNECEDOR_FORA,
    "texto_nao_saiu": TEXTO_NAO_SAIU,
    "imagem_nao_saiu": IMAGEM_NAO_SAIU,
    "desligado": DESLIGADO,
}
_CAMPOS = ("cartao", "frase", "termo", "contexto", "idioma", "nivel", "explicacao", "termo_secundario", "correcao", "cena")
_HORA_EM_UTC = re.compile(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z")
_SEGUNDOS = re.compile(r"[0-9]{1,9}")
_IMAGEM_EMBUTIDA = re.compile(r"data:image/[a-z]+;base64,(.+)", re.DOTALL)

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


def _texto_do_campo(dados, campo):
    texto = dados.get(campo)
    return texto.strip() if isinstance(texto, str) else ""


def _uso(dados):
    restam = dados.get("restam")
    return {"restam": restam} if type(restam) is int and restam >= 0 else {}


def _imagem_em_base64(dados):
    embutida = _IMAGEM_EMBUTIDA.fullmatch(_texto_do_campo(dados, "imagem"))
    try:
        return embutida.group(1) if embutida and base64.b64decode(embutida.group(1), validate=True) else ""
    except ValueError:
        return ""


def _cabe_no_cabecalho(credencial):
    return credencial.isascii() and credencial.isprintable()


def _endereco(cred):
    return cred.get("base") or SERVICO_BASE


def _protege_a_credencial(endereco):
    partes = urlsplit(endereco)
    return partes.scheme == "https" or (partes.scheme, partes.hostname) == ("http", "127.0.0.1")


def _impedimento(cred):
    endereco = _endereco(cred)
    if not (endereco and _protege_a_credencial(endereco)):
        return DESLIGADO
    if not cred.get("segredo"):
        return SEM_CREDENCIAL
    return None if _cabe_no_cabecalho(cred["segredo"]) else CREDENCIAL_RECUSADA


def _pedido(cred, rota, dados):
    metodo, caminho = rota
    cabecalhos = {"Authorization": "Bearer " + cred["segredo"]}
    corpo = None
    if dados is not None:
        cabecalhos["Content-Type"] = "application/json"
        corpo = json.dumps({campo: valor for campo, valor in dados.items() if valor is not None}).encode("utf-8")
    return urllib.request.Request(_endereco(cred) + caminho, data=corpo, method=metodo, headers=cabecalhos)


def _pedir(cred, rota, dados=None, tempo=TEMPO_DO_CARTAO):
    impedimento = _impedimento(cred)
    if impedimento:
        raise ErroDoServico(impedimento)
    resposta, falha = _resposta_ou_falha(_pedido(cred, rota, dados), tempo)
    if falha:
        raise ErroDoServico(falha)
    return resposta


def perguntar(papel, dados, tempo=None):
    if papel != TEXTO_DO_CARTAO:
        raise ErroDoServico(PEDIDO_RECUSADO)
    return dados, tempo or TEMPO_DO_CARTAO


def texto(cred, dados, tempo):
    resposta = _pedir(cred, ROTA_DO_TEXTO, dados, tempo)
    escrito = _texto_do_campo(resposta.dados, "texto")
    if resposta.status == 200 and escrito:
        return escrito, _uso(resposta.dados)
    raise _recusa(resposta)


def imagem(cred, cena, _tamanho=None, _ao_cortar=None):
    resposta = _pedir(cred, ROTA_DA_IMAGEM, {"cartao": cred.get("cartao"), "cena": cena})
    desenhada = _imagem_em_base64(resposta.dados)
    if resposta.status == 200 and desenhada:
        return {"b64_json": desenhada}, {}
    raise _recusa(resposta)


def criar_credencial(token_da_conta, base=None):
    resposta = _pedir({"segredo": token_da_conta, "base": base}, ROTA_DE_CRIAR, tempo=TEMPO_DA_CREDENCIAL)
    credencial = _texto_do_campo(resposta.dados, "credencial")
    if resposta.status != 201 or not credencial:
        raise _recusa(resposta)
    if not _cabe_no_cabecalho(credencial):
        raise ErroDoServico(FORA_DO_AR, resposta.status)
    return credencial


def revogar_credencial(portador, base=None):
    resposta = _pedir({"segredo": portador, "base": base}, ROTA_DE_REVOGAR, tempo=TEMPO_DA_CREDENCIAL)
    if resposta.status != 204:
        raise _recusa(resposta)
