"""A régua de #1041 aplicada à imagem gerada: quem o juiz forte corta, quem vira
finalista e quais pares cegos vão para o dono. Só contas; nada aqui toca a rede.

- Cada Idioma passa sozinho (item 5): tudo abaixo é feito por Idioma.
- O juiz forte corta o candidato que empata ou ganha em menos de
  `minimo_empata_ou_ganha` (80%) dos Cartões do Idioma. A régua diz "corta o que
  perde"; o mesmo limite do dono é a leitura usada aqui. Com `corte_calibrado`, o
  corte do Idioma desce até o que a própria imagem de hoje tirou contra ela mesma
  (o controle julgado nos Cartões de `cartoes.calibracao`): quem empata com a de
  hoje tanto quanto ela empata consigo não "perde".
- Finalista de um Idioma: o mais barato que passou no juiz (item 6). Se o dono o
  reprova, ele entra em `reprovados_pelo_dono` e a vez passa ao seguinte da fila.
- O dono julga `pares_do_dono` (10) pares, divididos por igual entre os Idiomas,
  mais `pares_de_controle` (2) em que os dois lados são a imagem de hoje, gerada
  duas vezes.
"""
import hashlib
import random
from collections import Counter

PRONTOS = ("ok", "simulado")
LADOS = ("esquerda", "direita")


def embaralhados(itens, semente):
    lista = list(itens)
    random.Random(semente).shuffle(lista)
    return lista


def idiomas_de(cartoes):
    return sorted({c["idioma"] for c in cartoes})


def revezando(cartoes):
    """Os Cartões embaralhados, um de cada Idioma por vez."""
    filas = [[c for c in embaralhados(cartoes, "régua") if c["idioma"] == idioma] for idioma in idiomas_de(cartoes)]
    voltas = max((len(fila) for fila in filas), default=0)
    return [fila[volta] for volta in range(voltas) for fila in filas if volta < len(fila)]


def cartoes_de_controle(cartoes, regua):
    return [c["id"] for c in revezando(cartoes)[: regua["pares_de_controle"]]]


def contagem(vereditos, regua, corte=None):
    prontos = [v for v in vereditos if v["status"] in PRONTOS]
    quantos = Counter(v["candidato"] for v in prontos)
    taxa = round((quantos["ganha"] + quantos["empata"]) / len(prontos), 4) if prontos else None
    return {"julgados": len(prontos), "ganha": quantos["ganha"], "empata": quantos["empata"], "perde": quantos["perde"],
            "erros_graves": sum(1 for v in prontos if v["erro_grave_candidato"]), "taxa": taxa,
            "passou": taxa is not None and taxa >= (regua["minimo_empata_ou_ganha"] if corte is None else corte)}


def placar_do_juiz(vereditos, idiomas, regua, cortes=None):
    """O placar de um candidato contra a imagem de hoje, em cada Idioma."""
    return {idioma: contagem([v for v in vereditos if v["idioma"] == idioma], regua, (cortes or {}).get(idioma)) for idioma in idiomas}


def corte_do_juiz(placar_do_controle, idioma, regua):
    """80%, ou, com `corte_calibrado`, o que o controle tirou no Idioma, se for menos e se ele foi julgado o bastante."""
    corte, controle = regua["minimo_empata_ou_ganha"], (placar_do_controle or {}).get(idioma)
    if regua.get("corte_calibrado") and controle and controle["julgados"] >= regua.get("minimo_de_julgados", 1):
        return min(corte, controle["taxa"])
    return corte


def finalistas_do_idioma(idioma, fila, placares, regua):
    """fila: os candidatos com imagem neste Idioma, do mais barato ao mais caro.

    Quem o dono já reprovou (`reprovados_pelo_dono`) sai da fila, e a vez passa ao seguinte.
    Com duas fases, passar na triagem (2 Cartões do Idioma) não basta: o finalista precisa ter sido julgado
    em pelo menos `minimo_de_julgados` Cartões do Idioma. Quem passou com menos fica em `so_na_triagem`.
    """
    vagas, minimo = regua["finalistas_por_idioma"], regua.get("minimo_de_julgados", 1)
    fila = [m for m in fila if m not in regua["reprovados_pelo_dono"].get(idioma, [])]
    julgados = [m for m in fila if placares[m][idioma]["julgados"]]
    if not julgados:
        return {"finalistas": fila[:vagas], "escolhidos_por": "sem_juiz", "na_fila": fila[vagas:], "so_na_triagem": []}
    passaram = [m for m in julgados if placares[m][idioma]["passou"]]
    bastante = [m for m in passaram if placares[m][idioma]["julgados"] >= minimo]
    return {"finalistas": bastante[:vagas], "escolhidos_por": "juiz", "na_fila": bastante[vagas:],
            "so_na_triagem": [m for m in passaram if m not in bastante]}


def par(cartao, modelo_id, tipo):
    identidade = "%s|%s" % (cartao["id"], modelo_id)
    lado = LADOS[hashlib.sha256(("dono|" + identidade).encode("utf-8")).digest()[0] % 2]
    return {"id": identidade, "cartao": cartao["id"], "idioma": cartao["idioma"], "candidato": modelo_id,
            "tipo": tipo, "candidato_na": lado}


def pares_do_idioma(escolhidos, livres, quantos):
    """Um Cartão diferente por par, revezando os finalistas. livres: id do modelo -> Cartões com as duas imagens."""
    usados, pares = set(), []
    for vez in range(quantos if escolhidos else 0):
        modelo = escolhidos[vez % len(escolhidos)]
        sobra = [c for c in livres[modelo] if c["id"] not in usados]
        if sobra:
            usados.add(sobra[0]["id"])
            pares.append(par(sobra[0], modelo, "finalista"))
    return pares


def em_ordem_cega(pares):
    return embaralhados(pares, "ordem do dono")
