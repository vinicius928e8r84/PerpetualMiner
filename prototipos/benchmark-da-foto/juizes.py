"""Os juízes do benchmark da foto (#1043): plugáveis, e os pagos DESLIGADOS.

Supõe as recomendações ★ de #1041 (a régua), ainda sem resposta do dono.
Um juiz pago só roda com --juizes-pagos, a chave no ambiente e TETO_USD (#1042).
O caminho pago nunca foi executado.
"""
import json
import os
import sys
import urllib.request

# ------------------------------------------------------------------- Juízes
# Um juiz recebe (frase, candidatas) e devolve {"escolha": índice ou None, "custo_usd": número}.
# Os pagos falam o formato de chat da OpenAI (a OpenAI e o OpenRouter aceitam) e recebem a
# miniatura de 600 px por URL. DESLIGADOS até o ok e as chaves do dono (#1042).
# 'modelo' e 'preco' (US$ por milhão de tokens: entrada, saída) são para conferir na página
# do fornecedor ao ligar: nenhum número foi escrito de memória aqui.

def sem_juiz(frase, candidatas, juiz=None):
    """Grátis: fica a primeira candidata na ordem em que a fonte devolveu."""
    return {"escolha": 0 if candidatas else None, "custo_usd": 0.0}


def juiz_pago(frase, candidatas, juiz):
    """NUNCA FOI EXECUTADO. Só roda pelo portão de main() (--juizes-pagos + chave + TETO_USD)."""
    if not candidatas:
        return {"escolha": None, "custo_usd": 0.0}
    conteudo = [{"type": "text", "text": (
        "Frase: %s\nTermo: %s\nQual foto mostra melhor o Termo no sentido que ele tem na Frase? "
        "Responda só JSON: {\"escolha\": <número da foto, a partir de 0, ou null se nenhuma serve>}"
        % (frase["frase"], frase["termo"]))}]
    for c in candidatas:
        conteudo.append({"type": "image_url", "image_url": {"url": c["miniatura"]}})
    corpo = json.dumps({"model": juiz["modelo"], "messages": [{"role": "user", "content": conteudo}],
                        "response_format": {"type": "json_object"}}).encode("utf-8")
    pedido = urllib.request.Request(juiz["url"], data=corpo, headers={
        "Content-Type": "application/json", "Authorization": "Bearer " + os.environ[juiz["chave"]]})
    with urllib.request.urlopen(pedido, timeout=120) as resposta:
        dados = json.loads(resposta.read().decode("utf-8"))
    uso = dados.get("usage") or {}
    custo = None
    if juiz.get("preco"):
        custo = (uso.get("prompt_tokens", 0) * juiz["preco"][0] + uso.get("completion_tokens", 0) * juiz["preco"][1]) / 1e6
    escolha = json.loads(dados["choices"][0]["message"]["content"]).get("escolha")
    return {"escolha": escolha, "custo_usd": custo, "tokens": uso}


_OPENAI = "https://api.openai.com/v1/chat/completions"
_OPENROUTER = "https://openrouter.ai/api/v1/chat/completions"
JUIZES = {
    "sem_juiz": {"fn": sem_juiz, "pago": False},
    "gpt-4.1-mini (o de hoje)": {"fn": juiz_pago, "pago": True, "url": _OPENAI, "chave": "OPENAI_API_KEY", "modelo": "gpt-4.1-mini", "preco": None},
    "gpt-6-luna": {"fn": juiz_pago, "pago": True, "url": _OPENAI, "chave": "OPENAI_API_KEY", "modelo": "gpt-6-luna", "preco": None},
    "gemini-2.5-flash-lite": {"fn": juiz_pago, "pago": True, "url": _OPENROUTER, "chave": "OPENROUTER_API_KEY", "modelo": "CONFERIR", "preco": None},
    "claude-haiku-5.5": {"fn": juiz_pago, "pago": True, "url": _OPENROUTER, "chave": "OPENROUTER_API_KEY", "modelo": "CONFERIR", "preco": None},
    "seed-2.0-mini": {"fn": juiz_pago, "pago": True, "url": _OPENROUTER, "chave": "OPENROUTER_API_KEY", "modelo": "CONFERIR", "preco": None},
    "qwen3.8-flash": {"fn": juiz_pago, "pago": True, "url": _OPENROUTER, "chave": "OPENROUTER_API_KEY", "modelo": "CONFERIR", "preco": None},
    "glm-4.6v": {"fn": juiz_pago, "pago": True, "url": _OPENROUTER, "chave": "OPENROUTER_API_KEY", "modelo": "CONFERIR", "preco": None},
}


def juizes_ligados(pedidos_pagos):
    ligados = ["sem_juiz"]
    for nome in pedidos_pagos:
        juiz = JUIZES.get(nome)
        if not juiz or not juiz["pago"]:
            sys.exit("Juiz desconhecido: %s. Os que existem: %s" % (nome, ", ".join(JUIZES)))
        if not os.environ.get("TETO_USD"):
            sys.exit("Juiz pago só com TETO_USD definido (o teto aprovado na #1042).")
        if not os.environ.get(juiz["chave"]):
            sys.exit("Falta a chave %s no ambiente (#1042)." % juiz["chave"])
        if juiz["modelo"] == "CONFERIR" or not juiz["preco"]:
            sys.exit("Antes de ligar %s: preencha 'modelo' e 'preco' em JUIZES, lidos da página do fornecedor." % nome)
        ligados.append(nome)
    return ligados
