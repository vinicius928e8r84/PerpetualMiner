import json
import os
import sys
import urllib.request

_OPENAI = "https://api.openai.com/v1/chat/completions"
_OPENROUTER = "https://openrouter.ai/api/v1/chat/completions"
_PERGUNTA = ("Frase: %s\nTermo: %s\nQual foto mostra melhor o Termo no sentido que ele tem na Frase? "
             "Responda só JSON: {\"escolha\": <número da foto, a partir de 0, ou null se nenhuma serve>}")


def sem_juiz(frase, candidatas, juiz=None):
    if not candidatas:
        return {"escolha": None, "custo_usd": 0.0}
    return {"escolha": 0, "custo_usd": 0.0}


def _conteudo(frase, candidatas):
    texto = {"type": "text", "text": _PERGUNTA % (frase["frase"], frase["termo"])}
    return [texto] + [{"type": "image_url", "image_url": {"url": c["miniatura"]}} for c in candidatas]


def _chamar(juiz, conteudo):
    corpo = json.dumps({"model": juiz["modelo"], "messages": [{"role": "user", "content": conteudo}],
                        "response_format": {"type": "json_object"}}).encode("utf-8")
    pedido = urllib.request.Request(juiz["url"], data=corpo, headers={
        "Content-Type": "application/json", "Authorization": "Bearer " + os.environ[juiz["chave"]]})
    with urllib.request.urlopen(pedido, timeout=120) as resposta:
        return json.loads(resposta.read().decode("utf-8"))


def _custo(juiz, uso):
    if not juiz.get("preco"):
        return None
    entrada, saida = juiz["preco"]
    return (uso.get("prompt_tokens", 0) * entrada + uso.get("completion_tokens", 0) * saida) / 1e6


def juiz_pago(frase, candidatas, juiz):
    if not candidatas:
        return {"escolha": None, "custo_usd": 0.0}
    dados = _chamar(juiz, _conteudo(frase, candidatas))
    uso = dados.get("usage") or {}
    escolha = json.loads(dados["choices"][0]["message"]["content"]).get("escolha")
    return {"escolha": escolha, "custo_usd": _custo(juiz, uso), "tokens": uso}


def _pago(modelo, url, chave):
    return {"fn": juiz_pago, "pago": True, "url": url, "chave": chave, "modelo": modelo, "preco": None}


JUIZES = {
    "sem_juiz": {"fn": sem_juiz, "pago": False},
    "gpt-4.1-mini (o de hoje)": _pago("gpt-4.1-mini", _OPENAI, "OPENAI_API_KEY"),
    "gpt-6-luna": _pago("gpt-6-luna", _OPENAI, "OPENAI_API_KEY"),
    "gemini-2.5-flash-lite": _pago("CONFERIR", _OPENROUTER, "OPENROUTER_API_KEY"),
    "claude-haiku-5.5": _pago("CONFERIR", _OPENROUTER, "OPENROUTER_API_KEY"),
    "seed-2.0-mini": _pago("CONFERIR", _OPENROUTER, "OPENROUTER_API_KEY"),
    "qwen3.8-flash": _pago("CONFERIR", _OPENROUTER, "OPENROUTER_API_KEY"),
    "glm-4.6v": _pago("CONFERIR", _OPENROUTER, "OPENROUTER_API_KEY"),
}


def _e_pago(nome):
    return nome in JUIZES and JUIZES[nome]["pago"]


def _incompleto(juiz):
    return juiz["modelo"] == "CONFERIR" or not juiz["preco"]


def _o_que_falta(nome):
    if not _e_pago(nome):
        return "Juiz desconhecido: %s. Os que existem: %s" % (nome, ", ".join(JUIZES))
    if not os.environ.get("TETO_USD"):
        return "Juiz pago só com TETO_USD definido (o teto aprovado na #1042)."
    if not os.environ.get(JUIZES[nome]["chave"]):
        return "Falta a chave %s no ambiente (#1042)." % JUIZES[nome]["chave"]
    if _incompleto(JUIZES[nome]):
        return "Antes de ligar %s: preencha 'modelo' e 'preco' em JUIZES, lidos da página do fornecedor." % nome
    return None


def juizes_ligados(nomes_dos_pagos):
    faltas = [falta for falta in map(_o_que_falta, nomes_dos_pagos) if falta]
    if faltas:
        sys.exit(faltas[0])
    return ["sem_juiz"] + list(nomes_dos_pagos)
