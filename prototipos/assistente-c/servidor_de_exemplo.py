#!/usr/bin/env python3
"""Serve esta pasta e responde às rotas do assistente com as respostas gravadas, no formato do servidor.py do protótipo anterior."""
import json
import re
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

AQUI = Path(__file__).resolve().parent
G = json.loads((AQUI / "respostas.js").read_text("utf-8").split("=", 1)[1].rsplit(";", 1)[0])


def com_fala(item):
    de, ate, texto = G["falas"][item["fala"]]
    return {**item, "de": de, "ate": ate, "fala": texto}


def assistente(d):
    quantas = re.search(r"\d+", d["texto"])
    if quantas:
        return {"acao": {"nome": "perguntas", "quantas": int(quantas[0])}, "resposta": ""}
    return {"acao": None, "resposta": " ".join(t for de, t in G["resumo"] if de <= d["tempo"])}


ROTAS = {
    "/assistente": assistente,
    "/contexto": lambda d: {"contexto": G["contexto"]},
    "/palavras": lambda d: {"palavras": [com_fala(p) for p in G["palavras"]]},
    "/quiz-longo": lambda d: {"perguntas": [com_fala(p) for p in G["perguntas"]]},
}


class Pagina(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(AQUI), **k)

    def do_POST(self):
        if self.path not in ROTAS:
            return self.send_error(404)
        pedido = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        corpo = json.dumps({"ok": True, "exemplo": True, **ROTAS[self.path](pedido)}, ensure_ascii=False).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8096), Pagina).serve_forever()
