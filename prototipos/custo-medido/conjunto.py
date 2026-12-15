import os
import uuid

from registros import ler_json

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PASTA_DO_CONJUNTO = os.path.join(RAIZ, "docs", "pesquisas", "conjunto-de-teste")
PRIMEIRO_ID_DE_FRASE = 1760000000000


def _conjunto():
    return ler_json(os.path.join(PASTA_DO_CONJUNTO, "frases.json"))


def perfil_de_teste():
    return ler_json(os.path.join(PASTA_DO_CONJUNTO, "perfil-de-teste.json"))


def _em_uso(conjunto):
    return [frase for frase in conjunto["frases"] if not frase.get("retirada")]


def frases_por_id(ids):
    por_id = {frase["id"]: frase for frase in _em_uso(_conjunto())}
    return [por_id[i] for i in ids]


def frases_da_medicao():
    conjunto = _conjunto()
    return [frase for frase in _em_uso(conjunto) if frase.get("medir") is True], conjunto["versao"]


def linha_da_frase(frase):
    contexto = " [Contexto: %s]" % frase["contexto"] if frase.get("contexto") else ""
    return "%s : %s%s" % (frase["termo"], frase["frase"], contexto)


def pedido_da_frase(frase, numero, perfil):
    ajustes = perfil["ajustes_de_envio"][frase["idioma"]]
    return {
        "jobId": str(uuid.uuid4()), "lang": frase["idioma"], "deckName": ajustes["deckName"], "imageSource": ajustes["imageSource"],
        "tts": {"wordTld": ajustes["ttsWordTld"], "phraseTld": ajustes["ttsPhraseTld"]},
        "entries": [{"phraseId": PRIMEIRO_ID_DE_FRASE + numero, "line": linha_da_frase(frase)}],
    }
