"""O juiz forte da régua (#1041, item 1): um modelo de outra família que os candidatos
compara a imagem de cada candidato com a de hoje, em todos os Cartões.

Ele vê as duas imagens como A e B, sem saber qual é a de hoje; o lado é sorteado
por Cartão e modelo. Sai pelo OpenRouter (/chat/completions), com o custo real
em usage.cost. NUNCA RODOU COM CHAVE DE VERDADE: só contra o simulador.py.
"""
import base64
import hashlib
import json
import re

from contas import Falhou, pedir

TIPOS = {"png": "image/png", "jpg": "image/jpeg", "webp": "image/webp", "svg": "image/svg+xml"}
RESPOSTAS = ("A", "B", "iguais")
OBJETO = re.compile(r"\{.*\}", re.S)

INSTRUCAO = (
    "You compare two pictures made for the same language flashcard. The learner sees one picture next to "
    "the Term and the Sentence, and the picture must help them remember what the Term means in that Sentence.\n"
    "Answer with one JSON object and nothing else:\n"
    '{"melhor": "A" | "B" | "iguais", "erro_grave": [], "motivo": "one short sentence"}\n'
    '"iguais" means both pictures serve this card about equally well. Put "A" and/or "B" in "erro_grave" when '
    "that picture would teach something wrong: it shows another meaning of the Term, it has text or letters "
    "in it, or it has an absurd or broken part."
)


def lado_do_candidato(cartao_id, modelo_id):
    return "AB"[hashlib.sha256(("juiz|%s|%s" % (cartao_id, modelo_id)).encode("utf-8")).digest()[0] % 2]


def como_data_url(caminho):
    tipo = TIPOS.get(caminho.suffix.lstrip("."), "image/png")
    return "data:%s;base64,%s" % (tipo, base64.b64encode(caminho.read_bytes()).decode("ascii"))


def parte_de_imagem(nome, caminho):
    return [{"type": "text", "text": "Picture %s:" % nome},
            {"type": "image_url", "image_url": {"url": como_data_url(caminho)}}]


def mensagens(cartao, imagem_a, imagem_b):
    ficha = "Term: %s\nSentence: %s\nLanguage of the card: %s" % (cartao["termo"], cartao["frase"], cartao["idioma"])
    conteudo = [{"type": "text", "text": ficha}] + parte_de_imagem("A", imagem_a) + parte_de_imagem("B", imagem_b)
    return [{"role": "system", "content": INSTRUCAO}, {"role": "user", "content": conteudo}]


def ler_a_resposta(texto):
    achado = OBJETO.search(texto or "")
    if not achado:
        raise Falhou("o juiz não respondeu em JSON")
    try:
        resposta = json.loads(achado.group(0))
    except ValueError:
        raise Falhou("o juiz respondeu um JSON quebrado") from None
    if resposta.get("melhor") not in RESPOSTAS:
        raise Falhou("o juiz respondeu fora do combinado")
    return resposta


def do_lado_do_candidato(resposta, lado):
    """Troca A e B por quem eles são: o candidato ganha, empata ou perde para a imagem de hoje."""
    graves = resposta.get("erro_grave") or []
    outro = "B" if lado == "A" else "A"
    resultado = {"iguais": "empata", lado: "ganha", outro: "perde"}[resposta["melhor"]]
    return {"candidato": resultado, "erro_grave_candidato": lado in graves, "erro_grave_hoje": outro in graves,
            "motivo": str(resposta.get("motivo") or "")[:200]}


def julgar(juiz, conta, comparacao):
    """comparacao: o Cartão, o id do modelo e os caminhos das duas imagens (hoje, candidato)."""
    lado = lado_do_candidato(comparacao["cartao"]["id"], comparacao["modelo"])
    em_ordem = (comparacao["candidato"], comparacao["hoje"]) if lado == "A" else (comparacao["hoje"], comparacao["candidato"])
    corpo = {"model": juiz["modelo_na_api"], "max_tokens": juiz["max_tokens"], "provider": {"data_collection": "deny"},
             "messages": mensagens(comparacao["cartao"], *em_ordem)}
    resposta = pedir(conta.base + "/chat/completions", corpo, {"Authorization": "Bearer " + conta.chave})
    texto = ((resposta.corpo.get("choices") or [{}])[0].get("message") or {}).get("content")
    veredito = do_lado_do_candidato(ler_a_resposta(texto), lado)
    usage = resposta.corpo.get("usage") or {}
    veredito.update(lado_do_candidato=lado, usd=usage.get("cost"), segundos=resposta.segundos)
    return veredito
