import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from rede import CACHE, PASTA, UA

sys.path.insert(0, os.path.join(PASTA, "..", "..", "engine"))
import image_judge  # noqa: E402

LIMITE_DA_ORIGINAL = 8 * 1024 * 1024
RECUSAS = (401, 402, 403)
RECUSOU = "O OpenRouter recusou o pedido (HTTP %d: chave, crédito ou limite da chave). Parei; o que já foi pago está em cache/juiz."
PAUSA_ANTES_DE_REPETIR = 8
FALHAS = (urllib.error.URLError, TimeoutError, ValueError, OSError, KeyError, IndexError)
_PERGUNTA_DO_FORTE = """You compare two real photos for the same language flashcard.

Target word: %(termo)s
Sentence: %(frase)s

Photo A is the first image, photo B is the second. Decide which one better helps a learner remember the
target word in the sense it has in this sentence. Say "iguais" when they help equally or you cannot tell.
A serious error ("erro grave") is a photo that teaches something wrong: it shows another thing, shows the
wrong sense of the word, has visible text, or has an absurd part.

Return strict JSON: {"voto": "a" | "iguais" | "b", "erro_grave_a": false, "erro_grave_b": false, "motivo": "short reason"}
"""


def _ler_json(*partes):
    with open(os.path.join(*partes), encoding="utf-8") as f:
        return json.load(f)


CONFIG = _ler_json(PASTA, "juizes.json")
_MOTOR = _ler_json(PASTA, "..", "..", "engine", "config.json")
NOTA_MINIMA = _MOTOR["image_judge"]["real_min_score"]
USD_DA_IMAGEM_GERADA = _ler_json(PASTA, "..", "..", "engine", "precos.json")["imagem"][_MOTOR["openai"]["image_model"]]["usd"]


def ler_chaves():
    arquivo = os.path.expanduser(CONFIG["arquivo_das_chaves"])
    if not os.path.exists(arquivo):
        return {}
    with open(arquivo, encoding="utf-8") as f:
        pares = [linha.strip().split("=", 1) for linha in f if "=" in linha and not linha.startswith("#")]
    return {nome.strip(): valor.strip().strip("\"'") for nome, valor in pares}


def o_que_falta(chaves, ligados):
    if not chaves:
        return "Falta o arquivo %s (#1042): nada foi gasto." % CONFIG["arquivo_das_chaves"]
    if not chaves.get(CONFIG["chave"]):
        return "Falta a linha %s= no arquivo das chaves (#1042)." % CONFIG["chave"]
    if not chaves.get("TETO_USD"):
        return "Falta a linha TETO_USD= no arquivo das chaves (o teto aprovado na #1042)."
    if CONFIG["linha_de_base"]["juiz"] not in ligados:
        return "Ligue em juizes.json ('ligado': true) pelo menos o juiz de hoje: sem a linha de base não há com o que comparar."
    return None


def _baixar(url, limite):
    pedido = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(pedido, timeout=60) as resposta:
        dados = resposta.read(limite + 1)
    if len(dados) > limite or len(dados) < 32:
        raise ValueError("foto fora do tamanho aceito")
    return dados


def _guardada(url, limite):
    if not url:
        raise ValueError("candidata sem endereço")
    arquivo = os.path.join(CACHE, "fotos", hashlib.sha1(url.encode()).hexdigest())
    if not os.path.exists(arquivo):
        os.makedirs(os.path.dirname(arquivo), exist_ok=True)
        dados = _baixar(url, limite)
        with open(arquivo, "wb") as f:
            f.write(dados)
    return arquivo


def foto_guardada(candidata, qual):
    for url in dict.fromkeys((candidata.get(qual), candidata.get("miniatura"), candidata.get("original"))):
        try:
            return _guardada(url, LIMITE_DA_ORIGINAL)
        except FALHAS:
            continue
    return None


def _so_o_json(texto):
    inicio, fim = texto.find("{"), texto.rfind("}")
    if inicio < 0:
        return texto
    return texto[inicio:fim + 1]


def _enviar(corpo, chave):
    pedido = urllib.request.Request(CONFIG["url"], data=corpo, headers={
        "Content-Type": "application/json", "Authorization": "Bearer " + chave, "X-Title": "PerpetualMiner benchmark #1043"})
    inicio = time.time()
    with urllib.request.urlopen(pedido, timeout=180) as resposta:
        dados = json.loads(resposta.read().decode("utf-8"))
    dados["_segundos"] = round(time.time() - inicio, 2)
    return dados


def _enviar_duas_vezes(corpo, chave):
    try:
        return _enviar(corpo, chave)
    except urllib.error.HTTPError as erro:
        if erro.code in RECUSAS:
            sys.exit(RECUSOU % erro.code)
    except FALHAS:
        pass
    time.sleep(PAUSA_ANTES_DE_REPETIR)
    return _enviar(corpo, chave)


def _resposta_guardada(corpo, chave):
    arquivo = os.path.join(CACHE, "juiz", hashlib.sha1(corpo).hexdigest() + ".json")
    if os.path.exists(arquivo):
        return _ler_json(arquivo), False
    dados = _enviar_duas_vezes(corpo, chave)
    if not dados.get("choices"):
        raise ValueError("resposta sem escolha: %s" % json.dumps(dados.get("error") or dados)[:160])
    os.makedirs(os.path.dirname(arquivo), exist_ok=True)
    with open(arquivo, "w", encoding="utf-8") as f:
        json.dump(dados, f)
    return dados, True


def _usd(juiz, uso):
    if uso.get("cost") is not None:
        return uso["cost"]
    entrada, saida = juiz["usd_por_milhao"]
    return (uso.get("prompt_tokens", 0) * entrada + uso.get("completion_tokens", 0) * saida) / 1e6


class Chamada:
    def __init__(self, juiz, chave):
        self.juiz = juiz
        self.chave = chave
        self.conta = {"usd": 0.0, "tokens": {}, "segundos": None, "nova": False}
        self.texto = ""

    def _com_detalhe(self, conteudo):
        if not self.juiz.get("detalhe"):
            return conteudo
        for parte in conteudo:
            if parte["type"] == "image_url":
                parte["image_url"]["detail"] = self.juiz["detalhe"]
        return conteudo

    def pedir(self, mensagens):
        corpo = dict(self.juiz["corpo"], model=self.juiz["modelo"], messages=mensagens, provider={"data_collection": "deny"})
        dados, nova = _resposta_guardada(json.dumps(corpo, sort_keys=True).encode("utf-8"), self.chave)
        uso = dados.get("usage") or {}
        self.conta = {"usd": _usd(self.juiz, uso), "segundos": dados.get("_segundos"), "nova": nova,
                      "tokens": {"entrada": uso.get("prompt_tokens", 0), "saida": uso.get("completion_tokens", 0)}}
        self.texto = _so_o_json(dados["choices"][0]["message"]["content"] or "")
        return self.texto

    def julgar(self, modelo, sistema, conteudo, rotulo):
        mensagens = [{"role": "system", "content": sistema}, {"role": "user", "content": self._com_detalhe(conteudo)}]
        return self.pedir(mensagens), {}, False


def _para_o_motor(candidata, fonte, qual):
    caminho = foto_guardada(candidata, qual)
    meta = {"source": fonte, "title": candidata["titulo"], "kind": "real"}
    if not caminho:
        return {"meta": meta}
    return {"path": caminho, "meta": meta}


def _falhou(erro):
    return {"escolha": None, "nota": 0, "serviu": False, "usd": 0.0, "erro": str(erro)[:200]}


def veredito(pedido, chave):
    juiz, cartao = CONFIG["juizes"][pedido["juiz"]], pedido["cartao"]
    chamada = Chamada(juiz, chave)
    fotos = [_para_o_motor(c, pedido["fonte"], juiz["foto"]) for c in pedido["candidatas"]]
    ficha = image_judge.CardForTheJudge(cartao["termo"], cartao["frase"], cartao.get("contexto") or "", "")
    try:
        dado = image_judge.rank_candidates(ficha, image_judge.TheJudge(chamada, juiz["modelo"], ""), fotos, "real_only")
        nota = int(dado.get("best_score") or 0)
    except FALHAS as erro:
        return _falhou(erro)
    if chamada.texto and "best_score" not in chamada.texto:
        return dict(_falhou("resposta fora do formato: " + chamada.texto), usd=chamada.conta["usd"])
    return dict(chamada.conta, escolha=dado["best_index"], nota=nota, serviu=nota >= NOTA_MINIMA)


def _foto_em_base64(candidata):
    caminho = foto_guardada(candidata, "miniatura")
    if not caminho:
        raise ValueError("a foto não baixou")
    return {"type": "image_url", "image_url": {"url": image_judge._image_data_url(Path(caminho))}}


def comparacao(cartao, foto_a, foto_b, chave):
    chamada = Chamada(CONFIG["juiz_forte"], chave)
    try:
        conteudo = [{"type": "text", "text": _PERGUNTA_DO_FORTE % cartao}, _foto_em_base64(foto_a), _foto_em_base64(foto_b)]
        dado = json.loads(chamada.pedir([{"role": "user", "content": conteudo}]))
    except FALHAS as erro:
        return {"voto": None, "usd": 0.0, "erro": str(erro)[:200]}
    voto = dado.get("voto") if dado.get("voto") in ("a", "iguais", "b") else None
    return dict(chamada.conta, voto=voto, erro_grave_a=bool(dado.get("erro_grave_a")),
                erro_grave_b=bool(dado.get("erro_grave_b")), motivo=str(dado.get("motivo") or "")[:200])
