"""PROTÓTIPO, não é código de produção: a Ponte de brinquedo da prova real (tickets 1132 e 1133 do mapa 1118).

Só responde `GET /health` em 127.0.0.1, numa porta de teste, e anota num arquivo quando subiu, quando
acordou do sono e quando saiu. Um dia depois da instalação ela para de subir, mesmo que ninguém a desfaça. Não abre o Anki, não lê dado nenhum da pessoa e não usa a internet.

Uso: <python> -I -S ponte.py <pasta da prova> <porta>
"""
import json
import os
import signal
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORTA_DA_CONEXAO = 8766
BATIDA = 5
SALTO_DO_SONO = 30
VALIDADE = 24 * 3600


def anotar(pasta, fato, **mais):
    linha = {"fato": fato, "quando": time.strftime("%Y-%m-%d %H:%M:%S"), "epoch": round(time.time(), 2), "pid": os.getpid()}
    linha.update(mais)
    with open(os.path.join(pasta, "ponte.log"), "a", encoding="utf-8") as arquivo:
        arquivo.write(json.dumps(linha, ensure_ascii=False) + "\n")


def venceu(pasta):
    try:
        with open(os.path.join(pasta, "ponte.log"), encoding="utf-8") as arquivo:
            return time.time() - json.loads(arquivo.readline())["epoch"] > VALIDADE
    except (OSError, ValueError, KeyError):
        return False


def vigiar_o_sono(pasta):
    antes = time.time()
    while True:
        time.sleep(BATIDA)
        agora = time.time()
        if agora - antes > SALTO_DO_SONO:
            anotar(pasta, "acordou", segundos_parada=round(agora - antes))
        antes = agora
        if venceu(pasta):
            anotar(pasta, "venceu")
            os._exit(0)


class Atendente(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/health":
            self.send_error(404)
            return
        corpo = json.dumps({"ok": True, "prova": "ponte-minima", "pid": os.getpid(), "subiu": self.server.subiu}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        self.wfile.write(corpo)

    def log_message(self, formato, *args):
        pass


def principal():
    pasta, porta = sys.argv[1], int(sys.argv[2])
    if porta == PORTA_DA_CONEXAO:
        sys.exit("a 8766 é da Conexão com o Anki: a prova nunca a usa")
    if venceu(pasta):
        sys.exit(0)
    try:
        servidor = ThreadingHTTPServer(("127.0.0.1", porta), Atendente)
    except OSError as erro:
        anotar(pasta, "porta ocupada", porta=porta, erro=str(erro))
        sys.exit(0)
    servidor.subiu = round(time.time(), 2)

    def sair(sinal, quadro):
        anotar(pasta, "saiu", sinal=sinal)
        os._exit(0)

    signal.signal(signal.SIGTERM, sair)
    anotar(pasta, "subiu", porta=porta, python=sys.version.split()[0], executavel=sys.executable)
    threading.Thread(target=vigiar_o_sono, args=(pasta,), daemon=True).start()
    servidor.serve_forever()


if __name__ == "__main__":
    principal()
