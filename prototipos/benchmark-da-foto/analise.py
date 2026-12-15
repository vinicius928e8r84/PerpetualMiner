#!/usr/bin/env python3
"""Junta a rodada paga (execucoes.jsonl) e as notas do juiz forte (forte.jsonl) em julgamentos.json e em resumo.md.

    python3 analise.py

Uma combinação é juiz | formato da resposta | busca | quantas fotos. Para cada uma:
- custo real por Cartão: a média do 'usage.cost' devolvido pelo OpenRouter, em todas as repetições;
- sem foto: os Cartões em que o juiz não ficou com nenhuma foto (nada serviu, ou a resposta não deu para ler): iriam
  para a imagem gerada de hoje, que entra no custo "com a geração";
- juiz forte: em quantos Cartões a escolha empata ou ganha da de hoje (repetição 0 contra repetição 0), por Idioma;
- erros graves: fotos escolhidas que o forte marcou como erro grave;
- estabilidade: em quantos Cartões as repetições (a mesma pergunta com as fotos em outra ordem) ficam com a mesma foto.
"""
import json
import os
import statistics
import sys
import time

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PASTA)
import nucleo  # noqa: E402
from forte import EXECUCOES, HOJE, VOTOS, combinacao, foto_da_execucao, ler_jsonl  # noqa: E402

GERADO = "@generated por prototipos/benchmark-da-foto/analise.py. DO NOT EDIT: rode o roteiro de novo."
EMPATE = 5          # diferença de nota do forte que ainda conta como empate
USAVEL = 55         # a nota mínima do motor (engine/config.json), também para o forte
REGUA = {"empata_ou_ganha": 0.8, "pares_do_dono": 20, "pares_de_controle": 4, "finalistas": 2}
IDIOMAS = ("en", "ru")
# Buscas em cadeia: a primeira (fonte, fotos) em que o juiz fica com uma foto ganha; o custo soma os juízes chamados.
CADEIAS = [(("commons_p180", 8), ("openverse_hoje", 24)), (("commons_p180", 8), ("openverse_hoje", 8)),
           (("openverse_filtrado", 8), ("openverse_hoje", 24)), (("wikidata_p18", 4), ("commons_p180", 8), ("openverse_hoje", 24))]
CAMPOS_DA_FOTO = ("miniatura", "original", "pagina", "titulo", "atribuicao")


def _por_combinacao(execucoes):
    combos = {}
    for r in execucoes:
        combos.setdefault(combinacao(r), {}).setdefault(r["rep"], {})[r["cartao"]] = r
    return combos


def _foto_final(cartao, registro):
    """A foto com que o Cartão fica, ou None (sem foto: iria para a imagem gerada)."""
    if not registro or not registro.get("valido") or not registro.get("serve"):
        return None
    return foto_da_execucao(cartao, registro)


def _final(cartao, registro):
    foto = _foto_final(cartao, registro)
    return foto["miniatura"] if foto else None


def _notas_do_forte(votos):
    """{cartao: [notas de cada pedido válido da repetição 0]} e as notas de outras repetições, para a variância do forte."""
    por_cartao, outras = {}, {}
    for v in votos:
        if v.get("valido"):
            (por_cartao if v["rep"] == 0 else outras).setdefault(v["cartao"], []).append(v["notas"])
    return por_cartao, outras


def _nota(pedidos, url):
    for notas in pedidos:
        if url in notas:
            return notas[url]
    return None


def comparar(pedidos, hoje, barata):
    """'ganha' | 'empata' | 'perde' | None (o forte ainda não deu nota), da barata contra a de hoje."""
    if hoje == barata:
        return "empata"
    if barata is None:
        n = _nota(pedidos, hoje)
        return None if n is None else ("perde" if n["nota"] >= USAVEL and not n["erro_grave"] else "ganha")
    nb = _nota(pedidos, barata)
    if nb is None:
        return None
    if hoje is None:
        return "ganha" if nb["nota"] >= USAVEL and not nb["erro_grave"] else "perde"
    juntas = next((notas for notas in pedidos if hoje in notas and barata in notas), None)
    if juntas is None:
        return None
    diferenca = juntas[barata]["nota"] - juntas[hoje]["nota"]
    return "ganha" if diferenca > EMPATE else ("perde" if diferenca < -EMPATE else "empata")


def _media(valores):
    valores = list(valores)
    return sum(valores) / len(valores) if valores else 0.0


def _estabilidade(cartoes, reps):
    if len(reps) < 2:
        return None
    iguais = comparados = 0
    for c in cartoes:
        registros = [reps[r].get(c["id"]) for r in sorted(reps)]
        if any(x is None for x in registros):
            continue
        comparados += 1
        iguais += len({_final(c, x) for x in registros}) == 1
    return {"iguais": iguais, "comparados": comparados, "reps": len(reps)}


def _votos(cartoes, finais, hoje_rep0, pedidos_do_forte):
    """Por Cartão, o resultado da escolha contra a de hoje (repetição 0), pelas notas do forte no mesmo pedido."""
    votos = {}
    for c in cartoes:
        pedidos = pedidos_do_forte.get(c["id"], [])
        hoje, barata = hoje_rep0.get(c["id"]), finais[c["id"]]
        resultado = comparar(pedidos, hoje, barata)
        nota = _nota(pedidos, barata) if barata else None
        votos[c["id"]] = {"resultado": resultado, "mesma_foto": hoje == barata and hoje is not None,
                          "erro_grave": bool(nota and nota["erro_grave"]),
                          "voto": {"ganha": "barata", "empata": "iguais", "perde": "hoje"}.get(resultado),
                          "nota": nota["nota"] if nota else None}
    return votos


def _por_idioma(cartoes, votos):
    """A taxa do corte por Idioma, e a qualidade absoluta: nota média do forte e Cartões com foto boa (55+, sem erro grave)."""
    saida = {}
    for idioma in IDIOMAS + ("todos",):
        ids = [c["id"] for c in cartoes if idioma == "todos" or c["idioma"] == idioma]
        lidos = [votos[i] for i in ids if votos[i]["resultado"]]
        bons = sum(1 for v in lidos if v["resultado"] != "perde")
        notas = [votos[i]["nota"] for i in ids if votos[i]["nota"] is not None]
        saida[idioma] = {
            "cartoes": len(ids), "comparados": len(lidos), "empata_ou_ganha": bons,
            "ganha": sum(1 for v in lidos if v["resultado"] == "ganha"), "perde": len(lidos) - bons,
            "mesma_foto": sum(1 for v in lidos if v["mesma_foto"]),
            "erros_graves": sum(1 for i in ids if votos[i]["erro_grave"]), "faltam": len(ids) - len(lidos),
            "taxa": bons / len(lidos) if lidos else 0.0,
            "nota_media": _media(notas) if notas else None,
            "foto_boa": sum(1 for i in ids if votos[i]["nota"] is not None and votos[i]["nota"] >= USAVEL and not votos[i]["erro_grave"])}
    return saida


def resumir(nome, reps, cartoes, hoje_rep0, pedidos_do_forte):
    medidos = {c["id"] for c in cartoes}
    reps = {n: {i: r for i, r in rep.items() if i in medidos} for n, rep in reps.items()}  # sem os Cartões de reserva
    rep0 = reps.get(0, {})
    todos = [r for rep in reps.values() for r in rep.values()]
    finais = {c["id"]: _final(c, rep0.get(c["id"])) for c in cartoes}
    completos = all(c["id"] in rep0 for c in cartoes)
    usd = _media(r.get("usd", 0.0) for r in todos)
    sem_foto = sum(1 for c in cartoes if finais[c["id"]] is None)
    resumo = {
        "cartoes": len(rep0), "completa": completos, "execucoes": len(todos),
        "invalidas": sum(1 for r in todos if not r.get("valido")),
        "sem_foto": sem_foto,
        "sem_foto_media": _media(sum(1 for c in cartoes if _final(c, rep.get(c["id"])) is None) for rep in reps.values()),
        "usd_do_juiz_por_cartao": usd,
        "usd_por_cartao_com_a_geracao": usd + (sem_foto / max(1, len(cartoes))) * nucleo.USD_DA_IMAGEM_GERADA,
        "segundos_mediana": statistics.median([r["seg"] for r in todos if r.get("seg")] or [0]),
        "tokens_de_entrada": _media(r.get("tokens", {}).get("entrada", 0) for r in todos if not r.get("sem_candidata")),
        "tokens_de_saida": _media(r.get("tokens", {}).get("saida", 0) for r in todos if not r.get("sem_candidata")),
        "estabilidade": _estabilidade(cartoes, reps),
    }
    votos = _votos(cartoes, finais, hoje_rep0, pedidos_do_forte)
    forte = {"por_idioma": _por_idioma(cartoes, votos), "por_rep": {}}
    for numero, rep in sorted(reps.items()):
        if all(c["id"] in rep for c in cartoes):
            finais_da_rep = {c["id"]: _final(c, rep.get(c["id"])) for c in cartoes}
            forte["por_rep"][numero] = _por_idioma(cartoes, _votos(cartoes, finais_da_rep, hoje_rep0, pedidos_do_forte))
    juiz, formato, fonte, n = nome.split("|")
    escolhas = {}
    for c in cartoes:
        foto = _foto_final(c, rep0.get(c["id"]))
        escolhas[c["id"]] = {"serviu": foto is not None, "foto": {k: foto.get(k) for k in CAMPOS_DA_FOTO} if foto else None}
    return {"id": nome, "juiz": juiz, "formato": formato, "fonte": fonte, "fotos": int(n), "resumo": resumo, "escolhas": escolhas,
            "votos_do_forte": votos, "forte": forte}


def _cadeia_numa_rep(chaves, combos, numero, cartoes):
    """{cartao: registro} da cadeia numa repetição, ou None se falta algum passo de algum Cartão."""
    rep = {}
    for c in cartoes:
        usd, escolhido = 0.0, None
        for chave in chaves:
            r = combos[chave][numero].get(c["id"])
            if r is None:
                return None
            usd += r.get("usd", 0.0)
            if _final(c, r):
                escolhido = r
                break
        rep[c["id"]] = dict(escolhido or {"valido": True, "serve": False, "seg": 0}, usd=usd, rep=numero, cartao=c["id"])
    return rep


def cadeia(juiz, formato, passos, combos, cartoes, hoje_rep0, pedidos_do_forte):
    """Busca em ordem: a primeira (fonte, fotos) em que o juiz fica com uma foto ganha; o custo soma os juízes chamados."""
    chaves = ["%s|%s|%s|%d" % (juiz, formato, fonte, n) for fonte, n in passos]
    if any(k not in combos or 0 not in combos[k] for k in chaves):
        return None
    # cada repetição que todos os passos têm, completa (a repetição 0 sempre)
    reps = {}
    for numero in sorted(set.intersection(*(set(combos[k]) for k in chaves))):
        rep = _cadeia_numa_rep(chaves, combos, numero, cartoes)
        if rep is None and numero == 0:
            return None
        if rep is not None:
            reps[numero] = rep
    nome = "%s|%s|%s|0" % (juiz, formato, " > ".join("%s:%d" % passo for passo in passos))
    combo = resumir(nome, reps, cartoes, hoje_rep0, pedidos_do_forte)
    combo["cadeia"] = chaves
    return combo


def _juntar_reps(combo):
    """As repetições somadas, por Idioma: a taxa de todos os Cartões de todas as repetições e os erros graves por repetição (média).
    Só quando todas as repetições já têm nota do forte; senão, fica a repetição 0."""
    reps = combo["forte"]["por_rep"]
    if len(reps) < 2 or any(reps[r][i]["faltam"] for r in reps for i in IDIOMAS):
        return dict(combo["forte"]["por_idioma"], repeticoes=1)
    junto = {"repeticoes": len(reps)}
    for idioma in IDIOMAS + ("todos",):
        lidos = [reps[r][idioma] for r in reps]
        comparados = sum(x["comparados"] for x in lidos)
        bons = sum(x["empata_ou_ganha"] for x in lidos)
        junto[idioma] = {"comparados": comparados, "empata_ou_ganha": bons, "faltam": 0,
                         "taxa": bons / comparados if comparados else 0.0,
                         "erros_graves": _media(x["erros_graves"] for x in lidos),
                         "taxas": [x["taxa"] for x in lidos]}
    return junto


def passou_no_corte(combo, hoje):
    """O corte do forte (#1041): empata ou ganha em pelo menos 80% em cada Idioma, sem mais erros graves que a de hoje.
    Com repetições, vale a soma delas (a média dos erros graves por repetição)."""
    if not combo["resumo"]["completa"]:
        return {i: False for i in IDIOMAS}
    junto = combo["forte"]["junto"]
    return {i: (junto[i]["taxa"] >= REGUA["empata_ou_ganha"] and junto[i]["faltam"] == 0
                and junto[i]["erros_graves"] <= hoje["forte"]["por_idioma"][i]["erros_graves"])
            for i in IDIOMAS}


def montar():
    cartoes = nucleo.cartoes()
    execucoes = [r for r in ler_jsonl(EXECUCOES) if not r["juiz"].endswith("-gratis")]
    combos = _por_combinacao(execucoes)
    pedidos, outras = _notas_do_forte(ler_jsonl(VOTOS))
    hoje_rep0 = {c["id"]: _final(c, combos.get(HOJE, {}).get(0, {}).get(c["id"])) for c in cartoes}
    lista = [resumir(nome, reps, cartoes, hoje_rep0, pedidos) for nome, reps in sorted(combos.items())]
    for juiz, formato in sorted({(c["juiz"], c["formato"]) for c in lista}):
        for passos in CADEIAS:
            extra = cadeia(juiz, formato, passos, combos, cartoes, hoje_rep0, pedidos)
            if extra:
                lista.append(extra)
    incompletas = [c["id"] for c in lista if not c["resumo"]["completa"]]
    lista = [c for c in lista if c["resumo"]["completa"]]
    hoje = next((c for c in lista if c["id"] == HOJE), None)
    for combo in lista:
        combo["forte"]["junto"] = _juntar_reps(combo)
    for combo in lista:
        combo["corte"] = passou_no_corte(combo, hoje) if hoje else {i: False for i in IDIOMAS}
        combo["forte"]["passou"] = all(combo["corte"].values())
    # a mesma pergunta de hoje com as fotos em outra ordem: o quanto o juiz de hoje empata com ele mesmo
    controle_de_hoje = [{"rep": rep, "por_idioma": stats} for rep, stats in sorted(hoje["forte"]["por_rep"].items()) if rep] if hoje else []
    return {"cartoes": cartoes, "combinacoes": lista, "hoje": hoje, "incompletas": incompletas, "controle_de_hoje": controle_de_hoje,
            "forte_variancia": dict(_variancia_do_forte(pedidos, outras) or {},
                                    **_veredito_do_forte_repete(lista, hoje_rep0, outras)),
            "gasto_usd": nucleo.Livro(float("inf")).total}


def _variancia_do_forte(pedidos, outras):
    diferencas, graves = [], [0, 0]
    for cartao, lista in outras.items():
        for notas in lista:
            for url, n in notas.items():
                antes = _nota(pedidos.get(cartao, []), url)
                if antes:
                    diferencas.append(abs(n["nota"] - antes["nota"]))
                    graves[0] += n["erro_grave"] == antes["erro_grave"]
                    graves[1] += 1
    if not diferencas:
        return None
    return {"cartoes": len(outras), "fotos": len(diferencas), "diferenca_media": _media(diferencas),
            "diferenca_mediana": statistics.median(diferencas), "diferenca_maxima": max(diferencas),
            "ate_empate": sum(1 for d in diferencas if d <= EMPATE), "grave_igual": graves[0]}


def _veredito_do_forte_repete(lista, hoje_rep0, outras):
    """Nos Cartões que o forte julgou duas vezes: o veredito (ganha, empata, perde) de cada combinação contra a de hoje
    sai igual com as notas da outra rodada? Só os pares de foto diferente, onde o forte decide alguma coisa."""
    iguais = total = mudou_o_corte = 0
    for combo in lista:
        for cid, voto in combo["votos_do_forte"].items():
            if cid not in outras or voto["mesma_foto"] or not voto["resultado"]:
                continue
            barata = combo["escolhas"][cid]["foto"]
            outro = comparar(outras[cid], hoje_rep0[cid], barata["miniatura"] if barata else None)
            if outro is None:
                continue
            total += 1
            iguais += outro == voto["resultado"]
            mudou_o_corte += (outro == "perde") != (voto["resultado"] == "perde")
    return {"pares": total, "mesmo_veredito": iguais, "mesmo_lado_do_corte": total - mudou_o_corte}


def gravar_julgamentos(dados):
    hoje = dados["hoje"]
    combos = dados["combinacoes"]
    julgamentos = {
        "_": GERADO, "simulado": False, "gerado_em": time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()),
        "cartoes": len(dados["cartoes"]), "nota_minima": USAVEL, "usd_da_imagem_gerada": nucleo.USD_DA_IMAGEM_GERADA,
        "regua": REGUA, "empate": EMPATE, "linha_de_base": HOJE, "juiz_forte": nucleo.ler_json("candidatos.json")["forte"]["modelo"],
        "gasto_usd": dados["gasto_usd"], "controle_de_hoje": dados["controle_de_hoje"], "forte_variancia": dados["forte_variancia"],
        "combinacoes": combos,
    }
    if hoje is None:
        julgamentos["combinacoes"] = []
    with open(os.path.join(PASTA, "julgamentos.json"), "w", encoding="utf-8") as f:
        json.dump(julgamentos, f, ensure_ascii=False, separators=(",", ":"))
    return julgamentos


def _pct(parte, todo):
    return "%d/%d (%d%%)" % (parte, todo, round(100.0 * parte / todo)) if todo else "–"


def _reps(c, idioma):
    """'93% · 90% = 92%': a taxa do corte em cada repetição e a soma (só quando há mais de uma com nota do forte)."""
    junto = c["forte"]["junto"]
    if junto["repeticoes"] < 2:
        return ""
    return " · ".join("%d%%" % round(100 * t) for t in junto[idioma]["taxas"]) + " = %d%%" % round(100 * junto[idioma]["taxa"])


def _linha_md(c):
    r, f = c["resumo"], c["forte"]["por_idioma"]
    est = r["estabilidade"]
    corte = ", ".join(i for i in IDIOMAS if c["corte"][i]) or "não"
    return "| %s | %s | %s | %s | %s | %.2f | %.2f | %d | %s | %s | %s | %s | %s | %d | %s | %s |" % (
        c["juiz"], c["formato"], c["fonte"], c["fotos"] or "cadeia",
        corte, r["usd_do_juiz_por_cartao"] * 1000, r["usd_por_cartao_com_a_geracao"] * 1000, r["sem_foto"],
        _pct(f["en"]["empata_ou_ganha"], f["en"]["comparados"]), _reps(c, "en"),
        _pct(f["ru"]["empata_ou_ganha"], f["ru"]["comparados"]), _reps(c, "ru"),
        "%.0f" % f["todos"]["nota_media"] if f["todos"]["nota_media"] is not None else "–",
        f["todos"]["foto_boa"], "%d en + %d ru" % (f["en"]["erros_graves"], f["ru"]["erros_graves"]),
        _pct(est["iguais"], est["comparados"]) if est else "–")


def resumo_md(dados):
    combos = sorted(dados["combinacoes"], key=lambda c: c["resumo"]["usd_por_cartao_com_a_geracao"])
    linhas = ["| Juiz | Formato | Busca | Fotos | Passa no corte | US$ do juiz por 1.000 Cartões | US$ por 1.000 com a geração | Sem foto (de 50) "
              "| Forte: empata ou ganha, en | en por repetição | ru | ru por repetição | Nota média do forte | Foto boa (de 50) "
              "| Erros graves | Mesma foto nas repetições |",
              "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    linhas += [_linha_md(c) for c in combos]
    return "\n".join(linhas)


def main():
    dados = montar()
    if dados["hoje"] is None:
        sys.exit("Falta a linha de base (%s) em execucoes.jsonl." % HOJE)
    gravar_julgamentos(dados)
    texto = resumo_md(dados)
    with open(os.path.join(PASTA, "resumo.md"), "w", encoding="utf-8") as f:
        f.write(texto + "\n")
    print(texto)
    print("variância do forte:", json.dumps(dados["forte_variancia"]))
    print("gasto da tarefa: US$ %.4f" % dados["gasto_usd"])


if __name__ == "__main__":
    main()
