import base64
import os

EXTENSOES = {"png": "png", "jpeg": "jpg", "webp": "webp"}


def imagem_da_resposta(dados):
    item = next(iter(dados.get("data") or []), None)
    return item.get("b64_json") if isinstance(item, dict) else None


def guardar_a_gerada(pasta, nome, dados):
    conteudo = imagem_da_resposta(dados)
    if not conteudo:
        return None
    os.makedirs(pasta, exist_ok=True)
    arquivo = "%s.%s" % (nome, EXTENSOES.get(dados.get("output_format"), "png"))
    with open(os.path.join(pasta, arquivo), "wb") as saida:
        saida.write(base64.b64decode(conteudo))
    return arquivo
