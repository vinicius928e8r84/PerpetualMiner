#!/usr/bin/env python3
import hashlib
import json
import os
import sys

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PASTA)
import regua  # noqa: E402

REAL_POR_DOLAR = 5.71
GERADO = "@generated por prototipos/benchmark-da-foto/pagina.py. DO NOT EDIT: rode o roteiro de novo."
SIMULADO = ("<b>SIMULADO.</b> Nenhum juiz foi chamado e nada foi gasto: qual foto cada juiz escolheu, as notas e os votos do juiz forte "
            "foram sorteados, e os custos são contas pela tabela de preço. As fotos são de verdade, das buscas grátis. "
            "Serve para ver como o julgamento vai ser; não serve para decidir.")
PAGO = "Protótipo (#1043). Juízes chamados de verdade pelo OpenRouter. Gasto desta rodada: US$ %s (R$ %s)."
FALTA = "Falta o julgamentos.json: rode antes julgar.py --simular (grátis) ou julgar.py --gastar (pago)."


def _ler(nome):
    with open(os.path.join(PASTA, nome), encoding="utf-8") as f:
        return f.read()


def _virgula(valor, casas=2):
    return ("%.*f" % (casas, valor)).replace(".", ",")


def _nome_da_busca(fonte):
    return fonte["nome"].replace(" (linha de base)", "")


def _linha(combo, fontes):
    resumo, forte = combo["resumo"], combo["forte"]
    return {
        "id": combo["id"],
        "nome": "%s · %s · até %d fotos" % (_nome_da_busca(fontes[combo["fonte"]]), combo["juiz"], combo["fotos"]),
        "sem_foto": resumo["sem_foto"],
        "cartoes": resumo["cartoes"],
        "usd_do_juiz": resumo["usd_do_juiz_por_cartao"],
        "usd_com_a_geracao": resumo["usd_por_cartao_com_a_geracao"],
        "forte": {campo: forte[campo] for campo in ("comparados", "empata_ou_ganha", "mesma_foto", "passou")},
    }


def _buscas(resultados):
    linhas = []
    for nome, fonte in resultados["fontes"].items():
        resumo = resultados["resumo"][nome]
        linhas.append({"nome": _nome_da_busca(fonte), "sem_foto": resumo["sem_foto"], "cartoes": resumo["cartoes"],
                       "fotos_por_cartao": resumo["fotos_ao_juiz"] / max(1, resumo["cartoes"])})
    return linhas


def dados_da_pagina(resultados, julgamentos):
    fontes, combos = resultados["fontes"], julgamentos["combinacoes"]
    pares = regua.pares_do_dono(julgamentos, resultados["cartoes"])
    baratas = sorted(combos, key=lambda c: c["resumo"]["usd_por_cartao_com_a_geracao"])
    base = next(c for c in combos if c["id"] == julgamentos["linha_de_base"])
    marca = json.dumps([julgamentos["gerado_em"]] + [par["id"] for par in pares])
    return {
        "versao": hashlib.sha1(marca.encode("utf-8")).hexdigest()[:12],
        "simulado": julgamentos["simulado"],
        "real_por_dolar": REAL_POR_DOLAR,
        "regua": julgamentos["regua"],
        "pares": pares,
        "finalistas": [_linha(c, fontes) for c in regua.finalistas(julgamentos)],
        "linha_de_base": _linha(base, fontes),
        "combinacoes": [_linha(c, fontes) for c in baratas],
        "buscas": _buscas(resultados),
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
    resultados, julgamentos = json.loads(_ler("resultados.json")), json.loads(_ler("julgamentos.json"))
    dados = dados_da_pagina(resultados, julgamentos)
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
