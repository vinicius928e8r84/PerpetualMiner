import hashlib
import random
from itertools import chain, zip_longest

LADOS = ("esquerda", "direita")
CAMPOS_DA_FOTO = ("miniatura", "original", "pagina", "titulo", "atribuicao")
CAMPOS_DO_CARTAO = ("id", "idioma", "classe", "termo", "frase")


def embaralhados(itens, semente):
    lista = list(itens)
    random.Random(semente).shuffle(lista)
    return lista


def foto_escolhida(combo, cartao):
    """A foto com que a combinação deixou o Cartão (a resumida de analise.py), ou None: sem foto, iria para a imagem gerada."""
    veredito = combo["escolhas"].get(cartao["id"])
    if not veredito or not veredito["serviu"]:
        return None
    return veredito["foto"]


def _custo(combo):
    return combo["resumo"]["usd_por_cartao_com_a_geracao"]


def _confirmada(combo):
    return combo["forte"].get("junto", {}).get("repeticoes", 1) > 1


def finalistas(julgamentos):
    """As finalistas: mais baratas que a de hoje e aprovadas no corte do forte, uma por modelo, a mais barata primeiro.
    Na ordem de preferência: passou nos dois Idiomas (um juiz só para en e ru é o mais simples no produto), e passou
    também na repetição (o corte com a soma das repetições), porque passar numa rodada só pode ser sorte."""
    combos = julgamentos["combinacoes"]
    base = next(c for c in combos if c["id"] == julgamentos["linha_de_base"])
    passaram = [c for c in combos if c["id"] != base["id"] and any(c["corte"].values()) and _custo(c) < _custo(base)]
    ordem = sorted(passaram, key=lambda c: (not all(c["corte"].values()), not _confirmada(c), _custo(c)))
    escolhidas, modelos = [], set()
    for combo in ordem:
        if combo["juiz"] not in modelos:
            escolhidas.append(combo)
            modelos.add(combo["juiz"])
    return escolhidas[:julgamentos["regua"]["finalistas"]]


def unidades(julgamentos):
    """O que o dono julga: cada finalista em cada Idioma em que passou no corte (en e ru passam cada um por si, #1041)."""
    return [{"id": "%s@%s" % (c["id"], idioma), "combo": c, "idioma": idioma}
            for c in finalistas(julgamentos) for idioma in sorted(c["corte"]) if c["corte"][idioma]]


def _um_de_cada_idioma(cartoes):
    por_idioma = {}
    for cartao in cartoes:
        por_idioma.setdefault(cartao["idioma"], []).append(cartao)
    return [c for c in chain.from_iterable(zip_longest(*por_idioma.values())) if c]


def _lado_de_hoje(identidade):
    return LADOS[hashlib.sha256(("dono|" + identidade).encode("utf-8")).digest()[0] % 2]


def _resumida(foto):
    return {campo: foto.get(campo) for campo in CAMPOS_DA_FOTO}


def _par(cartao, combo_id, fotos, voto_do_forte):
    hoje, barata = fotos
    identidade = "%s|%s" % (cartao["id"], combo_id)
    lado = _lado_de_hoje(identidade)
    esquerda, direita = (hoje, barata) if lado == "esquerda" else (barata, hoje)
    return {"id": identidade, "combinacao": combo_id, "hoje": lado, "forte": voto_do_forte,
            "cartao": {campo: cartao[campo] for campo in CAMPOS_DO_CARTAO},
            "esquerda": _resumida(esquerda), "direita": _resumida(direita)}


def _os_novos_primeiro(cartoes, usados):
    return sorted(cartoes, key=lambda c: c["id"] in usados)


def _pares_da_unidade(base, unidade, sorteio, quantos):
    combo, votos = unidade["combo"], unidade["combo"]["votos_do_forte"]
    diferentes = [c for c in sorteio["cartoes"] if c["idioma"] == unidade["idioma"] and votos.get(c["id"])
                  and not votos[c["id"]].get("mesma_foto") and foto_escolhida(base, c) and foto_escolhida(combo, c)
                  and foto_escolhida(base, c)["miniatura"] != foto_escolhida(combo, c)["miniatura"]]
    sorteados = _os_novos_primeiro(embaralhados(diferentes, "pares|" + unidade["id"]), sorteio["usados"])[:quantos]
    sorteio["usados"].update(c["id"] for c in sorteados)
    return [_par(c, unidade["id"], (foto_escolhida(base, c), foto_escolhida(combo, c)), votos[c["id"]]["voto"]) for c in sorteados]


def _pares_de_controle(base, sorteio, quantos):
    com_foto = [c for c in embaralhados(sorteio["cartoes"], "controle") if foto_escolhida(base, c)]
    sorteados = _um_de_cada_idioma(_os_novos_primeiro(com_foto, sorteio["usados"]))[:quantos]
    return [_par(c, "controle", (foto_escolhida(base, c),) * 2, None) for c in sorteados]


def pares_do_dono(julgamentos, cartoes):
    """Os pares que o dono julga às cegas: 20 divididos entre as unidades (finalista x Idioma) e 4 de controle."""
    regua, combos = julgamentos["regua"], julgamentos["combinacoes"]
    base = next(c for c in combos if c["id"] == julgamentos["linha_de_base"])
    lista = unidades(julgamentos)
    if not lista:
        return []
    sorteio = {"cartoes": [c for c in cartoes if c["id"] in base["escolhas"]], "usados": set()}
    pares = []
    for posicao, unidade in enumerate(lista):
        quantos = regua["pares_do_dono"] // len(lista) + (posicao < regua["pares_do_dono"] % len(lista))
        pares += _pares_da_unidade(base, unidade, sorteio, quantos)
    controle = _pares_de_controle(base, sorteio, regua["pares_de_controle"])
    return embaralhados(pares + controle, "ordem do dono")
