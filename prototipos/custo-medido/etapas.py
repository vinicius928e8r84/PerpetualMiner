import re

INSTRUCAO_DO_JUIZ = "You are an expert visual selector"
INSTRUCAO_DA_TRIAGEM = "You are a classifier"
ETAPAS_PAGAS = ("texto", "triagem", "juiz", "imagem_gerada", "voz_de_reserva")
ETAPAS_DO_CARTAO = (
    "texto", "texto (nova tentativa)", "triagem", "juiz", "juiz (2ª rodada, com a gerada)", "imagem_gerada", "voz_do_google", "voz_de_reserva",
)
MODO_DO_PRIMEIRO_JUIZ = "real_only"


def _caminho(url):
    return url.split("://", 1)[-1].split("/", 1)[-1]


def _partes(mensagem):
    return mensagem if isinstance(mensagem, list) else [{"type": "text", "text": str(mensagem)}]


def _detalhe_do_juiz(mensagem):
    partes = _partes(mensagem)
    fotos = [parte["image_url"]["url"] for parte in partes if parte.get("type") == "image_url"]
    modo = re.search(r"Mode: (\w+)", partes[0].get("text", ""))
    return {"modo_do_juiz": modo.group(1) if modo else None, "fotos": len(fotos), "bytes_das_fotos": sum(map(len, fotos))}


def _etapa_do_chat(mensagens):
    sistema = str(mensagens[0]["content"])
    if sistema.startswith(INSTRUCAO_DO_JUIZ):
        return "juiz", _detalhe_do_juiz(mensagens[1]["content"])
    if sistema.startswith(INSTRUCAO_DA_TRIAGEM):
        return "triagem", {}
    return "texto", {"bytes_da_instrucao": len(sistema.encode("utf-8"))}


def classificar(url, corpo):
    caminho = _caminho(url)
    if caminho.endswith("images/generations"):
        return "imagem_gerada", {"tamanho_pedido": corpo.get("size"), "qualidade_pedida": corpo.get("quality"), "prompt": corpo.get("prompt")}
    if caminho.endswith("chat/completions"):
        return _etapa_do_chat(corpo["messages"])
    return "outra", {"caminho": "/" + caminho}


def etapa_no_resumo(chamada):
    etapa = chamada["etapa"]
    if etapa == "texto" and chamada.get("tentativa", 1) > 1:
        return "texto (nova tentativa)"
    if etapa == "juiz" and chamada.get("modo_do_juiz") not in (None, MODO_DO_PRIMEIRO_JUIZ):
        return "juiz (2ª rodada, com a gerada)"
    return etapa


def paga(chamada):
    return chamada["etapa"] in ETAPAS_PAGAS


def sem_usage_real(chamada):
    return paga(chamada) and chamada["etapa"] != "voz_de_reserva" and not chamada.get("erro") and not chamada.get("medido")
