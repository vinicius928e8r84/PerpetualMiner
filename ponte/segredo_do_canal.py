import base64
import json
import os
import secrets
import uuid

from complemento.chaves import gravar_so_do_dono

NOME = "canal.json"


def caminho(pasta):
    return os.path.join(pasta, NOME)


def ler(arquivo):
    try:
        with open(arquivo, encoding="utf-8") as aberto:
            dados = json.load(aberto)
        linha = dados["clientes"][0]
        return {"porta": int(dados["porta"]), "cliente": linha["cliente"], "segredo": base64.b64decode(linha["segredo"], validate=True)}
    except (OSError, ValueError, LookupError, TypeError):
        return None


def preparar(pasta, porta):
    arquivo = caminho(pasta)
    de_antes = ler(arquivo) or {"cliente": str(uuid.uuid4()), "segredo": secrets.token_bytes(32)}
    linha = {"cliente": de_antes["cliente"], "segredo": base64.b64encode(de_antes["segredo"]).decode("ascii")}
    gravar_so_do_dono(arquivo, {"versao": 1, "porta": porta, "clientes": [linha], "revogados": []})
