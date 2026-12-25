import json
import os

NO_ANKI = ("added", "duplicate")


def ler_os_jsons(pasta):
    lidos = {}
    for raiz, _, nomes in os.walk(pasta):
        for nome in (n for n in nomes if n.endswith(".json")):
            caminho = os.path.join(raiz, nome)
            with open(caminho, encoding="utf-8") as arquivo:
                lidos[os.path.relpath(caminho, pasta).replace(os.sep, "/")] = json.load(arquivo)
    return lidos


def _cartoes_que_voltaram(antes, depois):
    feitos = {c for c, v in antes.get("cards", {}).items() if v["status"] in NO_ANKI}
    perdidos = set(antes.get("cards", {})) - set(depois.get("cards", {}))
    desfeitos = {c for c in feitos if depois.get("cards", {}).get(c, {}).get("status") not in NO_ANKI}
    return perdidos | desfeitos


def _estado_voltou_atras(antes, depois):
    if antes.get("status") == "completed":
        return antes != depois
    mais_velho = depois.get("updatedAt", "") < antes.get("updatedAt", "")
    return mais_velho or bool(_cartoes_que_voltaram(antes, depois))


def _fila_perdeu_envio(antes, depois):
    return not {e["jobId"] for e in antes["jobs"]} <= {e["jobId"] for e in depois.get("jobs", [])}


def _mudou(antes, depois):
    return antes != depois


def _frase_voltou_atras(antes, depois):
    if antes == depois:
        return False
    chegou_agora = "noAnki" not in antes and "noAnki" in depois
    return not chegou_agora or "line" in depois


def _sem_as_frases(pedido):
    return {chave: valor for chave, valor in pedido.items() if chave != "entries"}


def _pedido_voltou_atras(antes, depois):
    frases = {e["phraseId"]: e for e in depois.get("entries", [])}
    perdeu = any(_frase_voltou_atras(e, frases.get(e["phraseId"], {})) for e in antes.get("entries", []))
    return perdeu or _sem_as_frases(antes) != _sem_as_frases(depois)


def _regra_do(nome):
    if nome.startswith("estado/"):
        return _estado_voltou_atras
    if nome == "fila/fila.json":
        return _fila_perdeu_envio
    if nome.startswith("fila/"):
        return _pedido_voltou_atras
    return _mudou if nome.startswith("custos/") else None


def _sumiu_ou_voltou(regra, antes, depois):
    return depois is None or regra(antes, depois)


def jsons_que_voltaram_atras(antes, depois):
    ruins = []
    for nome, conteudo in sorted(antes.items()):
        regra = _regra_do(nome)
        if regra and _sumiu_ou_voltou(regra, conteudo, depois.get(nome)):
            ruins.append(nome)
    return ruins
