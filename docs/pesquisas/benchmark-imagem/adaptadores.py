"""Os adaptadores do benchmark da imagem gerada: um por conta de #1042.

openrouter: POST {base}/images, a Image API (openrouter.ai/docs, lida em 2026-12-10).
            O custo real vem em usage.cost. Todo pedido sai com data_collection: deny.
fal:        POST {base}/<endpoint>, a API síncrona (fal.ai/docs, lida em 2026-12-10).
            O custo real sai do cabeçalho X-Fal-Billable-Units vezes o preço da unidade.

NENHUM DOS DOIS FOI CHAMADO COM CHAVE DE VERDADE: não havia chave. Os dois rodam
de ponta a ponta contra o simulador.py, que responde no formato da documentação.
"""
import base64
from dataclasses import dataclass

from contas import Falhou, baixar, pedir

EXTENSOES = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg"}


@dataclass
class Imagem:
    dados: bytes
    extensao: str
    segundos: float
    usd: float
    usage: dict

    @property
    def usd_medido(self):
        return self.usd is not None


def extensao_de(tipo):
    return EXTENSOES.get(tipo or "", "png")


def bytes_da_openrouter(primeira):
    if primeira.get("b64_json"):
        return base64.b64decode(primeira["b64_json"]), primeira.get("media_type")
    if primeira.get("url"):
        dados, tipo = baixar(primeira["url"])
        return dados, primeira.get("media_type") or tipo
    raise Falhou("a resposta veio sem imagem")


def openrouter(modelo, prompt, conta):
    corpo = {"model": modelo["modelo_na_api"], "prompt": prompt, **modelo.get("pedido", {})}
    corpo["provider"] = {**corpo.get("provider", {}), "data_collection": "deny"}
    resposta = pedir(conta.base + "/images", corpo, {"Authorization": "Bearer " + conta.chave})
    primeira = (resposta.corpo.get("data") or [{}])[0]
    dados, tipo = bytes_da_openrouter(primeira)
    usage = resposta.corpo.get("usage") or {}
    return Imagem(dados, extensao_de(tipo), resposta.segundos, usage.get("cost"), usage)


def custo_da_fal(modelo, cabecalhos):
    unidades = cabecalhos.get("x-fal-billable-units", "")
    try:
        return round(float(unidades) * modelo["usd_por_unidade"], 6), {"billable_units": float(unidades)}
    except ValueError:
        return None, None


def fal(modelo, prompt, conta):
    corpo = {"prompt": prompt, **modelo.get("pedido", {})}
    resposta = pedir(conta.base + "/" + modelo["modelo_na_api"], corpo, {"Authorization": "Key " + conta.chave})
    primeira = (resposta.corpo.get("images") or [{}])[0]
    if not primeira.get("url"):
        raise Falhou("a resposta veio sem imagem")
    dados, tipo = baixar(primeira["url"])
    usd, usage = custo_da_fal(modelo, resposta.cabecalhos)
    return Imagem(dados, extensao_de(primeira.get("content_type") or tipo), resposta.segundos, usd, usage)


ADAPTADORES = {"openrouter": openrouter, "fal": fal}
