#!/usr/bin/env python3
"""O juiz forte da régua (#1041): dá nota, às cegas, a cada foto que alguma combinação escolheu.

    python3 forte.py                      # só conta quantos pedidos faria
    python3 forte.py --gastar             # um pedido por Cartão com foto nova; o que já tem nota não é pago de novo
    python3 forte.py --gastar --rep 1 --so en-01,ru-01   # a mesma pergunta em outra ordem: mede o quanto o forte varia

Por Cartão, o forte recebe o Termo, a Frase e as fotos escolhidas (a de hoje sempre junto, como referência), em ordem
sorteada, com letras e sem dizer de onde vem cada uma. Para cada foto devolve uma nota de 0 a 100 e se ela tem erro grave
(o que ensina errado, pela #1041). A comparação "empata ou ganha da de hoje" usa as notas do mesmo pedido.
Vê a miniatura (600 px), como o dono na página, e não vê título nem fonte.
"""
import argparse
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PASTA)
import nucleo  # noqa: E402

VOTOS = os.path.join(PASTA, "forte.jsonl")
EXECUCOES = os.path.join(PASTA, "execucoes.jsonl")
CONFIG = nucleo.ler_json("candidatos.json")
HOJE = "gpt-4.1-mini|texto|openverse_hoje|24"
LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
IDIOMA = {"en": "English", "ru": "Russian"}
PERGUNTA = """You are a strict, experienced reviewer of photos for language-learning flashcards (Anki).
The learner sees the card: the target word, an example sentence, and one photo. The photo should help the
learner remember the target word in the sense it has in this sentence.

Target word: %(termo)s
Language: %(idioma)s
Sentence: %(frase)s

Below are %(quantas)d candidate photos, labeled %(letras)s. Different automatic selectors picked them; the order is
random and says nothing about quality.

Score each photo from 0 to 100 for this card:
- 80-100: clear, strong memory link to the word in this sense; clean, focused photo.
- 55-79: usable: a real link to the word or to the sentence, even if indirect or imperfect.
- 30-54: weak: the link is vague, generic or easy to misread; or the photo is technically poor.
- 0-29: unrelated, misleading or unusable.
Use one standard for all photos: two photos that help equally get the same score.

Set "erro_grave" to true only when the photo teaches something wrong: it shows another thing, shows a different
sense of the word, shows prominent readable text (words, captions, watermarks), or has an absurd part.
A photo that is merely weak or generic is not a serious error.

Answer in JSON, one entry per photo, in the order given:
{"fotos": [{"foto": "A", "nota": 0, "erro_grave": false, "motivo": "at most 12 words"}]}
"""
SCHEMA = {"type": "json_schema", "json_schema": {"name": "notas_das_fotos", "strict": True, "schema": {
    "type": "object", "additionalProperties": False, "required": ["fotos"],
    "properties": {"fotos": {"type": "array", "items": {
        "type": "object", "additionalProperties": False, "required": ["foto", "nota", "erro_grave", "motivo"],
        "properties": {"foto": {"type": "string"}, "nota": {"type": "integer"}, "erro_grave": {"type": "boolean"},
                       "motivo": {"type": "string"}}}}}}}}


def ler_jsonl(caminho):
    if not os.path.exists(caminho):
        return []
    with open(caminho, encoding="utf-8") as f:
        return [json.loads(l) for l in f if l.strip()]


def combinacao(registro):
    return "%s|%s|%s|%d" % (registro["juiz"], registro["formato"], registro["fonte"], registro["n"])


def foto_da_execucao(cartao, registro):
    """A foto que a execução escolheu ('escolha' já é a posição na lista da busca, mesmo quando as fotos foram embaralhadas)."""
    if registro.get("escolha") is None:
        return None
    return nucleo.candidatas(cartao, registro["fonte"], registro["n"])[registro["escolha"]]


def escolhidas(cartoes, execucoes):
    """{id do Cartão: {'hoje': url da foto de hoje (rep 0) ou None, 'fotos': {url: foto}}} de todas as execuções válidas."""
    por_cartao = {c["id"]: {"hoje": None, "fotos": {}} for c in cartoes}
    indice = {c["id"]: c for c in cartoes}
    for registro in execucoes:
        cartao = indice.get(registro["cartao"])
        if not cartao or not registro.get("valido") or not registro.get("serve"):
            continue  # a foto que o próprio juiz achou fraca não fica: o Cartão iria para a imagem gerada
        foto = foto_da_execucao(cartao, registro)
        if foto is None:
            continue
        por_cartao[cartao["id"]]["fotos"][foto["miniatura"]] = foto
        if combinacao(registro) == HOJE and registro["rep"] == 0:
            por_cartao[cartao["id"]]["hoje"] = foto["miniatura"]
    return por_cartao


def ja_tem_nota(votos, rep):
    feitas = {}
    for voto in votos:
        if voto["rep"] == rep and voto.get("valido"):
            feitas.setdefault(voto["cartao"], set()).update(voto["notas"])
    return feitas


def pedidos(cartoes, por_cartao, votos, rep):
    feitas = ja_tem_nota(votos, rep)
    lista = []
    for cartao in cartoes:
        bloco = por_cartao[cartao["id"]]
        novas = [url for url in bloco["fotos"] if url not in feitas.get(cartao["id"], set())]
        if not novas:
            continue
        urls = sorted(set(novas) | ({bloco["hoje"]} if bloco["hoje"] else set()))
        lista.append((cartao, [bloco["fotos"][u] for u in urls]))
    return lista


def corpo_do_pedido(cartao, fotos, rep):
    ordem = nucleo.embaralhar(range(len(fotos)), "forte|%s|%d|%s" % (cartao["id"], rep, "|".join(f["miniatura"] for f in fotos)))
    letras = LETRAS[:len(fotos)]
    texto = PERGUNTA % {"termo": cartao["termo"], "idioma": IDIOMA[cartao["idioma"]], "frase": cartao["frase"],
                        "quantas": len(fotos), "letras": ", ".join(letras)}
    conteudo = [{"type": "text", "text": texto}]
    for letra, indice in zip(letras, ordem):
        caminho = nucleo.antigo.foto_guardada(fotos[indice], "miniatura")
        conteudo += [{"type": "text", "text": "Photo %s:" % letra},
                     {"type": "image_url", "image_url": {"url": nucleo._url_de_dados(caminho)}}]
    forte = CONFIG["forte"]
    corpo = dict(forte["extra"], model=forte["modelo"], messages=[{"role": "user", "content": conteudo}],
                 provider={"data_collection": "deny", "require_parameters": True}, response_format=SCHEMA, max_tokens=6000)
    return corpo, [fotos[i]["miniatura"] for i in ordem]


def entender(texto, urls):
    dado = json.loads(texto)["fotos"]
    if len(dado) != len(urls):
        raise ValueError("%d notas para %d fotos" % (len(dado), len(urls)))
    notas = {}
    for letra, url in zip(LETRAS, urls):
        item = next((d for d in dado if str(d.get("foto", "")).strip().upper() == letra), None)
        if item is None:
            raise ValueError("faltou a foto %s" % letra)
        notas[url] = {"nota": max(0, min(100, int(item["nota"]))), "erro_grave": bool(item["erro_grave"]),
                      "motivo": str(item.get("motivo", ""))[:160]}
    return notas


def julgar(livro, chave, cartao, fotos, rep, gravar):
    corpo, urls = corpo_do_pedido(cartao, fotos, rep)
    descritor = nucleo.descritor("forte|%s|%d" % (cartao["id"], rep), corpo)
    resposta = nucleo.pedir(livro, chave, "forte %s rep %d" % (cartao["id"], rep), descritor, corpo)
    if resposta["erro"]:
        print("  forte sem resposta em %s: %s" % (cartao["id"], resposta["erro"][:160]), file=sys.stderr)
        return
    registro = {"cartao": cartao["id"], "rep": rep, "ordem": urls, "usd": resposta["usd"], "tokens": resposta["tokens"],
                "seg": resposta["seg"], "nova": resposta["nova"]}
    try:
        registro.update(valido=True, notas=entender(resposta["texto"], urls))
    except (ValueError, KeyError, TypeError, json.JSONDecodeError) as erro:
        registro.update(valido=False, notas={}, erro=str(erro)[:200], bruto=resposta["texto"][:300])
    gravar(registro)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--gastar", action="store_true")
    ap.add_argument("--rep", type=int, default=0)
    ap.add_argument("--so", default="")
    ap.add_argument("--teto", type=float, default=nucleo.TETO_PADRAO_USD)
    ap.add_argument("--paralelo", type=int, default=6)
    args = ap.parse_args()
    cartoes = [c for c in nucleo.cartoes() if not args.so or c["id"] in args.so.split(",")]
    lista = pedidos(cartoes, escolhidas(cartoes, ler_jsonl(EXECUCOES)), ler_jsonl(VOTOS), args.rep)
    print("forte: %d pedidos (%d fotos) a fazer" % (len(lista), sum(len(f) for _, f in lista)))
    if not args.gastar or not lista:
        return
    livro = nucleo.Livro(args.teto)
    print("gasto da tarefa até aqui: US$ %.4f (teto US$ %.2f)" % (livro.total, livro.teto))
    chave = nucleo.chave_do_openrouter()
    trava = __import__("threading").Lock()
    parou = []

    def gravar(registro):
        with trava, open(VOTOS, "a", encoding="utf-8") as f:
            f.write(json.dumps(registro, ensure_ascii=False, separators=(",", ":")) + "\n")

    def um(item):
        try:
            julgar(livro, chave, item[0], item[1], args.rep, gravar)
        except nucleo.TetoAtingido as erro:
            parou.append(str(erro))
        except Exception as erro:  # noqa: BLE001
            print("  falhou %s: %s" % (item[0]["id"], repr(erro)[:160]), file=sys.stderr)

    with ThreadPoolExecutor(args.paralelo) as pool:
        list(pool.map(um, lista))
    print("gasto da tarefa agora: US$ %.4f" % livro.total)
    if parou:
        sys.exit(parou[0])


if __name__ == "__main__":
    main()
