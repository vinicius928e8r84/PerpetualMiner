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


def candidatas(combo, cartao):
    return cartao["fontes"][combo["fonte"]]["candidatas"][:combo["fotos"]]


def foto_escolhida(combo, cartao):
    veredito = combo["escolhas"][cartao["id"]]
    if not veredito["serviu"]:
        return None
    return candidatas(combo, cartao)[veredito["escolha"]]


def finalistas(julgamentos):
    combos = julgamentos["combinacoes"]
    custo = lambda combo: combo["resumo"]["usd_por_cartao_com_a_geracao"]
    base = next(c for c in combos if c["id"] == julgamentos["linha_de_base"])
    passaram = [c for c in combos if c["forte"]["passou"] and custo(c) < custo(base)]
    return sorted(passaram, key=custo)[:julgamentos["regua"]["finalistas"]]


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


def _pares_do_finalista(base, combo, sorteio):
    votos = combo["votos_do_forte"]
    diferentes = [c for c in sorteio["cartoes"] if votos.get(c["id"]) and not votos[c["id"]].get("mesma_foto")]
    embaralhadas = _os_novos_primeiro(embaralhados(diferentes, "pares|" + combo["id"]), sorteio["usados"])
    sorteados = _um_de_cada_idioma(embaralhadas)[:sorteio["quantos"]]
    sorteio["usados"].update(c["id"] for c in sorteados)
    return [_par(c, combo["id"], (foto_escolhida(base, c), foto_escolhida(combo, c)), votos[c["id"]]["voto"]) for c in sorteados]


def _pares_de_controle(base, sorteio):
    com_foto = [c for c in embaralhados(sorteio["cartoes"], "controle") if foto_escolhida(base, c)]
    sorteados = _um_de_cada_idioma(_os_novos_primeiro(com_foto, sorteio["usados"]))[:sorteio["quantos"]]
    return [_par(c, "controle", (foto_escolhida(base, c),) * 2, None) for c in sorteados]


def pares_do_dono(julgamentos, cartoes):
    regua, combos = julgamentos["regua"], julgamentos["combinacoes"]
    base = next(c for c in combos if c["id"] == julgamentos["linha_de_base"])
    escolhidos = finalistas(julgamentos)
    julgados = [c for c in cartoes if c["id"] in base["escolhas"]]
    sorteio = {"cartoes": julgados, "usados": set(), "quantos": regua["pares_do_dono"] // max(1, len(escolhidos))}
    pares = [p for combo in escolhidos for p in _pares_do_finalista(base, combo, sorteio)]
    controle = _pares_de_controle(base, dict(sorteio, quantos=regua["pares_de_controle"]))
    return embaralhados(pares + controle, "ordem do dono")
