#!/usr/bin/env python3
"""A página lado a lado para o dono (#1041): pares cegos das finalistas contra a de hoje, e depois do voto, a tabela.

    python3 pagina.py        # lê julgamentos.json (de analise.py) e escreve pagina.html
"""
import hashlib
import json
import os
import sys

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PASTA)
import nucleo  # noqa: E402
import regua  # noqa: E402

REAL_POR_DOLAR = 5.71
GERADO = "@generated por prototipos/benchmark-da-foto/pagina.py. DO NOT EDIT: rode o roteiro de novo."
SIMULADO = ("<b>SIMULADO.</b> Nenhum juiz foi chamado e nada foi gasto: qual foto cada juiz escolheu, as notas e os votos do juiz forte "
            "foram sorteados, e os custos são contas pela tabela de preço. As fotos são de verdade, das buscas grátis. "
            "Serve para ver como o julgamento vai ser; não serve para decidir.")
PAGO = "Protótipo (#1043). Juízes chamados de verdade pelo OpenRouter, com o custo devolvido por eles. Gasto do benchmark, ensaios incluídos: US$ %s (R$ %s)."
FALTA = "Falta o julgamentos.json: rode antes pago.py --gastar, forte.py --gastar e analise.py."


def _ler(nome):
    with open(os.path.join(PASTA, nome), encoding="utf-8") as f:
        return f.read()


def _virgula(valor, casas=2):
    return ("%.*f" % (casas, valor)).replace(".", ",")


NOMES_DAS_BUSCAS = {"openverse_hoje": "Openverse (a de hoje)", "openverse_filtrado": "Openverse filtrado",
                    "commons_p180": "Commons (P180)", "wikidata_p18": "Wikidata (P18)"}
IDIOMAS = ("en", "ru")


def _nome_da_busca(fonte):
    """'commons_p180:8 > openverse_hoje:24' (cadeia) ou 'openverse_hoje' em texto para o dono."""
    passos = []
    for passo in fonte.split(" > "):
        nome, _, fotos = passo.partition(":")
        passos.append(NOMES_DAS_BUSCAS.get(nome, nome) + (" até %s fotos" % fotos if fotos else ""))
    return ", senão ".join(passos)


def nome_da_combinacao(combo):
    formato = {"texto": "resposta livre (a de hoje)", "schema_min": "resposta tipada: só o índice",
               "schema_graus": "resposta tipada: grau de cada foto", "nenhum": "sem juiz: a primeira foto da busca"}[combo["formato"]]
    busca = _nome_da_busca(combo["fonte"]) + (" até %d fotos" % combo["fotos"] if combo["fotos"] else "")
    juiz = "" if combo["juiz"] == "sem-juiz" else combo["juiz"] + " · "
    return "%s · %s%s" % (busca, juiz, formato)


def _texto_do_forte(combo, idiomas):
    """'en: 56 de 60 (93%), 2 repetições; erros graves 6': com repetições, a soma delas (o que vale no corte)."""
    junto = combo["forte"].get("junto") or dict(combo["forte"]["por_idioma"], repeticoes=1)
    partes = []
    for idioma in idiomas:
        f = junto[idioma]
        if f["comparados"]:
            reps = ", %d repetições" % junto["repeticoes"] if junto["repeticoes"] > 1 else ""
            partes.append("%s: %d de %d (%d%%)%s; erros graves %s" % (
                idioma, f["empata_ou_ganha"], f["comparados"], round(100 * f["taxa"]), reps, _virgula(f["erros_graves"], 0 if junto["repeticoes"] == 1 else 1)))
    return " · ".join(partes) or "–"


def _situacao(combo, base, finais):
    if combo["id"] == base["id"]:
        return "a de hoje"
    passou = [i for i in IDIOMAS if combo["corte"][i]]
    if combo["id"] in finais:
        return "finalista (%s)" % ", ".join(passou)
    return ("passou no corte (%s)" % ", ".join(passou)) if passou else "cortada pelo juiz forte"


def _linha(combo, idioma=None, situacao=""):
    resumo = combo["resumo"]
    return {
        "id": combo["id"] + ("@" + idioma if idioma else ""),
        "nome": nome_da_combinacao(combo) + (" · só %s" % idioma if idioma else ""),
        "sem_foto": resumo["sem_foto"],
        "cartoes": resumo["cartoes"],
        "usd_do_juiz": resumo["usd_do_juiz_por_cartao"],
        "usd_com_a_geracao": resumo["usd_por_cartao_com_a_geracao"],
        "forte_texto": _texto_do_forte(combo, (idioma,) if idioma else IDIOMAS),
        "situacao": situacao,
    }


def _buscas(cartoes):
    linhas = []
    for nome, rotulo in NOMES_DAS_BUSCAS.items():
        quantas = [len(c["fontes"][nome]["candidatas"]) for c in cartoes]
        linhas.append({"nome": rotulo, "sem_foto": sum(1 for q in quantas if not q), "cartoes": len(cartoes),
                       "fotos_por_cartao": sum(min(q, 24) for q in quantas) / max(1, len(cartoes))})
    return linhas


def _creditos(pares):
    return [{"par": i + 1, **{lado: {k: par[lado].get(k) for k in ("pagina", "titulo", "atribuicao", "miniatura")} for lado in ("esquerda", "direita")}}
            for i, par in enumerate(pares)]


def dados_da_pagina(cartoes, julgamentos):
    combos = julgamentos["combinacoes"]
    pares = regua.pares_do_dono(julgamentos, cartoes)
    base = next(c for c in combos if c["id"] == julgamentos["linha_de_base"])
    finais = {c["id"] for c in regua.finalistas(julgamentos)}
    baratas = sorted(combos, key=lambda c: c["resumo"]["usd_por_cartao_com_a_geracao"])
    marca = json.dumps([julgamentos["gerado_em"]] + [par["id"] for par in pares])
    return {
        "versao": hashlib.sha1(marca.encode("utf-8")).hexdigest()[:12],
        "simulado": julgamentos["simulado"],
        "real_por_dolar": REAL_POR_DOLAR,
        "regua": julgamentos["regua"],
        "pares": pares,
        "creditos": _creditos(pares),
        "finalistas": [_linha(u["combo"], u["idioma"], "finalista") for u in regua.unidades(julgamentos)],
        "linha_de_base": _linha(base, None, "a de hoje"),
        "combinacoes": [_linha(c, None, _situacao(c, base, finais)) for c in baratas],
        "buscas": _buscas(cartoes),
    }


def _aviso(julgamentos):
    if julgamentos["simulado"]:
        return SIMULADO
    gasto = julgamentos["gasto_usd"]
    return PAGO % (_virgula(gasto), _virgula(gasto * REAL_POR_DOLAR))


def _trocas(julgamentos, dados):
    return {
        "GERADO": GERADO,
        "CSS": _ler("pagina.css"),
        "JS": _ler("pagina.js"),
        "AVISO": _aviso(julgamentos),
        "CLASSE_DO_AVISO": " simulado" if julgamentos["simulado"] else "",
        "CARTOES": str(julgamentos["cartoes"]),
        "COMBINACOES": str(len(julgamentos["combinacoes"])),
        "MINIMO": "%d" % round(julgamentos["regua"]["empata_ou_ganha"] * 100),
        "FORTE": julgamentos["juiz_forte"],
        "USD_DA_IMAGEM": _virgula(julgamentos["usd_da_imagem_gerada"], 5),
        "GERADO_EM": julgamentos["gerado_em"],
        "DADOS": json.dumps(dados, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"),
    }


def main():
    if not os.path.exists(os.path.join(PASTA, "julgamentos.json")):
        sys.exit(FALTA)
    julgamentos = json.loads(_ler("julgamentos.json"))
    dados = dados_da_pagina(nucleo.cartoes(), julgamentos)
    html = _ler("pagina.modelo.html")
    for nome, valor in _trocas(julgamentos, dados).items():
        html = html.replace("{{%s}}" % nome, valor)
    with open(os.path.join(PASTA, "pagina.html"), "w", encoding="utf-8") as f:
        f.write(html)
    print("pagina.html: %d pares (%d finalistas, %d de controle)%s" % (
        len(dados["pares"]), len(dados["finalistas"]), sum(1 for p in dados["pares"] if p["combinacao"] == "controle"),
        " · SIMULADO" if dados["simulado"] else ""))


if __name__ == "__main__":
    main()
