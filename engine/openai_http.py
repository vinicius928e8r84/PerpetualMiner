import functools
import http.client
import json
import ssl
import time
import urllib.error
import urllib.request
from collections import namedtuple

OPENAI_BASE = "https://api.openai.com"
TEMPO_PADRAO = 120
TEMPO_DA_IMAGEM = 240
REPETICOES_DA_IMAGEM = 2
QUALIDADE_DA_IMAGEM = "high"
ESPERA_ENTRE_TENTATIVAS = 0.5

Paciencia = namedtuple("Paciencia", "tempo repeticoes")
PACIENCIA_DO_TEXTO = Paciencia(TEMPO_PADRAO, 0)

RECUSADA = "openai_key_rejected"
SEM_CREDITO = "openai_no_credit"
LIMITE_DE_USO = "openai_rate_limited"
FORA_DO_AR = "openai_unreachable"
PEDIDO_RECUSADO = "openai_request_rejected"
LIMITE_DO_PLANO = "chatgpt_usage_limit"
PLANO_NAO_SERVE = "chatgpt_not_eligible"
PLANO_RECUSOU = "chatgpt_rejected"
RESPOSTA_INCOMPLETA = "empty_response"
_DO_PLANO = {
    "subscription_sharing_usage_limit_exceeded": LIMITE_DO_PLANO,
    "subscription_sharing_user_not_eligible": PLANO_NAO_SERVE,
    "subscription_sharing_usage_unavailable": FORA_DO_AR,
    "subscription_sharing_user_unavailable": FORA_DO_AR,
    "subscription_sharing_invalid_user": PLANO_RECUSOU,
    "chatpass_v2_scope_not_authorized": PLANO_RECUSOU,
    "chatpass_v2_invalid_authorization_context": PLANO_RECUSOU,
}
IMAGEM_INVALIDA = "openai_invalid_image"
RESPOSTA_CORTADA = (http.client.IncompleteRead,)


class ErroDaOpenAI(Exception):
    def __init__(self, codigo, status=None):
        super().__init__(codigo if status is None else "%s (HTTP %s)" % (codigo, status))
        self.codigo = codigo
        self.status = status


class RespostaCortadaDaOpenAI(ErroDaOpenAI):
    """A OpenAI começou a responder e a resposta chegou pela metade: a chamada pode ter sido cobrada."""


def _ler_ate_o_fim(resposta):
    try:
        return resposta.read()
    except RESPOSTA_CORTADA + (OSError,):
        raise RespostaCortadaDaOpenAI(FORA_DO_AR) from None


@functools.lru_cache(maxsize=None)
def contexto_tls():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        return ssl.create_default_context()


def _classificar(status, detalhe):
    if _imagem_invalida(status, detalhe):
        return IMAGEM_INVALIDA
    if status in (401, 403):
        return RECUSADA
    if status in (402, 429):
        return SEM_CREDITO if status == 402 or _fala_da_cobranca(detalhe) else LIMITE_DE_USO
    if status >= 500:
        return FORA_DO_AR
    return PEDIDO_RECUSADO


def _imagem_invalida(status, detalhe):
    return status == 400 and detalhe.get("code") == "invalid_image_format"


def _fala_da_cobranca(detalhe):
    codigo = str(detalhe.get("code") or detalhe.get("type") or "")
    return "quota" in codigo or "billing" in codigo


def _detalhe_do_erro(erro):
    try:
        detalhe = json.loads(erro.read(65536).decode("utf-8")).get("error") or {}
    except (ValueError, AttributeError, OSError):
        detalhe = {}
    return detalhe if isinstance(detalhe, dict) else {}


def _classificar_do_plano(status, detalhe):
    codigo = _DO_PLANO.get(str(detalhe.get("code") or ""))
    if codigo:
        return codigo
    if _imagem_invalida(status, detalhe):
        return IMAGEM_INVALIDA
    if status in (401, 403):
        return PLANO_RECUSOU
    return FORA_DO_AR if status >= 500 else (LIMITE_DE_USO if status == 429 else PEDIDO_RECUSADO)


class _Pedido:
    def __init__(self, url, segredo, corpo, tempo):
        self.url, self.segredo, self.corpo, self.tempo = url, segredo, corpo, tempo

    def _http(self, aceita=None):
        pedido = urllib.request.Request(self.url, data=json.dumps(self.corpo).encode("utf-8"), method="POST")
        pedido.add_header("Authorization", "Bearer " + self.segredo)
        pedido.add_header("Content-Type", "application/json")
        if aceita:
            pedido.add_header("Accept", aceita)
        return pedido

    def _abrir(self, pedido):
        return urllib.request.urlopen(pedido, timeout=self.tempo, context=contexto_tls())

    def resposta(self):
        pedido = self._http()
        try:
            with self._abrir(pedido) as resposta:
                return json.loads(_ler_ate_o_fim(resposta).decode("utf-8"))
        except urllib.error.HTTPError as erro:
            detalhe = _detalhe_do_erro(erro)
            erro.close()
            raise ErroDaOpenAI(_classificar(erro.code, detalhe), erro.code) from None
        except RESPOSTA_CORTADA:
            raise RespostaCortadaDaOpenAI(FORA_DO_AR) from None
        except (urllib.error.URLError, OSError, ValueError):
            raise ErroDaOpenAI(FORA_DO_AR) from None

    def stream(self):
        pedido = self._http(aceita="text/event-stream")
        try:
            with self._abrir(pedido) as resposta:
                return _LeituraDoStream().ate_o_fim(resposta)
        except urllib.error.HTTPError as erro:
            raise ErroDaOpenAI(_classificar_do_plano(erro.code, _detalhe_do_erro(erro)), erro.code) from None
        except (urllib.error.URLError, OSError, ValueError) + RESPOSTA_CORTADA:
            raise ErroDaOpenAI(FORA_DO_AR) from None


class _LeituraDoStream:
    def __init__(self):
        self.pedacos = []

    def ate_o_fim(self, linhas):
        for linha in linhas:
            if not linha.startswith(b"data:"):
                continue
            evento = json.loads(linha[5:].decode("utf-8"))
            ler = _LEITORES_DO_EVENTO.get(_tipo_do_evento(evento))
            fim = ler(self, evento) if ler else None
            if fim is not None:
                return fim
        raise ErroDaOpenAI(FORA_DO_AR)

    def pedaco(self, evento):
        self.pedacos.append(str(evento.get("delta") or ""))

    def concluida(self, evento):
        return "".join(self.pedacos).strip(), (evento.get("response") or {}).get("usage") or {}

    def falhou(self, evento):
        erro = (evento.get("response") or {}).get("error") or evento.get("error") or evento
        raise ErroDaOpenAI(_classificar_do_plano(500, erro if isinstance(erro, dict) else {}))

    def incompleta(self, evento):
        raise ErroDaOpenAI(RESPOSTA_INCOMPLETA)


_LEITORES_DO_EVENTO = {
    "response.output_text.delta": _LeituraDoStream.pedaco,
    "response.completed": _LeituraDoStream.concluida,
    "response.failed": _LeituraDoStream.falhou,
    "error": _LeituraDoStream.falhou,
    "response.incomplete": _LeituraDoStream.incompleta,
}


def _tipo_do_evento(evento):
    tipo = evento.get("type") if isinstance(evento, dict) else None
    return tipo if isinstance(tipo, str) else None


def sempre_repete(_recusa):
    return True


def _com_repeticoes(enviar, repeticoes, depois_da_recusa=sempre_repete):
    espera = ESPERA_ENTRE_TENTATIVAS
    for tentativa in range(repeticoes + 1):
        try:
            return enviar()
        except ErroDaOpenAI as recusa:
            pode_repetir = depois_da_recusa(recusa)
            if tentativa == repeticoes or not passageira(recusa.codigo, recusa.status):
                raise
            if not pode_repetir:
                raise
        time.sleep(espera)
        espera *= 2


class PerguntaDaResponses(namedtuple("PerguntaDaResponses", "instrucoes mensagem formato_json", defaults=(False,))):
    def corpo(self, modelo):
        corpo = {"model": modelo, "instructions": self.instrucoes, "input": [{"role": "user", "content": self.mensagem}], "store": False, "stream": True}
        if self.formato_json:
            corpo["text"] = {"format": {"type": "json_object"}}
        return corpo


def _base_de(cred):
    return cred.get("base") or OPENAI_BASE


def responder(cred, pergunta, paciencia=PACIENCIA_DO_TEXTO):
    pedido = _Pedido(_base_de(cred) + "/v1/responses", cred["segredo"], pergunta.corpo(cred["modelo"]), paciencia.tempo)
    return _com_repeticoes(pedido.stream, paciencia.repeticoes)


def passageira(codigo, status):
    return codigo == FORA_DO_AR or codigo == LIMITE_DE_USO or status in (408, 409)


class PerguntaDoChat(namedtuple("PerguntaDoChat", "mensagens temperatura formato_json max_tokens", defaults=(None, False, None))):
    def corpo(self, modelo):
        corpo = {"model": modelo, "messages": self.mensagens}
        if self.temperatura is not None:
            corpo["temperature"] = self.temperatura
        if self.formato_json:
            corpo["response_format"] = {"type": "json_object"}
        if self.max_tokens is not None:
            corpo["max_tokens"] = self.max_tokens
        return corpo

    def para_a_responses(self):
        sistema, usuario = self.mensagens
        mensagem = usuario["content"]
        partes = _partes_da_responses(mensagem) if isinstance(mensagem, list) else mensagem
        return PerguntaDaResponses(sistema["content"], partes, self.formato_json)


def _texto_da_primeira_escolha(dados):
    escolha = (dados.get("choices") or [{}])[0] or {}
    return ((escolha.get("message") or {}).get("content") or "").strip()


def completar(cred, pergunta, paciencia=PACIENCIA_DO_TEXTO):
    pedido = _Pedido(_base_de(cred) + "/v1/chat/completions", cred["segredo"], pergunta.corpo(cred["modelo"]), paciencia.tempo)
    dados = _com_repeticoes(pedido.resposta, paciencia.repeticoes)
    return _texto_da_primeira_escolha(dados), dados.get("usage") or {}


def _partes_da_responses(partes):
    convertidas = [
        {"type": "input_image", "image_url": parte["image_url"]["url"]} if parte["type"] == "image_url" else {"type": "input_text", "text": parte["text"]}
        for parte in partes
    ]
    convertidas[0]["text"] += "\nReply with the JSON verdict."
    return convertidas


def _uso(bruto, entrada, saida, detalhe):
    if not bruto:
        return {}
    uso = {"entrada": bruto.get(entrada) or 0, "saida": bruto.get(saida) or 0}
    em_cache = (bruto.get(detalhe) or {}).get("cached_tokens") or 0
    return dict(uso, em_cache=em_cache) if em_cache else uso


def _texto_do_plano(cred, pergunta, paciencia):
    resposta, bruto = responder(cred, pergunta, paciencia)
    return resposta, _uso(bruto, "input_tokens", "output_tokens", "input_tokens_details") or {"entrada": 0, "saida": 0}


def _texto_da_chave(cred, pergunta, paciencia):
    resposta, bruto = completar(cred, pergunta, paciencia)
    return resposta, _uso(bruto, "prompt_tokens", "completion_tokens", "prompt_tokens_details")


def texto(cred, pergunta, paciencia):
    if cred.get("via") == "plano":
        return _texto_do_plano(cred, pergunta.para_a_responses(), paciencia)
    return _texto_da_chave(cred, pergunta, paciencia)


def perguntar(sistema, mensagem, **opcoes):
    paciencia = Paciencia(opcoes.pop("tempo", None) or TEMPO_PADRAO, opcoes.pop("repeticoes", 0))
    campos = {"formato_json" if nome == "json" else nome: valor for nome, valor in opcoes.items()}
    mensagens = [{"role": "system", "content": sistema}, {"role": "user", "content": mensagem}]
    return PerguntaDoChat(mensagens, **campos), paciencia


def _uso_da_imagem(bruto):
    if not isinstance(bruto, dict) or not bruto.get("output_tokens"):
        return {}
    entrada = bruto.get("input_tokens") or 0
    da_imagem = (bruto.get("input_tokens_details") or {}).get("image_tokens") or 0
    return {"entrada_de_texto": max(entrada - da_imagem, 0), "entrada_de_imagem": da_imagem, "saida": bruto.get("output_tokens") or 0}


def imagem(cred, prompt, tamanho, depois_da_recusa=sempre_repete):
    url, segredo = (cred.get("base") or OPENAI_BASE) + "/v1/images/generations", cred["segredo"]
    corpo = {"model": cred["modelo"], "prompt": prompt, "n": 1, "size": tamanho, "quality": QUALIDADE_DA_IMAGEM}
    pedido = _Pedido(url, segredo, corpo, TEMPO_DA_IMAGEM)
    dados = _com_repeticoes(pedido.resposta, REPETICOES_DA_IMAGEM, depois_da_recusa)
    primeira = (dados.get("data") or [{}])[0]
    return (primeira if isinstance(primeira, dict) else {}), _uso_da_imagem(dados.get("usage"))
