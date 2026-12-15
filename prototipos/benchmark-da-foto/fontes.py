import os
import re
import sys

from rede import PASTA, buscar_json

sys.path.insert(0, os.path.join(PASTA, "..", "..", "engine"))
from image_queries import _english_query_variants_from_text as variacoes_do_motor  # noqa: E402

MINIATURA = 600
MINIATURA_COMMONS = 500
FOTOS_POR_FONTE = 8
FOTOS_HOJE = 24
CONSULTAS_HOJE = 3
CONSULTAS_FILTRADO = 2
VISTAS_NO_FILTRO = 20
FINALISTAS = 4
CONFIANCA_MINIMA = 0.9
COMMONS = ("commons.wikimedia.org", "/w/api.php")
WIKIDATA = ("www.wikidata.org", "/w/api.php")
_INFO = {"prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": MINIATURA_COMMONS,
         "iiextmetadatafilter": "LicenseShortName|Artist", "format": "json"}


def _openverse(consulta, limite, so_fotografia):
    parametros = {"q": consulta, "page_size": limite, "license_type": "all", "mature": "false"}
    if so_fotografia:
        parametros["category"] = "photograph"
    return buscar_json("api.openverse.org", "/v1/images/", parametros).get("results", [])


def _texto(r, chave):
    return r.get(chave) or ""


def _candidata_openverse(r, bateu=None):
    return {
        "miniatura": r.get("thumbnail"),
        "original": r.get("url"),
        "pagina": r.get("foreign_landing_url"),
        "titulo": _texto(r, "title"),
        "licenca": ("%s %s" % (_texto(r, "license"), _texto(r, "license_version"))).strip(),
        "atribuicao": _texto(r, "attribution"),
        "largura": r.get("width"),
        "altura": r.get("height"),
        "bateu": bateu,
    }


def _novas(achadas, ids):
    novas = [r for r in achadas if r["id"] not in ids]
    ids.update(r["id"] for r in novas)
    return novas


def openverse_hoje(frase, conceito):
    achadas, ids, consultas = [], set(), []
    for consulta in variacoes_do_motor(conceito["consulta"])[:CONSULTAS_HOJE]:
        if len(achadas) >= FOTOS_HOJE:
            break
        consultas.append(consulta)
        achadas += _novas(_openverse(consulta, FOTOS_POR_FONTE, False), ids)
    achadas = achadas[:FOTOS_HOJE]
    return {"candidatas": [_candidata_openverse(r) for r in achadas], "vistas": len(achadas), "consultas": consultas}


def _nome(etiqueta):
    return _texto(etiqueta, "name").lower()


def _nota_serve(etiqueta):
    nota = etiqueta.get("accuracy")
    return nota is None or nota >= CONFIANCA_MINIMA


def _nome_bate(nome, aceita):
    if " " in aceita:
        return aceita in nome
    return aceita in nome.split()


def _etiqueta_serve(etiqueta, aceitas):
    if not _nota_serve(etiqueta):
        return False
    return any(_nome_bate(_nome(etiqueta), aceita) for aceita in aceitas)


def _de_quem_e(etiqueta):
    nota = etiqueta.get("accuracy")
    if nota is None:
        return "%s (pessoa)" % _nome(etiqueta)
    return "%s (máquina %.2f)" % (_nome(etiqueta), nota)


def _etiqueta_que_bate(r, aceitas):
    servem = [e for e in r.get("tags") or [] if _etiqueta_serve(e, aceitas)]
    if not servem:
        return None
    return _de_quem_e(servem[0])


def _finalistas(achadas, aceitas):
    pares = [(r, _etiqueta_que_bate(r, aceitas)) for r in achadas]
    return [_candidata_openverse(r, bateu) for r, bateu in pares if bateu]


def openverse_filtrado(frase, conceito):
    aceitas = [e.lower() for e in conceito["etiquetas"]]
    passaram, ids, consultas, vistas = [], set(), [], 0
    for consulta in variacoes_do_motor(conceito["consulta"])[:CONSULTAS_FILTRADO]:
        if len(passaram) >= FINALISTAS:
            break
        consultas.append(consulta)
        novas = _novas(_openverse(consulta, VISTAS_NO_FILTRO, True), ids)
        vistas += len(novas)
        passaram += _finalistas(novas, aceitas)
    return {"candidatas": passaram[:FOTOS_POR_FONTE], "vistas": vistas, "consultas": consultas}


def _bate_com_a_dica(r, dicas):
    descricao = _texto(r, "description").lower()
    return any(dica in descricao for dica in dicas)


def conceito_do_wikidata(conceito):
    if not conceito.get("wikidata"):
        return None
    dados = buscar_json(*WIKIDATA, {"action": "wbsearchentities", "search": conceito["wikidata"],
                                    "language": "en", "format": "json", "limit": 7})
    achados = [r for r in dados.get("search", []) if _bate_com_a_dica(r, conceito["dica"])]
    if not achados:
        return None
    return {"qid": achados[0]["id"], "rotulo": achados[0].get("label"), "descricao": achados[0].get("description")}


def _sem_html(texto):
    return re.sub(r"<[^>]*>", "", texto).strip()


def _info(p):
    return (p.get("imageinfo") or [{}])[0]


def _valor(meta, chave):
    return (meta.get(chave) or {}).get("value", "")


def _candidata_commons(p):
    info = _info(p)
    meta = info.get("extmetadata") or {}
    licenca = _valor(meta, "LicenseShortName")
    autor = _sem_html(_valor(meta, "Artist")) or "autor não informado"
    titulo = p.get("title", "").replace("File:", "")
    return {
        "miniatura": info["thumburl"].split("?")[0],
        "original": info.get("url"),
        "pagina": info.get("descriptionurl"),
        "titulo": titulo,
        "licenca": licenca,
        "atribuicao": "%s, por %s, %s, via Wikimedia Commons" % (titulo, autor, licenca),
        "largura": info.get("width"),
        "altura": info.get("height"),
        "bateu": None,
    }


def _candidatas_commons(paginas):
    em_ordem = sorted(paginas, key=lambda p: p.get("index", 0))
    return [_candidata_commons(p) for p in em_ordem if _info(p).get("thumburl")]


def _fotos_do_commons(parametros):
    dados = buscar_json(*COMMONS, dict(_INFO, action="query", **parametros))
    paginas = list((dados.get("query") or {}).get("pages", {}).values())
    return {"candidatas": _candidatas_commons(paginas), "vistas": len(paginas)}


def _vazio(motivo):
    return {"candidatas": [], "vistas": 0, "motivo": motivo}


def commons_p180(frase, conceito):
    wd = conceito.get("_wd")
    if not wd:
        return _vazio("sem conceito no Wikidata")
    return _fotos_do_commons({"generator": "search", "gsrnamespace": 6, "gsrlimit": FOTOS_POR_FONTE,
                              "gsrsearch": "haswbstatement:P180=%s filetype:bitmap" % wd["qid"]})


def _arquivo_da_afirmacao(afirmacao):
    return ((afirmacao.get("mainsnak") or {}).get("datavalue") or {}).get("value")


def _arquivos_p18(qid):
    dados = buscar_json(*WIKIDATA, {"action": "wbgetclaims", "entity": qid, "property": "P18", "format": "json"})
    valores = [_arquivo_da_afirmacao(a) for a in (dados.get("claims") or {}).get("P18", [])]
    return ["File:" + valor for valor in valores if valor]


def wikidata_p18(frase, conceito):
    wd = conceito.get("_wd")
    if not wd:
        return _vazio("sem conceito no Wikidata")
    nomes = _arquivos_p18(wd["qid"])
    if not nomes:
        return _vazio("o conceito não tem imagem principal")
    return _fotos_do_commons({"titles": "|".join(nomes[:FOTOS_POR_FONTE])})


FONTES = {
    "openverse_hoje": {"fn": openverse_hoje, "nome": "Openverse como hoje (linha de base)",
                       "explica": "A consulta de cena e as variações que o motor faz dela (3 das até 8), 8 fotos por consulta, até 24, sem filtro: o que o juiz de hoje recebe."},
    "openverse_filtrado": {"fn": openverse_filtrado, "nome": "Openverse + filtro grátis pelas etiquetas",
                           "explica": "Só fotografia, 20 vistas por consulta; passa quem tem a etiqueta do conceito (de máquina com confiança ≥ 0,9, ou posta por uma pessoa); no máximo 8 finalistas."},
    "commons_p180": {"fn": commons_p180, "nome": "Commons pelo conceito do Wikidata (P180)",
                     "explica": "Arquivos do Wikimedia Commons marcados como 'mostra este conceito'."},
    "wikidata_p18": {"fn": wikidata_p18, "nome": "Imagem principal do conceito no Wikidata (P18)",
                     "explica": "A foto que a comunidade escolheu para o conceito."},
}
