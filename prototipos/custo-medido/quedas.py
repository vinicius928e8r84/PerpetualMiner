from collections import Counter

CAMINHO_DA_IMAGEM = "/v1/images/generations"


def _imagem_na_rede(pedido):
    return pedido.get("url", "").endswith(CAMINHO_DA_IMAGEM) and pedido.get("status") == 200


def _imagem_com_usage(chamada):
    return chamada["etapa"] == "imagem_gerada" and not chamada.get("erro")


def imagens_que_cairam_depois_do_200(rede, chamadas):
    vistas = Counter((pedido["modo"], pedido["frase"]) for pedido in rede if _imagem_na_rede(pedido))
    medidas = Counter((chamada["modo"], chamada["frase"]) for chamada in chamadas if _imagem_com_usage(chamada))
    return sorted((vistas - medidas).elements())


def cobranca_provavel(caidas, chamadas):
    precos = [chamada["usd"] for chamada in chamadas if _imagem_com_usage(chamada)]
    media = sum(precos) / len(precos) if precos else 0.0
    return {modo: media * quantas for modo, quantas in Counter(modo for modo, _ in caidas).items()}, media


def _a_etapa(chamada):
    return chamada["etapa"], chamada.get("modo_do_juiz")


def _sem_resposta(chamada):
    return bool(chamada.get("erro")) and chamada.get("status") is None


def _media_por_etapa(chamadas):
    precos = {}
    for chamada in chamadas:
        if not chamada.get("erro"):
            precos.setdefault(_a_etapa(chamada), []).append(chamada.get("usd", 0.0))
    return {etapa: sum(lista) / len(lista) for etapa, lista in precos.items()}


def sem_resposta_pela_media(chamadas):
    medias = _media_por_etapa(chamadas)
    caidas = [chamada for chamada in chamadas if _sem_resposta(chamada)]
    return len(caidas), sum(medias.get(_a_etapa(chamada), 0.0) for chamada in caidas)
