#!/usr/bin/env python3
"""Rodada paga dos juízes de foto (#1043): cada modelo, cada formato de resposta, cada busca, cada repetição, nos mesmos 60 Cartões.

    python3 pago.py --ensaio                         # grátis: modelo ':free', 2 Cartões
    python3 pago.py --juizes gpt-6-luna --formatos texto,schema_min --so en-01,ru-01 --gastar   # centavos
    python3 pago.py --juizes TODOS --fonte openverse_hoje --fotos 24 --reps 0 --gastar         # a rodada

Repetição 0 = as fotos na ordem em que a busca devolveu (como o produto). Repetições 1, 2... = as mesmas fotos em outra ordem
(sorteada com semente fixa por Cartão e repetição): mede o quanto a escolha muda só porque a ordem mudou.
"""
import argparse
from itertools import zip_longest
import json
import os
import sys
import threading
from concurrent.futures import ThreadPoolExecutor

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PASTA)
import nucleo  # noqa: E402

EXECUCOES = os.path.join(PASTA, "execucoes.jsonl")
SEM_JUIZ = "sem-juiz"  # fica com a primeira foto da busca, sem chamar modelo nenhum: a solução de custo zero
CONFIG = nucleo.ler_json("candidatos.json")
_SISTEMA_DE_HOJE = nucleo.image_judge._SYSTEM
_ATE_O_FORMATO = _SISTEMA_DE_HOJE[:_SISTEMA_DE_HOJE.index("Return strict JSON")]
GRAUS = ["otima", "boa", "fraca", "inutil"]
# O teto de tokens de saída, como o produto poria: a resposta em texto livre cabe em 2.500 e a estruturada em 400.
# Modelo que não deixa desligar o raciocínio ganha a folga de 'max_tokens_a_mais' (candidatos.json), porque raciocínio conta aqui.
MAX_TOKENS = {"texto": 2500, "schema_min": 400, "schema_graus": 400}
GRAUS_SERVEM = ("otima", "boa")
_FIM_SCHEMA_MIN = """Answer with strict JSON: {"escolha": "<index of the best candidate>"}.
Write "nenhuma" instead of an index only when, by the rules above, every candidate would score below 55
(unrelated, confusing, misleading, unusable, or too poor technically). Otherwise always give the index of the best one.
"""
_FIM_SCHEMA_GRAUS = """Grade every candidate, in order, with one of these words:
"otima" (clear strong memory link, would score 80+), "boa" (usable, would score 55 to 79),
"fraca" (weak or misleading, 30 to 54), "inutil" (unrelated, unusable or too poor, below 30).
Then give the index of the best candidate in "escolha", or "nenhuma" when no candidate is "otima" or "boa".
Answer with strict JSON: {"graus": [one word per candidate, in order], "escolha": "<index or nenhuma>"}.
"""


def schema(formato, quantas):
    opcoes = [str(i) for i in range(quantas)] + ["nenhuma"]
    escolha = {"type": "string", "enum": opcoes}
    if formato == "schema_min":
        corpo = {"type": "object", "properties": {"escolha": escolha}, "required": ["escolha"], "additionalProperties": False}
    else:
        graus = {"type": "array", "items": {"type": "string", "enum": GRAUS}}
        corpo = {"type": "object", "properties": {"graus": graus, "escolha": escolha}, "required": ["graus", "escolha"], "additionalProperties": False}
    return {"type": "json_schema", "json_schema": {"name": "juiz_de_foto", "strict": True, "schema": corpo}}


def sistema(formato):
    if formato == "texto":
        return _SISTEMA_DE_HOJE
    return _ATE_O_FORMATO + (_FIM_SCHEMA_MIN if formato == "schema_min" else _FIM_SCHEMA_GRAUS)


def ordem_das_fotos(cartao, fonte, quantas, rep):
    fotos = nucleo.candidatas(cartao, fonte, quantas)
    posicoes = list(range(len(fotos)))
    return posicoes if rep == 0 else nucleo.embaralhar(posicoes, "%s|%s|%d|%d" % (cartao["id"], fonte, quantas, rep))


def corpo_do_pedido(juiz, formato, cartao, fotos, mostradas):
    ficha = nucleo.image_judge.CardForTheJudge(cartao["termo"], cartao["frase"], cartao.get("contexto") or "", "")
    conteudo = [ficha.part("real_only")]
    for posicao, indice in enumerate(mostradas):
        conteudo += nucleo.parte_da_foto(posicao, fotos[indice], juiz["foto"], juiz.get("detalhe"))
    corpo = dict(juiz["extra"], model=juiz["modelo"], provider={"data_collection": "deny", "require_parameters": formato != "texto"},
                 messages=[{"role": "system", "content": sistema(formato)}, {"role": "user", "content": conteudo}])
    corpo["response_format"] = {"type": "json_object"} if formato == "texto" else schema(formato, len(mostradas))
    corpo["max_tokens"] = MAX_TOKENS[formato] + juiz.get("max_tokens_a_mais", 0)
    return corpo


def entender(formato, texto, quantas):
    """A resposta do juiz em (indice_mostrado | None, serve, nota). Levanta ValueError se não deu para entender."""
    dado = json.loads(texto)
    if formato == "texto":
        indice = int(dado["best_index"])
        nota = int(dado["best_score"])
        if not 0 <= indice < quantas:
            raise ValueError("índice fora da lista")
        return indice, nota >= nucleo.NOTA_MINIMA, nota
    escolha = str(dado["escolha"])
    if escolha == "nenhuma":
        return None, False, None
    indice = int(escolha)
    if not 0 <= indice < quantas:
        raise ValueError("índice fora da lista")
    if formato == "schema_min":
        return indice, True, None
    graus = dado.get("graus") or []
    serve = graus[indice] in GRAUS_SERVEM if indice < len(graus) else True
    return indice, serve, None


class Rodada:
    def __init__(self, livro, chave):
        self.livro, self.chave = livro, chave
        self.trava = threading.Lock()
        self.feitos = _feitos()

    def gravar(self, registro):
        with self.trava:
            with open(EXECUCOES, "a", encoding="utf-8") as f:
                f.write(json.dumps(registro, ensure_ascii=False, separators=(",", ":")) + "\n")
            self.feitos.add(registro["k"])


def _feitos():
    if not os.path.exists(EXECUCOES):
        return set()
    with open(EXECUCOES, encoding="utf-8") as f:
        return {json.loads(l)["k"] for l in f if l.strip()}


def chave_da_execucao(juiz, formato, fonte, quantas, rep, cartao):
    return "%s|%s|%s|%d|%d|%s" % (juiz, formato, fonte, quantas, rep, cartao["id"])


def recusa_do_provedor(erro):
    """Erro que se repete igual a cada tentativa: o provedor recusou o conteúdo (não é limite por minuto nem queda)."""
    return erro.startswith("HTTP 400") and "image" in erro or "content policy" in erro


def julgar(rodada, nome, formato, fonte, quantas, rep, cartao):
    juiz, k = CONFIG["modelos"].get(nome, {}), chave_da_execucao(nome, formato, fonte, quantas, rep, cartao)
    if k in rodada.feitos:
        return
    fotos = nucleo.candidatas(cartao, fonte, quantas)
    base = {"k": k, "juiz": nome, "formato": formato, "fonte": fonte, "n": quantas, "rep": rep, "cartao": cartao["id"]}
    if not fotos:
        return rodada.gravar(dict(base, sem_candidata=True, escolha=None, serve=False, nota=None, usd=0.0, valido=True))
    mostradas = ordem_das_fotos(cartao, fonte, quantas, rep)
    if nome == SEM_JUIZ:
        return rodada.gravar(dict(base, usd=0.0, tokens={"entrada": 0, "saida": 0, "raciocinio": 0, "cache": 0}, seg=0.0, nova=False,
                                  mostradas=mostradas, valido=True, escolha=mostradas[0], serve=True, nota=None))
    corpo = corpo_do_pedido(juiz, formato, cartao, fotos, mostradas)
    resposta = nucleo.pedir(rodada.livro, rodada.chave, "juiz " + k, nucleo.descritor(k, corpo), corpo)
    if resposta["erro"] and recusa_do_provedor(resposta["erro"]):
        # o mesmo pedido sempre falha (o provedor recusa a foto): no produto o Cartão ficaria sem juiz; conta como inválida
        return rodada.gravar(dict(base, usd=0.0, tokens={"entrada": 0, "saida": 0, "raciocinio": 0, "cache": 0}, seg=resposta["seg"],
                                  nova=True, mostradas=mostradas, valido=False, escolha=None, serve=False, nota=None,
                                  erro="recusado pelo provedor: " + resposta["erro"][:300]))
    if resposta["erro"]:
        print("  sem resposta (fica para a próxima rodada): %s: %s" % (k, resposta["erro"][:160]), file=sys.stderr)
        return
    registro = dict(base, usd=resposta["usd"], tokens=resposta["tokens"], seg=resposta["seg"], nova=resposta["nova"], mostradas=mostradas)
    try:
        indice, serve, nota = entender(formato, resposta["texto"], len(mostradas))
        registro.update(valido=True, escolha=None if indice is None else mostradas[indice], serve=serve, nota=nota)
    except (ValueError, KeyError, TypeError, json.JSONDecodeError) as erro:
        registro.update(valido=False, escolha=None, serve=False, nota=None, erro=str(erro)[:200], bruto=resposta["texto"][:200])
    rodada.gravar(registro)


def tarefas(args, todos):
    """Intercaladas por juiz: um modelo com limite por minuto não segura a fila dos outros."""
    nomes = [n for n, j in CONFIG["modelos"].items() if not j.get("so_ensaio")] if args.juizes == "TODOS" else args.juizes.split(",")
    por_juiz = []
    for nome in nomes:
        por_juiz.append([(nome, formato, fonte, quantas, rep, cartao)
                         for formato in args.formatos.split(",")
                         for fonte in args.fonte.split(",")
                         for quantas in [int(x) for x in args.fotos.split(",")]
                         for rep in [int(x) for x in args.reps.split(",")]
                         for cartao in todos])
    for grupo in zip_longest(*por_juiz):
        yield from (t for t in grupo if t)


def _argumentos():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--juizes", default="TODOS", help="nomes de candidatos.json separados por vírgula, ou TODOS")
    ap.add_argument("--formatos", default="texto,schema_min,schema_graus")
    ap.add_argument("--fonte", default="openverse_hoje", help="uma ou mais, separadas por vírgula")
    ap.add_argument("--fotos", default="24")
    ap.add_argument("--reps", default="0")
    ap.add_argument("--so", default="", help="ids de Cartões separados por vírgula")
    ap.add_argument("--teto", type=float, default=nucleo.TETO_PADRAO_USD, help="US$ de TODA a tarefa (soma do gastos.jsonl)")
    ap.add_argument("--gastar", action="store_true", help="sem isto só mostra quantos pedidos faria")
    ap.add_argument("--ensaio", action="store_true", help="grátis: só o modelo ':free', 2 Cartões")
    ap.add_argument("--paralelo", type=int, default=8)
    return ap.parse_args()


def main():
    args = _argumentos()
    if args.ensaio:
        args.juizes, args.so, args.gastar = "gemma-4-26b-gratis,gemma-4-31b-gratis,muse-ember-gratis", "en-01,ru-01", True
        args.formatos, args.paralelo = "texto,schema_min,schema_graus", 1
    todos = [c for c in nucleo.cartoes() if not args.so or c["id"] in args.so.split(",")]
    lista = list(tarefas(args, todos))
    feitos = _feitos()
    novas = [t for t in lista if chave_da_execucao(*t[:5], t[5]) not in feitos]
    print("%d julgamentos pedidos, %d já feitos, %d a fazer" % (len(lista), len(lista) - len(novas), len(novas)))
    if not args.gastar:
        return
    livro = nucleo.Livro(args.teto)
    print("gasto da tarefa até aqui: US$ %.4f (teto US$ %.2f)" % (livro.total, livro.teto))
    rodada = Rodada(livro, nucleo.chave_do_openrouter())
    parou = []

    def um(t):
        try:
            julgar(rodada, *t)
        except nucleo.TetoAtingido as erro:
            parou.append(str(erro))
        except Exception as erro:  # noqa: BLE001 - um pedido que quebra não derruba a rodada; fica para a próxima
            print("  falhou %s: %s" % (t[0], repr(erro)[:160]), file=sys.stderr)

    with ThreadPoolExecutor(args.paralelo) as pool:
        list(pool.map(um, novas))
    print("gasto da tarefa agora: US$ %.4f" % livro.total)
    if parou:
        print(parou[0])
        sys.exit(2)


if __name__ == "__main__":
    main()
