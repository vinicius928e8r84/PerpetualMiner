import json
from collections import Counter
from pathlib import Path

import bancada as mesa
import juiz

AQUI = Path(__file__).resolve().parent
DOS_JUIZES = AQUI / "juizes-ia.json"
DO_DONO = AQUI / "votos-do-dono.json"
TAMANHO = 20
CONTROLES_POR_IDIOMA = 1
DONO = "dono"
CAMPOS_DO_VEREDITO = ("resultado", "erro", "erro_da_base", "trecho", "motivo")


def lido(caminho, vazio):
    return json.loads(caminho.read_text(encoding="utf-8")) if caminho.exists() else vazio


def config_do_par(par):
    return mesa.CONTROLE if par["tipo"] == "controle" else par["config"]


def chave_no_juiz_forte(par):
    tirada = mesa.TIRADA_DO_CONTROLE if par["tipo"] == "controle" else 1
    return (config_do_par(par), par["frase"], tirada)


def do_juiz_forte(pares, vereditos):
    por_chave = {(visto["config"], visto["frase"], visto["tirada"]): visto for visto in vereditos}
    achados = [(par, por_chave.get(chave_no_juiz_forte(par))) for par in pares]
    return [{**visto, "par": par["id"]} for par, visto in achados if visto]


def de_assinatura(pares):
    guardado = lido(DOS_JUIZES, {"juizes": [], "vereditos": {}})
    ids = {par["id"] for par in pares}
    vistos = {quem: [visto for visto in lista if visto["par"] in ids] for quem, lista in guardado["vereditos"].items()}
    return [{**quem, "vereditos": vistos[quem["id"]]} for quem in guardado["juizes"] if vistos[quem["id"]]]


def juiz_forte(bancada, pares, vereditos):
    vistos = do_juiz_forte(pares, vereditos)
    return {"id": bancada["juiz"]["id"], "nome": bancada["juiz"]["nome"], "pago_com": "API", "firmeza_dos_lados": juiz.firmeza_dos_lados(vistos), "vereditos": vistos}


def placares_de(vistos, pares):
    esperados = Counter((config_do_par(par), par["idioma"]) for par in pares)
    abertos = {}
    for visto in vistos:
        juiz.somar_ao_placar(abertos.setdefault((visto["config"], visto["idioma"]), juiz.placar_vazio()), visto)
    fechados = {chave: juiz.fechar_o_placar(placar, esperados[chave]) for chave, placar in abertos.items()}
    lidos = {chave: juiz.contra_o_controle(placar, fechados.get((mesa.CONTROLE, chave[1]))) for chave, placar in fechados.items()}
    return {idioma: {config: placar for (config, lingua), placar in lidos.items() if lingua == idioma} for idioma in mesa.IDIOMAS}


def resultados_de(vistos):
    return {visto["par"]: visto["resultado"] for visto in vistos if visto["resultado"] in juiz.PONTOS}


def resultado_do_dono(voto):
    return "perdeu" if voto["erro_do_candidato"] else voto["resultado"]


def nao_perdeu(resultado):
    return resultado != "perdeu"


def kappa(dois_a_dois):
    total = len(dois_a_dois)
    iguais = len([1 for um, outro in dois_a_dois if um == outro]) / total
    de_um = len([1 for um, _ in dois_a_dois if um]) / total
    do_outro = len([1 for _, outro in dois_a_dois if outro]) / total
    ao_acaso = de_um * do_outro + (1 - de_um) * (1 - do_outro)
    return None if ao_acaso == 1 else round((iguais - ao_acaso) / (1 - ao_acaso), 2)


def concordancia(nomes, um, outro):
    comuns = [(um[par], outro[par]) for par in um if par in outro]
    lados = [(nao_perdeu(de_um), nao_perdeu(do_outro)) for de_um, do_outro in comuns]
    return {
        "um": nomes[0],
        "outro": nomes[1],
        "pares": len(comuns),
        "mesmo_resultado": len([1 for de_um, do_outro in comuns if de_um == do_outro]),
        "mesmo_lado_da_regua": len([1 for de_um, do_outro in lados if de_um == do_outro]),
        "kappa_da_regua": kappa(lados) if comuns else None,
    }


def concordancias(resultados):
    nomes = list(resultados)
    duplas = [(um, outro) for indice, um in enumerate(nomes) for outro in nomes[indice + 1:]]
    return [concordancia(dupla, resultados[dupla[0]], resultados[dupla[1]]) for dupla in duplas]


def discordam(resultados, par):
    lados = {nao_perdeu(dos_pares[par["id"]]) for dos_pares in resultados if par["id"] in dos_pares}
    return len(lados) > 1


def estrato(par):
    return (par["idioma"], config_do_par(par))


def na_sorte(pares):
    return sorted(pares, key=lambda par: mesa.sorte("amostra", par["id"]))


def um_estrato_por_vez(livres, ja_tem, quantos):
    filas = {}
    for par in na_sorte(livres):
        filas.setdefault(estrato(par), []).append(par)
    tem = Counter(ja_tem)
    escolhidos = []
    while len(escolhidos) < quantos and any(filas.values()):
        menor = min((chave for chave, fila in filas.items() if fila), key=lambda chave: (tem[chave], chave))
        escolhidos.append(filas[menor].pop(0))
        tem[menor] += 1
    return escolhidos


def controles_da_amostra(controles, resultados):
    escolhidos = []
    for idioma in mesa.IDIOMAS:
        do_idioma = [par for par in na_sorte(controles) if par["idioma"] == idioma]
        primeiro_os_que_dividem = sorted(do_idioma, key=lambda par: not discordam(resultados, par))
        escolhidos += primeiro_os_que_dividem[:CONTROLES_POR_IDIOMA]
    return escolhidos


def do_tipo(pares, tipo):
    return [par for par in pares if par["tipo"] == tipo]


def divididos_e_concordes(finalistas, resultados):
    divididos = [par for par in finalistas if discordam(resultados, par)]
    dos_divididos = {par["id"] for par in divididos}
    return divididos, [par for par in finalistas if par["id"] not in dos_divididos]


def estratos_ja_vistos(pares, votados, divididos):
    ja_votados = [par for par in pares if par["id"] in votados]
    return [estrato(par) for par in ja_votados + divididos]


def com_o_motivo(pares, motivo):
    return [{"id": par["id"], "motivo": motivo} for par in pares]


def pares_da_amostra(pares, resultados, votados):
    livres = [par for par in pares if par["id"] not in votados]
    divididos, concordes = divididos_e_concordes(do_tipo(livres, "finalista"), resultados)
    controles = controles_da_amostra(do_tipo(livres, "controle"), resultados)
    ja_tem = estratos_ja_vistos(pares, votados, divididos)
    sorteados = um_estrato_por_vez(concordes, ja_tem, TAMANHO - len(divididos) - len(controles))
    escolhidos = com_o_motivo(divididos, "os juízes IA discordam") + com_o_motivo(sorteados, "sorteio por Idioma e finalista") + com_o_motivo(controles, "controle")
    return sorted(escolhidos, key=lambda escolhido: mesa.sorte("ordem da amostra", escolhido["id"]))


def vereditos_por_par(juizes):
    por_par = {}
    for quem in juizes:
        for visto in quem["vereditos"]:
            por_par.setdefault(visto["par"], {})[quem["id"]] = {campo: visto.get(campo) for campo in CAMPOS_DO_VEREDITO}
    return por_par


def regua(juizes, pares):
    placares = {quem["id"]: placares_de(quem["vereditos"], pares) for quem in juizes}
    return {
        idioma: {
            config: {quem: placares[quem][idioma][config] for quem in placares if config in placares[quem][idioma]}
            for config in sorted({estrato(par)[1] for par in pares if par["idioma"] == idioma})
        }
        for idioma in mesa.IDIOMAS
    }


def sem_os_vereditos(quem):
    return {campo: valor for campo, valor in quem.items() if campo != "vereditos"}


def votos_do_dono(pares):
    da_pagina = {par["id"] for par in pares}
    return [voto for voto in lido(DO_DONO, {"votos": []})["votos"] if voto["par"] in da_pagina]


def resultados_de_todos(juizes, do_dono):
    dos_juizes = {quem["id"]: resultados_de(quem["vereditos"]) for quem in juizes}
    return {**dos_juizes, DONO: {voto["par"]: resultado_do_dono(voto) for voto in do_dono}}


def montar(bancada, pares, vereditos):
    da_assinatura = de_assinatura(pares)
    juizes = da_assinatura + [juiz_forte(bancada, pares, vereditos)]
    do_dono = votos_do_dono(pares)
    resultados = resultados_de_todos(juizes, do_dono)
    da_regua = [quem["id"] for quem in da_assinatura]
    return {
        "juizes": [sem_os_vereditos(quem) for quem in juizes],
        "juizes_da_regua": da_regua,
        "vereditos_dos_juizes": vereditos_por_par(juizes),
        "regua_dos_juizes": regua(da_assinatura, pares),
        "concordancia": concordancias(resultados),
        "ja_votados": do_dono,
        "amostra_do_dono": pares_da_amostra(pares, [resultados[quem] for quem in da_regua], set(resultados[DONO])),
    }
