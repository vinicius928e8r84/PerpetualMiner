import hashlib
import random

from juizes import CONFIG, NOTA_MINIMA

NOTA_MEDIA = {"concreto": 76, "abstrato": 58, "expressao": 52}
ENTRADA_FIXA, ENTRADA_POR_FOTO, SAIDA_FIXA, SAIDA_POR_FOTO = 500, 40, 50, 25
ENTRADA_DO_FORTE, SAIDA_DO_FORTE = 250, 600


def _sorteio(*partes):
    return random.Random(hashlib.sha1("|".join(map(str, partes)).encode()).hexdigest())


def usd_estimado(juiz, fotos):
    entrada, saida = juiz["usd_por_milhao"]
    tokens_de_entrada = ENTRADA_FIXA + fotos * (ENTRADA_POR_FOTO + juiz["tokens_por_foto"])
    return (tokens_de_entrada * entrada + (SAIDA_FIXA + SAIDA_POR_FOTO * fotos) * saida) / 1e6


def usd_estimado_do_forte():
    forte = CONFIG["juiz_forte"]
    entrada, saida = forte["usd_por_milhao"]
    return ((ENTRADA_DO_FORTE + 2 * forte["tokens_por_foto"]) * entrada + SAIDA_DO_FORTE * saida) / 1e6


def veredito(pedido, chave=None):
    cartao, candidatas = pedido["cartao"], pedido["candidatas"]
    sorteio = _sorteio(pedido["juiz"], cartao["id"], len(candidatas), candidatas[0]["miniatura"])
    nota = max(0, min(100, round(sorteio.gauss(NOTA_MEDIA[cartao["classe"]], 14))))
    escolha = min(len(candidatas) - 1, int(sorteio.expovariate(0.45)))
    return {"escolha": escolha, "nota": nota, "serviu": nota >= NOTA_MINIMA, "simulado": True, "nova": True,
            "usd": usd_estimado(CONFIG["juizes"][pedido["juiz"]], len(candidatas))}


def comparacao(cartao, foto_a, foto_b, chave=None):
    sorteio = _sorteio("forte", cartao["id"], foto_a["miniatura"], foto_b["miniatura"])
    voto = sorteio.choices(("a", "iguais", "b"), weights=(27, 46, 27))[0]
    return {"voto": voto, "erro_grave_a": sorteio.random() < 0.03, "erro_grave_b": sorteio.random() < 0.03,
            "motivo": "voto sorteado (simulado)", "simulado": True, "nova": True, "usd": usd_estimado_do_forte()}
