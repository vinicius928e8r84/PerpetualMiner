"""O resumo da medição de custo (#1036): lê o que o medidor gravou numa pasta de saída e escreve o `resumo.md`."""
import datetime
import json
import os
import statistics

CAMBIO = 5.71  # BCE, 2026-12-10, o mesmo da decisão do dono
ETAPAS_PAGAS = ("texto", "triagem", "juiz", "imagem_gerada", "voz_de_reserva")


def ler_json(caminho):
    with open(caminho, encoding="utf-8") as arquivo:
        return json.load(arquivo)


def ler_jsonl(caminho):
    if not os.path.exists(caminho):
        return []
    with open(caminho, encoding="utf-8") as arquivo:
        return [json.loads(linha) for linha in arquivo if linha.strip()]


def agora_utc():
    return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()


def usd_brl(usd):
    return "US$ %.4f (R$ %.2f)" % (usd, usd * CAMBIO)


def _mediana(valores):
    return statistics.median(valores) if valores else 0.0


def _etapa_do_resumo(chamada):
    etapa = chamada["etapa"]
    if etapa == "texto" and chamada.get("tentativa", 1) > 1:
        return "texto (nova tentativa)"
    if etapa == "juiz" and chamada.get("modo_do_juiz") not in (None, "real_only"):
        return "juiz (2ª rodada, com a gerada)"
    return etapa


def _motivos(chamadas):
    motivos = []
    textos = [c for c in chamadas if c["etapa"] == "texto"]
    if len(textos) > 1:
        motivos.append("%d pedidos de texto" % len(textos))
    juizes = [c for c in chamadas if c["etapa"] == "juiz"]
    if len(juizes) > 1:
        motivos.append("%d rodadas de juiz" % len(juizes))
    if juizes:
        motivos.append("%d fotos ao juiz (%.1f MB)" % (sum(c.get("fotos", 0) for c in juizes), sum(c.get("bytes_das_fotos", 0) for c in juizes) / 1e6))
    for imagem in (c for c in chamadas if c["etapa"] == "imagem_gerada"):
        motivos.append("imagem gerada %s %s" % (imagem.get("qualidade") or "?", imagem.get("tamanho") or ""))
    if any(c["etapa"] == "voz_de_reserva" for c in chamadas):
        motivos.append("voz de reserva paga")
    return "; ".join(motivos) or "-"


def escrever_resumo(saida):
    chamadas = [c for c in ler_jsonl(os.path.join(saida, "chamadas.jsonl")) if not c.get("bloqueada")]
    cartoes = ler_jsonl(os.path.join(saida, "cartoes.jsonl"))
    etapas = ler_jsonl(os.path.join(saida, "etapas.jsonl"))
    rodadas = ler_jsonl(os.path.join(saida, "rodadas.jsonl"))
    painel = ler_json(os.path.join(saida, "painel.json")) if os.path.exists(os.path.join(saida, "painel.json")) else None
    linhas = ["# Custo medido (#1036): resumo", "", "Gerado em %s pelo `prototipos/custo-medido/medir.py`. Câmbio: US$ 1 = R$ %.2f (BCE, 2026-12-10)." % (agora_utc(), CAMBIO), ""]
    linhas += ["## Rodadas", "", "| modo | início (UTC) | fim (UTC) | Frases | parou na trava | gasto da rodada | total acumulado |", "|---|---|---|---|---|---|---|"]
    for r in rodadas:
        linhas.append("| %s | %s | %s | %d de %d | %s | %s | %s |" % (r["modo"], r["inicio_utc"], r["fim_utc"], r["frases_feitas"], r["frases_pedidas"],
                                                             "sim" if r["parou_na_trava"] else "não", usd_brl(r["gasto_da_rodada_usd"]), usd_brl(r["gasto_total_usd"])))
    for modo in sorted({c["modo"] for c in cartoes}):
        linhas += _resumo_do_modo(modo, [c for c in chamadas if c["modo"] == modo], [c for c in cartoes if c["modo"] == modo],
                                  [e for e in etapas if e["modo"] == modo])
    linhas += _conferencia_do_painel(chamadas, cartoes, rodadas, painel)
    with open(os.path.join(saida, "resumo.md"), "w", encoding="utf-8") as arquivo:
        arquivo.write("\n".join(linhas) + "\n")


def _resumo_do_modo(modo, chamadas, cartoes, etapas):
    n = len(cartoes) or 1
    linhas = ["", "## %s: %d Cartões" % (modo, len(cartoes)), "", "### Custo por etapa", "",
              "| etapa | chamadas | total | média por Cartão | sem usage real |", "|---|---|---|---|---|"]
    por_etapa = {}
    for c in chamadas:
        if c["etapa"] in ETAPAS_PAGAS:
            por_etapa.setdefault(_etapa_do_resumo(c), []).append(c)
    total = sum(c.get("usd", 0) for c in chamadas)
    for etapa, lista in sorted(por_etapa.items(), key=lambda item: -sum(c.get("usd", 0) for c in item[1])):
        soma = sum(c.get("usd", 0) for c in lista)
        sem = sum(1 for c in lista if not c.get("medido") and not c.get("erro") and c["etapa"] != "voz_de_reserva")
        linhas.append("| %s | %d | %s | %s | %d |" % (etapa, len(lista), usd_brl(soma), usd_brl(soma / n), sem))
    linhas.append("| **total** | %d | **%s** | **%s** | |" % (sum(len(v) for v in por_etapa.values()), usd_brl(total), usd_brl(total / n)))

    por_cartao = sorted(((sum(c.get("usd", 0) for c in chamadas if c["frase"] == k["frase"]), k) for k in cartoes), key=lambda item: item[0])
    if por_cartao:
        valores = [v for v, _ in por_cartao]
        linhas += ["", "### Distribuição por Cartão", "",
                   "- mais barato: %s (%s, %s)" % (usd_brl(valores[0]), por_cartao[0][1]["frase"], por_cartao[0][1]["termo"]),
                   "- do meio (mediana): %s" % usd_brl(_mediana(valores)),
                   "- média: %s" % usd_brl(statistics.mean(valores)), "", "Os 5 mais caros:", "",
                   "| Frase | Termo | classe | custo | motivo |", "|---|---|---|---|---|"]
        for valor, k in reversed(por_cartao[-5:]):
            linhas.append("| %s | %s | %s | %s | %s |" % (k["frase"], k["termo"], k["classe"], usd_brl(valor), _motivos([c for c in chamadas if c["frase"] == k["frase"]])))

    linhas += ["", "### Imagem do Cartão", "", "| Idioma | classe | foto real | gerada | pulada | nenhuma | outro |", "|---|---|---|---|---|---|---|"]
    grupos = sorted({(k["idioma"], k["classe"]) for k in cartoes})
    for idioma, classe in grupos:
        do_grupo = [k["imagem"] for k in cartoes if (k["idioma"], k["classe"]) == (idioma, classe)]
        conhecidos = ("foto_real", "gerada", "pulada", "nenhuma")
        linhas.append("| %s | %s | %s | %d |" % (idioma, classe, " | ".join(str(do_grupo.count(x)) for x in conhecidos), sum(1 for x in do_grupo if x not in conhecidos)))
    qualidades = {}
    for c in chamadas:
        if c["etapa"] == "imagem_gerada" and not c.get("erro"):
            chave = "%s, %s" % (c.get("qualidade") or "não veio", c.get("tamanho") or "?")
            qualidades[chave] = qualidades.get(chave, 0) + 1
    linhas += ["", "Qualidade que a API escolheu (o motor não manda `quality`): %s" % (", ".join("%s: %d" % item for item in qualidades.items()) or "nenhuma imagem gerada")]

    linhas += ["", "### Tempo", "", "| etapa | mediana (s) | pior (s) | vezes |", "|---|---|---|---|"]
    tempos = {}
    for e in etapas:
        tempos.setdefault(e["etapa"], []).append(e["segundos"])
    for c in chamadas:
        tempos.setdefault("chamada: " + _etapa_do_resumo(c), []).append(c.get("segundos", 0))
    tempos["Cartão inteiro (Envio)"] = [k["segundos"] for k in cartoes]
    for etapa, valores in tempos.items():
        linhas.append("| %s | %.1f | %.1f | %d |" % (etapa, _mediana(valores), max(valores), len(valores)))

    falhas = [k for k in cartoes if k["envio"] != "completed" or k["cartao"] != "added"]
    linhas += ["", "### Cartões que não entraram", ""]
    linhas += ["- %s (%s): Envio %s, Cartão %s, erro %s" % (k["frase"], k["termo"], k["envio"], k["cartao"], k["erro"]) for k in falhas] or ["nenhum"]
    return linhas


def _conferencia_do_painel(chamadas, cartoes, rodadas, painel):
    pagas = [c for c in chamadas if c["modo"] in ("centavos", "rodada")]
    if not pagas:
        return []
    medido = sum(c.get("usd", 0) for c in pagas)
    tabela = sum(k["tabela_do_motor_usd"] for k in cartoes if k["modo"] in ("centavos", "rodada"))
    janela = [r for r in rodadas if r["modo"] in ("centavos", "rodada")]
    por_modelo = {}
    for c in (c for c in pagas if c["etapa"] in ETAPAS_PAGAS):
        por_modelo[c.get("modelo") or "?"] = por_modelo.get(c.get("modelo") or "?", 0) + c.get("usd", 0)
    linhas = ["", "## Três contas: a tabela do motor, o medidor e o painel da OpenAI", "",
              "| conta | total (ensaio de centavos + rodada) |", "|---|---|",
              "| tabela do motor (`costs.jsonl`, preço fixo da imagem) | %s |" % usd_brl(tabela),
              "| medidor (`usage` real de cada chamada) | %s |" % usd_brl(medido),
              "| painel Usage da OpenAI | %s |" % (usd_brl(painel["usd"]) + " (anotado em %s)" % painel["em"] if painel else "a conferir (abaixo)"), ""]
    if painel:
        linhas.append("Diferença painel − medidor: %s (%+.1f%%)." % (usd_brl(painel["usd"] - medido), 100 * (painel["usd"] - medido) / medido if medido else 0))
    linhas += ["", "Por modelo, pelo medidor (o painel agrupa assim):", "", "| modelo | medidor |", "|---|---|"]
    linhas += ["| %s | %s |" % (modelo, usd_brl(valor)) for modelo, valor in sorted(por_modelo.items(), key=lambda item: -item[1])]
    linhas += ["", "### Como conferir no painel", "",
               "1. Espere o dia seguinte (o painel atrasa até 24 h).",
               "2. Abra https://platform.openai.com/usage , escolha o projeto da chave de teste e, em *API keys*, só a chave de teste.",
               "3. Período: de %s a %s (UTC); o painel mostra por dia, então pegue o(s) dia(s) inteiro(s) e confira que a chave não foi usada fora da rodada." % (
                   min(r["inicio_utc"] for r in janela), max(r["fim_utc"] for r in janela)),
               "4. Anote o total em dólar (e, se der, o de cada modelo da tabela acima).",
               "5. Rode `bash prototipos/custo-medido/medir.sh painel <total em US$>`: este resumo ganha a linha do painel e a diferença."]
    return linhas


