"""Núcleo da rodada paga do benchmark da foto (#1043): fotos, pedido ao OpenRouter, cache, livro de gastos com teto.

Só a biblioteca padrão. A chave é lida do arquivo das chaves e nunca é impressa nem gravada.
"""
import base64
import hashlib
import http.client
import json
import os
import random
import sys
import threading
import time
import urllib.error
import urllib.request

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PASTA)
sys.path.insert(0, os.path.join(PASTA, "..", "..", "engine"))
import image_judge  # noqa: E402
import juizes as antigo  # noqa: E402

URL = "https://openrouter.ai/api/v1/chat/completions"
ARQUIVO_DAS_CHAVES = os.path.expanduser("~/.config/benchmarks-pm.env")
CACHE = os.path.join(PASTA, "cache", "pago")
LIVRO = os.path.join(PASTA, "gastos.jsonl")
TETO_PADRAO_USD = 4.0
TENTATIVAS = 4
NOTA_MINIMA = antigo.NOTA_MINIMA
USD_DA_IMAGEM_GERADA = antigo.USD_DA_IMAGEM_GERADA
FALHAS = (urllib.error.URLError, http.client.HTTPException, TimeoutError, ValueError, OSError, KeyError, IndexError,
          json.JSONDecodeError)


class TetoAtingido(Exception):
    pass


def ler_json(*partes):
    with open(os.path.join(PASTA, *partes), encoding="utf-8") as f:
        return json.load(f)


def chave_do_openrouter():
    with open(ARQUIVO_DAS_CHAVES, encoding="utf-8") as f:
        for linha in f:
            nome, _, valor = linha.strip().partition("=")
            if nome == "OPENROUTER_API_KEY":
                return valor.strip().strip("\"'")
    sys.exit("Falta OPENROUTER_API_KEY em %s" % ARQUIVO_DAS_CHAVES)


# ---------------------------------------------------------------- as medições (.jsonl)

GERADO = "@generated por prototipos/benchmark-da-foto/%s. DO NOT EDIT: cada linha é uma medição; rode o roteiro de novo."


def ler_jsonl(caminho):
    """Os registros de um .jsonl de medições, sem a primeira linha (a marca de gerado, {"_": ...})."""
    if not os.path.exists(caminho):
        return []
    with open(caminho, encoding="utf-8") as f:
        return [r for r in (json.loads(l) for l in f if l.strip()) if "_" not in r]


def anexar_jsonl(caminho, registro, roteiro):
    """Acrescenta um registro; num arquivo novo, a primeira linha é a marca de gerado."""
    novo = not os.path.exists(caminho) or os.path.getsize(caminho) == 0
    with open(caminho, "a", encoding="utf-8") as f:
        if novo:
            f.write(json.dumps({"_": GERADO % roteiro}, ensure_ascii=False) + "\n")
        f.write(json.dumps(registro, ensure_ascii=False, separators=(",", ":")) + "\n")


# ---------------------------------------------------------------- o livro de gastos

class Livro:
    """Soma o que esta tarefa já gastou (gastos.jsonl) e recusa novos pedidos ao chegar no teto."""

    def __init__(self, teto):
        self.teto = teto
        self.trava = threading.Lock()
        self.total = 0.0
        self.total = sum(r["usd"] for r in ler_jsonl(LIVRO))

    def antes(self):
        with self.trava:
            if self.total >= self.teto:
                raise TetoAtingido("Teto de US$ %.2f atingido (gasto US$ %.4f): parei." % (self.teto, self.total))

    def depois(self, usd, etiqueta, modelo, tokens):
        with self.trava:
            self.total += usd
            anexar_jsonl(LIVRO, {"em": int(time.time()), "etiqueta": etiqueta, "modelo": modelo, "usd": usd, "tokens": tokens}, "nucleo.py")


# ---------------------------------------------------------------- as fotos

def cartoes(com_reserva=False):
    """Os 50 Cartões medidos do conjunto congelado v2 (os 10 de reserva, medir: false, só com com_reserva=True), só com
    as candidatas que baixaram (as que nem a miniatura nem a original servem saem para todos).

    O Termo e a Frase vêm de frases.json (v2, de research/custo-medido); as buscas de resultados.json não dependem do
    Termo (a consulta é a de conceitos.json), então só o que o juiz lê muda."""
    dados = ler_json("resultados.json")
    conjunto = {f["id"]: f for f in ler_json("frases.json")["frases"]}
    lista = []
    for cartao in dados["cartoes"]:
        if not (com_reserva or conjunto[cartao["id"]].get("medir", True)):
            continue
        for campo in ("idioma", "classe", "termo", "frase"):
            cartao[campo] = conjunto[cartao["id"]][campo]
        for bloco in cartao["fontes"].values():
            bloco["candidatas"] = [c for c in bloco["candidatas"] if antigo.foto_guardada(c, "miniatura")]
        lista.append(cartao)
    return lista


def candidatas(cartao, fonte, quantas):
    return cartao["fontes"][fonte]["candidatas"][:quantas]


def embaralhar(itens, semente):
    lista = list(itens)
    random.Random(semente).shuffle(lista)
    return lista


def _url_de_dados(caminho):
    return image_judge._image_data_url(__import__("pathlib").Path(caminho))


def parte_da_foto(posicao, foto, qual, detalhe):
    caminho = antigo.foto_guardada(foto, qual)
    meta = {"source": foto.get("fonte", ""), "title": foto["titulo"], "kind": "real"}
    partes = image_judge._candidate_parts(posicao, meta, _url_de_dados(caminho))
    if detalhe:
        partes[1]["image_url"]["detail"] = detalhe
    return partes


# ---------------------------------------------------------------- o pedido pago

def _so_o_json(texto):
    inicio, fim = texto.find("{"), texto.rfind("}")
    return texto[inicio:fim + 1] if inicio >= 0 else texto


def _enviar(corpo, chave):
    corpo = dict(corpo, usage={"include": True})
    pedido = urllib.request.Request(URL, data=json.dumps(corpo).encode("utf-8"), headers={
        "Content-Type": "application/json", "Authorization": "Bearer " + chave, "X-Title": "PerpetualMiner benchmark #1043"})
    inicio = time.time()
    try:
        with urllib.request.urlopen(pedido, timeout=240) as resposta:
            dados = json.loads(resposta.read().decode("utf-8"))
    except urllib.error.HTTPError as erro:
        corpo_do_erro = erro.read()[:400].decode("utf-8", "replace")
        if erro.code in (401, 402, 403):
            sys.exit("O OpenRouter recusou (HTTP %d): chave, crédito ou limite. Parei. %s" % (erro.code, corpo_do_erro))
        raise ValueError("HTTP %d %s" % (erro.code, corpo_do_erro))
    dados["_segundos"] = round(time.time() - inicio, 2)
    return dados


def descritor(nome, corpo):
    """A chave do cache: o nome da execução e o pedido inteiro, para que mudar a pergunta nunca reuse a resposta velha."""
    return nome + "|" + hashlib.sha1(json.dumps(corpo, sort_keys=True).encode("utf-8")).hexdigest()


def pedir(livro, chave, etiqueta, descritor, corpo):
    """Uma chamada paga, com cache pelo descritor. Devolve (texto, usd, tokens, segundos, nova, erro_do_provedor)."""
    arquivo = os.path.join(CACHE, hashlib.sha1(descritor.encode()).hexdigest() + ".json")
    if os.path.exists(arquivo):
        dados, nova = ler_json(arquivo), False
    else:
        livro.antes()
        dados = None
        for tentativa in range(TENTATIVAS):
            try:
                dados = _enviar(corpo, chave)
                if dados.get("choices") or tentativa == TENTATIVAS - 1:
                    break
            except ValueError as erro:
                dados = {"_erro": str(erro)[:300]}
                if "HTTP 4" in str(erro) and "HTTP 429" not in str(erro):
                    break
            except FALHAS as erro:
                dados = {"_erro": str(erro)[:300]}
            if tentativa < TENTATIVAS - 1:
                time.sleep(5 * (tentativa + 1))
        nova = True
        uso = dados.get("usage") or {}
        usd = uso.get("cost") or 0.0
        livro.depois(usd, etiqueta, corpo["model"], {"entrada": uso.get("prompt_tokens", 0), "saida": uso.get("completion_tokens", 0)})
        if dados.get("choices"):
            os.makedirs(CACHE, exist_ok=True)
            with open(arquivo, "w", encoding="utf-8") as f:
                json.dump(dados, f)
    uso = dados.get("usage") or {}
    texto = ""
    if dados.get("choices"):
        texto = _so_o_json(dados["choices"][0]["message"].get("content") or "")
    tokens = {"entrada": uso.get("prompt_tokens", 0), "saida": uso.get("completion_tokens", 0),
              "raciocinio": (uso.get("completion_tokens_details") or {}).get("reasoning_tokens", 0),
              "cache": (uso.get("prompt_tokens_details") or {}).get("cached_tokens", 0) or 0}
    erro = None if dados.get("choices") else (dados.get("_erro") or json.dumps(dados.get("error") or dados)[:300])
    return {"texto": texto, "usd": uso.get("cost") or 0.0, "tokens": tokens, "seg": dados.get("_segundos"), "nova": nova, "erro": erro}
