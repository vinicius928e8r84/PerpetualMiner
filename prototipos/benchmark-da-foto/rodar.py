#!/usr/bin/env python3
"""Benchmark da foto (#1043): cada fonte de busca, no mesmo conjunto de teste.

Supõe as recomendações ★ de #1041 (a régua) e o conjunto de teste da #1036,
ainda sem resposta do dono. PROTÓTIPO DESCARTÁVEL: não entra na main.

Roda SÓ o que é grátis e sem chave:
  - Openverse como o motor busca hoje (a linha de base);
  - Openverse com category=photograph e o filtro grátis pelas etiquetas;
  - Wikimedia Commons pelo conceito do Wikidata (P180, "mostra este conceito");
  - a imagem principal do conceito no Wikidata (P18).
Toda candidata sai com a miniatura de 600 px, que é o que iria ao juiz.

Os juízes pagos estão declarados em JUIZES e DESLIGADOS: só rodam com
--juizes-pagos, a chave no ambiente e TETO_USD definido (#1042). O caminho
pago nunca foi executado.

Uso:  python3 rodar.py            (grava resultados.json; depois: python3 pagina.py)
Só a biblioteca padrão. As respostas das APIs ficam em cache/ (fora do git).
"""
import argparse
import hashlib
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

PASTA = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(PASTA, "cache")
UA = "PerpetualMiner-benchmark/0.1 (https://github.com/vinicius928e8r84/PerpetualMiner; prototipo #1043)"
MINIATURA = 600  # px de largura: o que iria ao juiz (pesquisa #1037); é a do /thumb/ do Openverse
MINIATURA_COMMONS = 500  # o Commons só serve larguras padrão: pedir 600 devolve 960 (testado), então 500
FOTOS_POR_FONTE = 8  # o motor de hoje pede 8 por consulta
FOTOS_HOJE = 24  # e junta até 24 por Cartão
CONSULTAS_HOJE = 3  # o motor tenta até 8 variações; aqui 3: cada pedido ao Openverse levou ~10 s e o prazo era curto
CONSULTAS_FILTRADO = 2

sys.path.insert(0, PASTA)
sys.path.insert(0, os.path.join(PASTA, "..", "..", "engine"))
from image_queries import _english_query_variants_from_text as variacoes_do_motor  # noqa: E402
from juizes import JUIZES, juizes_ligados  # noqa: E402
CONFIANCA_MINIMA = 0.9  # etiqueta de máquina do Openverse

PAUSA = {"api.openverse.org": 0.62, "www.wikidata.org": 0.35, "commons.wikimedia.org": 0.35}
_trava = {host: threading.Lock() for host in PAUSA}
pedidos = {host: 0 for host in PAUSA}


PRAZO = [None]  # instante (time.time) depois do qual nenhum pedido novo sai
_proximo = {host: 0.0 for host in PAUSA}


def buscar_json(host, caminho, parametros):
    """GET com cache em disco; os pedidos a um servidor saem espaçados por PAUSA; 2 tentativas."""
    url = "https://%s%s?%s" % (host, caminho, urllib.parse.urlencode(parametros))
    arquivo = os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest() + ".json")
    if os.path.exists(arquivo):
        with open(arquivo, encoding="utf-8") as f:
            return json.load(f)
    erro = None
    for tentativa in range(2):
        with _trava[host]:
            agora = time.time()
            saida = max(agora, _proximo[host])
            _proximo[host] = saida + PAUSA[host]
        if PRAZO[0] and saida > PRAZO[0]:
            raise RuntimeError("não rodou: acabou o prazo da rodada")
        time.sleep(max(0.0, saida - time.time()))
        try:
            pedido = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(pedido, timeout=40) as resposta:
                dados = json.loads(resposta.read().decode("utf-8"))
            with _trava[host]:
                pedidos[host] += 1
            os.makedirs(CACHE, exist_ok=True)
            with open(arquivo + ".tmp", "w", encoding="utf-8") as f:
                json.dump(dados, f)
            os.replace(arquivo + ".tmp", arquivo)
            return dados
        except (urllib.error.URLError, TimeoutError, ValueError, OSError) as e:
            erro = e
    raise RuntimeError("%s: %s" % (host, erro))


# ---------------------------------------------------------------- Openverse

def _openverse(consulta, limite, so_fotografia):
    parametros = {"q": consulta, "page_size": limite, "license_type": "all", "mature": "false"}
    if so_fotografia:
        parametros["category"] = "photograph"
    dados = buscar_json("api.openverse.org", "/v1/images/", parametros)
    return dados.get("results", [])


def _candidata_openverse(r, bateu=None):
    return {
        "miniatura": r.get("thumbnail"),
        "pagina": r.get("foreign_landing_url"),
        "titulo": r.get("title") or "",
        "licenca": ("%s %s" % (r.get("license") or "", r.get("license_version") or "")).strip(),
        "atribuicao": r.get("attribution") or "",
        "largura": r.get("width"),
        "altura": r.get("height"),
        "bateu": bateu,
    }


def openverse_hoje(frase, conceito):
    """Linha de base: a busca do motor de hoje (engine/google_images.py), 8 fotos, sem filtro."""
    achadas, ids, consultas = [], set(), []
    for consulta in variacoes_do_motor(conceito["consulta"])[:CONSULTAS_HOJE]:
        consultas.append(consulta)
        for r in _openverse(consulta, FOTOS_POR_FONTE, so_fotografia=False):
            if r["id"] not in ids:
                ids.add(r["id"])
                achadas.append(r)
        if len(achadas) >= FOTOS_HOJE:
            break
    achadas = achadas[:FOTOS_HOJE]
    return {"candidatas": [_candidata_openverse(r) for r in achadas], "vistas": len(achadas), "consultas": consultas}


def _etiqueta_que_bate(r, aceitas):
    """Etiqueta de máquina com confiança >= 0,9, ou etiqueta posta por uma pessoa (sem nota)."""
    for etiqueta in r.get("tags") or []:
        nome = (etiqueta.get("name") or "").lower()
        nota = etiqueta.get("accuracy")
        if nota is not None and nota < CONFIANCA_MINIMA:
            continue
        for aceita in aceitas:
            if aceita == nome or aceita in nome.split() or (" " in aceita and aceita in nome):
                return "%s (%s)" % (nome, "máquina %.2f" % nota if nota is not None else "pessoa")
    return None


def openverse_filtrado(frase, conceito):
    """Openverse só fotografia, 20 vistas, e só passa quem tem a etiqueta do conceito."""
    passaram, ids, consultas, vistas = [], set(), [], 0
    for consulta in variacoes_do_motor(conceito["consulta"])[:CONSULTAS_FILTRADO]:
        consultas.append(consulta)
        for r in _openverse(consulta, 20, so_fotografia=True):
            if r["id"] in ids:
                continue
            ids.add(r["id"])
            vistas += 1
            bateu = _etiqueta_que_bate(r, [e.lower() for e in conceito["etiquetas"]])
            if bateu:
                passaram.append(_candidata_openverse(r, bateu))
        if len(passaram) >= 4:  # menos consultas: para quando já há finalistas
            break
    return {"candidatas": passaram[:FOTOS_POR_FONTE], "vistas": vistas, "consultas": consultas}


# ------------------------------------------------------- Wikidata e Commons

def conceito_do_wikidata(conceito):
    """O Q-id cuja descrição bate com a dica; sem dica que bata, não chuta."""
    if not conceito.get("wikidata"):
        return None
    dados = buscar_json("www.wikidata.org", "/w/api.php", {
        "action": "wbsearchentities", "search": conceito["wikidata"], "language": "en",
        "format": "json", "limit": 7})
    for r in dados.get("search", []):
        descricao = (r.get("description") or "").lower()
        if any(d in descricao for d in conceito["dica"]):
            return {"qid": r["id"], "rotulo": r.get("label"), "descricao": r.get("description")}
    return None


def _sem_html(texto):
    saida, dentro = [], False
    for c in texto or "":
        if c == "<":
            dentro = True
        elif c == ">":
            dentro = False
        elif not dentro:
            saida.append(c)
    return "".join(saida).strip()


def _candidatas_commons(paginas):
    candidatas = []
    for p in sorted(paginas, key=lambda p: p.get("index", 0)):
        info = (p.get("imageinfo") or [{}])[0]
        if not info.get("thumburl"):
            continue
        meta = info.get("extmetadata") or {}
        licenca = (meta.get("LicenseShortName") or {}).get("value", "")
        autor = _sem_html((meta.get("Artist") or {}).get("value", ""))
        titulo = p.get("title", "").replace("File:", "")
        candidatas.append({
            "miniatura": info["thumburl"].split("?")[0],
            "pagina": info.get("descriptionurl"),
            "titulo": titulo,
            "licenca": licenca,
            "atribuicao": "%s, por %s, %s, via Wikimedia Commons" % (titulo, autor or "autor não informado", licenca),
            "largura": info.get("width"),
            "altura": info.get("height"),
            "bateu": None,
        })
    return candidatas


_INFO = {"prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": MINIATURA_COMMONS,
         "iiextmetadatafilter": "LicenseShortName|Artist", "format": "json"}


def commons_p180(frase, conceito):
    """Commons: arquivos marcados como 'mostra este conceito' (P180 = Q-id)."""
    wd = conceito.get("_wd")
    if not wd:
        return {"candidatas": [], "vistas": 0, "motivo": "sem conceito no Wikidata"}
    parametros = dict(_INFO, action="query", generator="search", gsrnamespace=6,
                      gsrlimit=FOTOS_POR_FONTE,
                      gsrsearch="haswbstatement:P180=%s filetype:bitmap" % wd["qid"])
    dados = buscar_json("commons.wikimedia.org", "/w/api.php", parametros)
    paginas = list((dados.get("query") or {}).get("pages", {}).values())
    return {"candidatas": _candidatas_commons(paginas), "vistas": len(paginas)}


def wikidata_p18(frase, conceito):
    """A imagem principal do conceito (P18), escolhida pela comunidade."""
    wd = conceito.get("_wd")
    if not wd:
        return {"candidatas": [], "vistas": 0, "motivo": "sem conceito no Wikidata"}
    dados = buscar_json("www.wikidata.org", "/w/api.php", {
        "action": "wbgetclaims", "entity": wd["qid"], "property": "P18", "format": "json"})
    nomes = []
    for c in (dados.get("claims") or {}).get("P18", []):
        valor = ((c.get("mainsnak") or {}).get("datavalue") or {}).get("value")
        if valor:
            nomes.append("File:" + valor)
    if not nomes:
        return {"candidatas": [], "vistas": 0, "motivo": "o conceito não tem imagem principal"}
    parametros = dict(_INFO, action="query", titles="|".join(nomes[:FOTOS_POR_FONTE]))
    dados = buscar_json("commons.wikimedia.org", "/w/api.php", parametros)
    paginas = list((dados.get("query") or {}).get("pages", {}).values())
    return {"candidatas": _candidatas_commons(paginas), "vistas": len(paginas)}


FONTES = {
    "openverse_hoje": {"fn": openverse_hoje, "nome": "Openverse como hoje (linha de base)",
                       "explica": "A consulta de cena e as variações que o motor faz dela, 8 fotos por consulta, até 24, sem filtro: o que o juiz de hoje recebe."},
    "openverse_filtrado": {"fn": openverse_filtrado, "nome": "Openverse + filtro grátis pelas etiquetas",
                           "explica": "Só fotografia, 20 vistas por consulta; passa quem tem a etiqueta do conceito (de máquina com confiança ≥ 0,9, ou posta por uma pessoa); no máximo 8 finalistas."},
    "commons_p180": {"fn": commons_p180, "nome": "Commons pelo conceito do Wikidata (P180)",
                     "explica": "Arquivos do Wikimedia Commons marcados como 'mostra este conceito'."},
    "wikidata_p18": {"fn": wikidata_p18, "nome": "Imagem principal do conceito no Wikidata (P18)",
                     "explica": "A foto que a comunidade escolheu para o conceito."},
}

# --------------------------------------------------------------------- Roda

def rodar_frase(nomes, frase, conceitos, saida):
    for nome in nomes:
        try:
            saida[(frase["id"], nome)] = FONTES[nome]["fn"](frase, conceitos[frase["id"]])
        except RuntimeError as e:
            saida[(frase["id"], nome)] = {"candidatas": [], "vistas": 0, "erro": str(e)}
        print(".", end="", flush=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--juizes-pagos", default="", help="nomes separados por vírgula; DESLIGADO por padrão (#1042)")
    ap.add_argument("--so", default="", help="ids separados por vírgula, para um teste rápido")
    ap.add_argument("--prazo-s", type=int, default=0, help="segundos; depois disso nenhum pedido novo sai e o que faltou fica com erro")
    args = ap.parse_args()
    if args.prazo_s:
        PRAZO[0] = time.time() + args.prazo_s
    ligados = juizes_ligados([n.strip() for n in args.juizes_pagos.split(",") if n.strip()])

    with open(os.path.join(PASTA, "frases.json"), encoding="utf-8") as f:
        frases = [x for x in json.load(f)["frases"] if not x.get("retirada")]
    with open(os.path.join(PASTA, "conceitos.json"), encoding="utf-8") as f:
        conceitos = json.load(f)["conceitos"]
    if args.so:
        frases = [x for x in frases if x["id"] in args.so.split(",")]

    for frase in frases:  # o Q-id primeiro: as duas fontes do Wikidata dependem dele
        conceitos[frase["id"]]["_wd"] = conceito_do_wikidata(conceitos[frase["id"]])

    saida = {}
    # Openverse: 8 Frases ao mesmo tempo (cada resposta leva ~10 s), pedidos espaçados para ficar
    # abaixo de 100 por minuto. Wikimedia: um pedido por vez, como eles pedem.
    fila = list(frases)
    trava_da_fila = threading.Lock()

    def operario():
        while True:
            with trava_da_fila:
                if not fila:
                    return
                frase = fila.pop(0)
            rodar_frase(("openverse_hoje", "openverse_filtrado"), frase, conceitos, saida)

    fios = [threading.Thread(target=operario) for _ in range(8)]
    fios.append(threading.Thread(target=lambda: [rodar_frase(("commons_p180", "wikidata_p18"), f, conceitos, saida) for f in frases]))
    for fio in fios:
        fio.start()
    for fio in fios:
        fio.join()
    print()

    cartoes = []
    gasto = 0.0
    for frase in frases:
        conceito = conceitos[frase["id"]]
        cartao = {k: frase[k] for k in ("id", "idioma", "classe", "termo", "frase")}
        cartao["consulta"] = conceito["consulta"]
        cartao["wikidata"] = conceito["_wd"]
        cartao["fontes"] = {}
        for nome in FONTES:
            r = saida[(frase["id"], nome)]
            r["escolhas"] = {}
            for juiz in ligados:
                veredito = JUIZES[juiz]["fn"](frase, r["candidatas"], JUIZES[juiz])
                gasto += veredito.get("custo_usd") or 0.0
                if JUIZES[juiz]["pago"] and gasto > float(os.environ["TETO_USD"]):
                    sys.exit("Teto de US$ %s atingido: parei." % os.environ["TETO_USD"])
                r["escolhas"][juiz] = veredito
            cartao["fontes"][nome] = r
        cartoes.append(cartao)

    resumo = {}
    for nome in FONTES:
        linhas = [c["fontes"][nome] for c in cartoes]
        por_classe = {}
        for c in cartoes:
            classe = por_classe.setdefault(c["classe"], {"cartoes": 0, "sem_foto": 0})
            classe["cartoes"] += 1
            classe["sem_foto"] += 0 if c["fontes"][nome]["candidatas"] else 1
        resumo[nome] = {
            "cartoes": len(linhas),
            "sem_foto": sum(1 for r in linhas if not r["candidatas"]),
            "erros": sum(1 for r in linhas if r.get("erro")),
            "fotos_ao_juiz": sum(len(r["candidatas"]) for r in linhas),
            "custo_da_busca_usd": 0.0,
            "por_classe": por_classe,
        }

    resultado = {
        "_": "@generated por prototipos/benchmark-da-foto/rodar.py. DO NOT EDIT: rode o roteiro de novo.",
        "sobre": "Supõe as recomendações ★ de #1041 (a régua) e o conjunto de teste da #1036, ainda sem resposta do dono. Só as partes grátis do benchmark da foto (#1043).",
        "gerado_em": time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()),
        "miniatura_px": {"openverse": MINIATURA, "commons": MINIATURA_COMMONS},
        "fontes": {n: {"nome": f["nome"], "explica": f["explica"]} for n, f in FONTES.items()},
        "juizes": {n: {"pago": j["pago"], "ligado": n in ligados} for n, j in JUIZES.items()},
        "gasto_usd": gasto,
        "pedidos_novos": pedidos,
        "resumo": resumo,
        "cartoes": cartoes,
    }
    with open(os.path.join(PASTA, "resultados.json"), "w", encoding="utf-8") as f:
        json.dump(resultado, f, ensure_ascii=False, indent=1)
    for nome, r in resumo.items():
        print("%-20s sem foto em %2d de %d Cartões; %3d fotos iriam ao juiz; erros: %d"
              % (nome, r["sem_foto"], r["cartoes"], r["fotos_ao_juiz"], r["erros"]))
    print("Gasto: US$ %.2f. Pedidos novos: %s" % (gasto, pedidos))


if __name__ == "__main__":
    main()
