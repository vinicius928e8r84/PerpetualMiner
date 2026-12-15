"""O que a rodada mostra: o dados.js que a pagina.html lê e o resumo no terminal."""
import hashlib
import json
import statistics
import urllib.parse
from datetime import datetime, timezone
from pathlib import Path

import regua

AQUI = Path(__file__).resolve().parent
DADOS = AQUI / "dados.js"
REDUZIDAS = AQUI / "imagens"
PRONTAS = regua.PRONTOS
DECISOES = "Segue a régua de #1041, o conjunto de teste de #1036 e as contas e o teto de #1042"
CABECALHO = "// @generated por gerar.py (DO NOT EDIT): python3 gerar.py refaz este arquivo.\n"


def prontas_de(rodada, modelo):
    return [linha for linha in rodada.imagens.values() if linha["modelo"] == modelo["id"] and linha["status"] in PRONTAS]


def preco_de(rodada, modelo):
    feitas = prontas_de(rodada, modelo)
    return statistics.mean(l["usd"] for l in feitas) if feitas else modelo["usd_por_imagem"]


def papel_de(modelo):
    if modelo.get("linha_de_base"):
        return "linha_de_base"
    return "controle" if modelo.get("controle") else "candidato"


def finalista_em(modelo, julgamento):
    return [idioma for idioma, do_idioma in julgamento["por_idioma"].items() if modelo["id"] in do_idioma["finalistas"]]


def medidas_de(rodada, modelo):
    todas = [linha for linha in rodada.imagens.values() if linha["modelo"] == modelo["id"]]
    feitas = prontas_de(rodada, modelo)
    return {
        "imagens": len(feitas), "falhas": len(todas) - len(feitas),
        "usd_medio": round(preco_de(rodada, modelo), 6) if feitas else None,
        "usd_medido": bool(feitas) and all(l.get("usd_medido") for l in feitas),
        "segundos": round(statistics.median(l["segundos"] for l in feitas), 2) if feitas else None,
        "gasto": round(sum(l["usd"] for l in rodada.livro if l["tipo"] == "imagem" and l["modelo"] == modelo["id"]), 6),
    }


def modelo_para_a_pagina(rodada, modelo, julgamento):
    campos = ("id", "nome", "conta", "usd_por_imagem", "nota", "ligado")
    return {**{campo: modelo.get(campo) for campo in campos}, **medidas_de(rodada, modelo), "papel": papel_de(modelo),
            "finalista_em": finalista_em(modelo, julgamento), "juiz": julgamento["placares"].get(modelo["id"])}


def como_data_url(caminho):
    return "data:image/svg+xml," + urllib.parse.quote(caminho.read_text(encoding="utf-8"), safe=" ='/:.,()")


def nome_cego(cartao_id, modelo_id):
    """O nome do arquivo reduzido não diz o modelo: a página é cega até no endereço da imagem."""
    return hashlib.sha256(("imagem cega #1044|%s|%s" % (cartao_id, modelo_id)).encode()).hexdigest()[:16] + ".webp"


def imagem_para_a_pagina(rodada, cartao_id, modelo_id):
    """A simulada vai dentro do dados.js; a de verdade vai como cópia de ~400 px em imagens/ (a original fica em saida/)."""
    import reduzir
    arquivo = AQUI / rodada.imagens[(cartao_id, modelo_id)]["arquivo"]
    if rodada.mundo.status == "simulado":
        return como_data_url(arquivo)
    return reduzir.para_a_pagina(arquivo, REDUZIDAS / nome_cego(cartao_id, modelo_id)).relative_to(AQUI).as_posix()


def par_para_a_pagina(rodada, par):
    """O par com as duas imagens já no lado em que o dono vai ver."""
    do_candidato = imagem_para_a_pagina(rodada, par["cartao"], par["candidato"])
    de_hoje = imagem_para_a_pagina(rodada, par["cartao"], rodada.plano.base["id"])
    esquerda, direita = (do_candidato, de_hoje) if par["candidato_na"] == "esquerda" else (de_hoje, do_candidato)
    return {**par, "esquerda": esquerda, "direita": direita}


def estado_de(rodada):
    if not rodada.imagens:
        return "vazio"
    return "simulado" if rodada.mundo.status == "simulado" else "real"


def juiz_para_a_pagina(rodada):
    juiz = rodada.plano.tabela["juiz"]
    prontos = [v for v in rodada.vereditos.values() if v["status"] in PRONTAS]
    return {"modelo": juiz["modelo_na_api"], "pares": len(prontos), "falhas": len(rodada.vereditos) - len(prontos),
            "gasto": round(rodada.gasto(tipo="juiz"), 6)}


def escrever_dados(rodada, julgamento):
    plano = rodada.plano
    usados = {par["cartao"] for par in julgamento["pares"]}
    pagina = {
        "estado": estado_de(rodada), "decisoes": DECISOES,
        "gerado_em": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "cambio_brl_por_usd": plano.tabela["cambio_brl_por_usd"], "regua": plano.tabela["regua"],
        "cartoes_no_conjunto": len(plano.cartoes), "idiomas": plano.idiomas,
        "juiz": juiz_para_a_pagina(rodada), "por_idioma": julgamento["por_idioma"], "gasto": round(rodada.gasto(), 6),
        "modelos": [modelo_para_a_pagina(rodada, m, julgamento) for m in plano.modelos],
        "cartoes": [{campo: c[campo] for campo in ("id", "idioma", "termo", "frase")} for c in plano.cartoes if c["id"] in usados],
        "pares": [par_para_a_pagina(rodada, par) for par in julgamento["pares"]],
    }
    DADOS.write_text(CABECALHO + "window.BENCHMARK = " + json.dumps(pagina, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")


def no_juiz(placar):
    notas = ["%s %d%%" % (idioma, round(p["taxa"] * 100)) for idioma, p in placar.items() if p["julgados"]]
    return "juiz: " + ", ".join(notas) if notas else "sem juiz"


def linha_do_resumo(rodada, modelo, julgamento):
    medidas = medidas_de(rodada, modelo)
    tempo = "%.1fs" % medidas["segundos"] if medidas["imagens"] else "-"
    final = ["finalista em " + ", ".join(finalista_em(modelo, julgamento))] if finalista_em(modelo, julgamento) else []
    placar = julgamento["placares"].get(modelo["id"])
    situacao = ([] if papel_de(modelo) == "candidato" else [papel_de(modelo)]) + ([no_juiz(placar)] if placar else []) + final
    situacao = situacao or [no_juiz({})]
    return "  %-22s %2d imagens  %d falhas  US$ %.4f  mediana %-6s %s" % (
        modelo["id"], medidas["imagens"], medidas["falhas"], medidas["gasto"], tempo, "; ".join(situacao))


def resumo(rodada, julgamento):
    plano = rodada.plano
    print("%d Cartões x %d modelos. Abra pagina.html." % (len(plano.cartoes), len(plano.modelos)))
    if rodada.mundo.status == "simulado":
        print("  Dados SIMULADOS: imagens desenhadas, vereditos sorteados, custo de tabela. Nenhuma API de verdade foi chamada.")
    for modelo in plano.modelos:
        print(linha_do_resumo(rodada, modelo, julgamento))
    juiz = juiz_para_a_pagina(rodada)
    # não começa com "  juiz ": quem soma as linhas dos pares no log não leva o total junto
    print("  TOTAL do juiz forte (%s): %d pares, %d falhas, US$ %.4f" % (juiz["modelo"], juiz["pares"], juiz["falhas"], juiz["gasto"]))
    for idioma, do_idioma in julgamento["por_idioma"].items():
        print("  finalista em %s (%s, corte %.0f%%): %s" % (idioma, do_idioma["escolhidos_por"], 100 * do_idioma.get("corte", 0),
                                                         ", ".join(do_idioma["finalistas"]) or "nenhum"))
    print("  %d pares para o dono; gasto total: US$ %.4f" % (len(julgamento["pares"]), rodada.gasto()))
    for aviso in rodada.avisos:
        print("  AVISO: " + aviso)
