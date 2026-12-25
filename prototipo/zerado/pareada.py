import base64
import hashlib
import hmac
import json
import secrets
import urllib.request
import zipfile

NAVEGADOR = "11111111-2222-4333-8444-555555555555"
SEGREDO = secrets.token_bytes(32)
ORIGEM = "chrome-extension://ohpoogiccjmdgilgegholdidgfhjkadf"


def por_o_navegador_no_pacote(conexao):
    linha = {"cliente": NAVEGADOR, "segredo": base64.b64encode(SEGREDO).decode("ascii"), "nome": "Chrome", "criadoEm": "2026-12-25T00:00:00Z"}
    with zipfile.ZipFile(conexao, "a") as pacote:
        pacote.writestr("user_files/pareamento.json", json.dumps({"versao": 1, "clientes": [linha], "revogados": []}))


def ja_nasceu_pareada():
    desafio = secrets.token_hex(16)
    corpo = json.dumps({"cliente": NAVEGADOR, "desafio": desafio}).encode("utf-8")
    pedido = urllib.request.Request("http://127.0.0.1:8766/pareamento/conferir", corpo, {"Content-Type": "application/json", "Origin": ORIGEM})
    try:
        with urllib.request.urlopen(pedido, timeout=5) as r:
            dito = json.load(r)
    except OSError as erro:
        print("  conferir o pareamento:", erro, getattr(erro, "read", lambda: b"")()[:200])
        return False
    esperada = hmac.new(SEGREDO, ("pm1\nservidor\n%s\n%s" % (desafio, dito["sessao"])).encode("utf-8"), hashlib.sha256).digest()
    return dito["prova"] == base64.b64encode(esperada).decode("ascii")
