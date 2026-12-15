import hashlib
import itertools
import json
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent.parent
sys.path.insert(0, str(RAIZ / "engine"))
import generate_cards as motor  # noqa: E402
import parser as leitor  # noqa: E402

NIVEL = "iniciante"
RODADA_ANTERIOR = "cartoes-da-rodada-anterior.json"
BASE = ("gpt-4o", "hoje")
IDIOMAS = ("en", "ru")
PARES_POR_IDIOMA = 10
CONTROLES_POR_IDIOMA = 5
TIRADA_DO_CONTROLE = 2
CONTROLE = "controle"
FASE_1 = {"concreto": 4, "abstrato": 3, "expressao": 3}
INSTRUCOES = {
    "en": {"hoje": RAIZ / "engine" / "prompts" / "en_iniciante.txt", "enxuta": AQUI / "instrucoes" / "en_iniciante_enxuta.txt"},
    "ru": {"hoje": RAIZ / "engine" / "prompts" / "ru_iniciante.txt", "enxuta": AQUI / "instrucoes" / "ru_iniciante_enxuta.txt"},
}


def ler(nome):
    return json.loads((AQUI / nome).read_text(encoding="utf-8"))


def contador():
    try:
        import tiktoken
    except ImportError:
        return (lambda texto: round(len(texto) / 4)), "caracteres / 4 (ESTIMADO: instale tiktoken)"
    codificador = tiktoken.get_encoding("o200k_base")
    return (lambda texto: len(codificador.encode(texto))), "tiktoken o200k_base"


def termo_minerado(frase):
    termo = frase["termo"]
    if termo.startswith("to ") and termo.casefold() not in frase["frase"].casefold():
        return termo[3:]
    return termo


def contexto_da_linha(frase):
    return f" [Contexto: {frase['contexto']}]" if frase.get("contexto") else ""


def trabalho_do_ingles(frase):
    linha = f"{termo_minerado(frase)} : {frase['frase']}{contexto_da_linha(frase)}"
    return leitor.get_card_jobs(leitor.parse_mining_line(linha))[0]


def trabalho_do_russo(frase):
    return leitor.get_card_jobs(leitor.parse_mining_line_ru(frase["frase"] + contexto_da_linha(frase)))[0]


def problema_do_ingles(cartao, job):
    return None if motor._card_fits_the_keyword(cartao, job) else "keyword_mismatch"


def problema_do_russo(cartao, job):
    return "invalid_card" if motor._ru_card_problem(cartao) else None


MOTOR = {
    "en": {"trabalho": trabalho_do_ingles, "mensagem": motor._build_message, "problema": problema_do_ingles, "repete": True, "manda_o_termo": True},
    "ru": {"trabalho": trabalho_do_russo, "mensagem": motor._build_message_ru, "problema": problema_do_russo, "repete": False, "manda_o_termo": False},
}


def problema_do_cartao(frase, texto):
    if not (texto or "").strip():
        return "empty_response"
    return MOTOR[frase["idioma"]]["problema"](motor._prepare_card(texto), frase["job"])


def mensagem_da_repeticao(frase, texto):
    return motor._retry_message(frase["mensagem"], motor._prepare_card(texto), frase["job"])


def frase_pronta(frase):
    regras = MOTOR[frase["idioma"]]
    job = regras["trabalho"](frase)
    return {**frase, "job": job, "termo_enviado": job.keyword if regras["manda_o_termo"] else None, "mensagem": regras["mensagem"](job)}


def juiz_escolhido(tabela, qual):
    juizes = [tabela["juiz_forte"], *tabela.get("juizes_alternativos", [])]
    achados = [juiz for juiz in juizes if qual in (None, juiz["id"])]
    if not achados:
        raise SystemExit(f"juiz desconhecido: {qual}; há {', '.join(juiz['id'] for juiz in juizes)}")
    return achados[0]


def cartao_guardado(cartao):
    return {**cartao, "idioma": cartao["frase"].split("-")[0], "da_rodada_anterior": True}


def cartoes_guardados():
    anterior = ler(RODADA_ANTERIOR)
    cartoes = {(cartao["config"], cartao["frase"], cartao["tirada"]): cartao_guardado(cartao) for cartao in anterior["cartoes"]}
    return {"cartoes": cartoes, "medido": anterior["medido"]}


def montar(juiz=None):
    tabela = ler("modelos.json")
    return {
        "tabela": tabela,
        "modelos": tabela["modelos"],
        "juiz": juiz_escolhido(tabela, juiz),
        "cambio": tabela["cambio_brl_por_usd"],
        "frases": [frase_pronta(frase) for frase in ler("frases.json")["frases"]],
        "instrucoes": {idioma: {nome: caminho.read_text(encoding="utf-8").strip() for nome, caminho in pares.items()} for idioma, pares in INSTRUCOES.items()},
        "rubrica": (AQUI / "instrucoes" / "juiz_forte.txt").read_text(encoding="utf-8").strip(),
        "repetir": {},
        "dois_lados": False,
        "controle": True,
        "escopo": {"frases": None, "todas": set()},
        "finalistas": [],
        "guardados": cartoes_guardados(),
    }


def configuracoes(bancada):
    todas = [(modelo, nome) for modelo in bancada["modelos"] for nome in ("hoje", "enxuta")]
    if not bancada["finalistas"]:
        return todas
    ficam = {*bancada["finalistas"], chave_da_base(bancada)}
    return [(modelo, nome) for modelo, nome in todas if chave_da_configuracao(modelo, nome) in ficam]


def chave_da_configuracao(modelo, instrucao):
    return f"{modelo['id']}|{instrucao}"


def modelo_base(bancada):
    return next(modelo for modelo in bancada["modelos"] if modelo.get("base"))


def chave_da_base(bancada):
    return chave_da_configuracao(modelo_base(bancada), BASE[1])


def tiradas_da_base(bancada, idioma):
    repetidas = [tiradas for (_, do_idioma), tiradas in bancada["repetir"].items() if do_idioma == idioma]
    return max([TIRADA_DO_CONTROLE if bancada["controle"] else 1, *repetidas])


def sorte(*partes):
    marca = hashlib.sha256(json.dumps(partes, ensure_ascii=False).encode("utf-8")).hexdigest()
    return int(marca[:12], 16) / 16 ** 12


def sorteadas(frases, quantas, semente):
    por_classe = {}
    for frase in sorted(frases, key=lambda frase: sorte(semente, frase["id"])):
        por_classe.setdefault(frase["classe"], []).append(frase)
    filas = [por_classe[classe] for classe in sorted(por_classe)]
    intercaladas = [frase for rodada in itertools.zip_longest(*filas) for frase in rodada if frase is not None]
    return intercaladas[:quantas]


def frases_de(bancada, idioma):
    return [frase for frase in bancada["frases"] if frase["idioma"] == idioma]


def frases_da_fase_1(bancada):
    escolhidas = []
    for idioma in IDIOMAS:
        for classe, quantas in FASE_1.items():
            escolhidas += [frase["id"] for frase in frases_de(bancada, idioma) if frase["classe"] == classe][:quantas]
    return set(escolhidas)


def da_classe(frases, classe):
    return [frase for frase in frases if frase["classe"] == classe]


def uma_classe_por_vez(frases):
    filas = [da_classe(frases, classe) for classe in FASE_1]
    return [frase for rodada in itertools.zip_longest(*filas) for frase in rodada if frase is not None]


def ordem_da_amostra(bancada):
    ordem = {}
    for idioma in IDIOMAS:
        ordem.update({frase["id"]: posicao for posicao, frase in enumerate(uma_classe_por_vez(frases_de(bancada, idioma)))})
    return ordem


def frases_da_amostra(bancada, quantas):
    return {frase for frase, posicao in ordem_da_amostra(bancada).items() if posicao < quantas}


def no_escopo(bancada, config, frase):
    escopo = bancada["escopo"]
    return escopo["frases"] is None or frase["id"] in escopo["frases"] or (config, frase["idioma"]) in escopo["todas"]


def controle_no_escopo(bancada, frase):
    escopo = bancada["escopo"]
    return escopo["frases"] is None or frase["id"] in escopo["frases"] or any(idioma == frase["idioma"] for _, idioma in escopo["todas"])


def frases_do_controle(bancada):
    return frases_da_amostra(bancada, CONTROLES_POR_IDIOMA)
