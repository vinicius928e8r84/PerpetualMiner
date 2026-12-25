"""PROTÓTIPO, não é código de produção: a Ponte de brinquedo da prova real (tickets 1132 e 1133 do mapa 1118).

Só responde `GET /health` em 127.0.0.1, numa porta de teste, e anota num arquivo quando subiu, quando
acordou do sono e quando saiu. Quando a prova vence, ela mesma se
desinstala: rodando, ao acordar do sono ou ao subir na entrada da sessão, mesmo que ninguém a desfaça. Não abre o Anki, não lê dado nenhum da pessoa e não usa a internet.

Uso: <python> -I -S ponte.py <pasta da prova> <porta> <quando vence, em epoch>
"""
import json
import os
import shutil
import signal
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORTA_DA_CONEXAO = 8766
BATIDA = 5
SALTO_DO_SONO = 30
NOMES_DA_PASTA = ("PerpetualMiner Prova 1132", "PerpetualMiner Prova 1133")
ROTULO_NO_MAC = "com.perpetualminer.prova-1132"


def anotar(pasta, fato, **mais):
    linha = {"fato": fato, "quando": time.strftime("%Y-%m-%d %H:%M:%S"), "epoch": round(time.time(), 2), "pid": os.getpid()}
    linha.update(mais)
    try:
        with open(os.path.join(pasta, "ponte.log"), "a", encoding="utf-8") as arquivo:
            arquivo.write(json.dumps(linha, ensure_ascii=False) + "\n")
    except OSError:
        pass


def desinstalar(pasta):
    """Tira só o que a prova criou, pelo nome fixo. Se morrer no meio, a próxima subida ou entrada na sessão termina."""
    if os.path.basename(pasta) not in NOMES_DA_PASTA:
        os._exit(2)
    anotar(pasta, "venceu")
    if sys.platform == "win32":
        # Um programa não apaga a si mesmo no Windows: o atalho de limpeza toma o lugar do atalho da Ponte e termina o serviço.
        inicializar = os.path.join(os.environ["APPDATA"], "Microsoft", "Windows", "Start Menu", "Programs", "Startup")
        atalho = os.path.join(inicializar, os.path.basename(pasta) + ".lnk")
        shutil.copyfile(os.path.join(pasta, "limpar.lnk"), atalho)
        os.chdir(os.environ["TEMP"])
        os.startfile(atalho)
        os._exit(0)
    plist = os.path.join(os.path.dirname(os.path.dirname(pasta)), "LaunchAgents", ROTULO_NO_MAC + ".plist")
    try:
        os.remove(plist)
    except FileNotFoundError:
        pass
    shutil.rmtree(pasta)
    subprocess.Popen(["launchctl", "bootout", "gui/%d/%s" % (os.getuid(), ROTULO_NO_MAC)], cwd="/", start_new_session=True).wait()
    os._exit(0)


def vigiar_o_sono(pasta, vence):
    antes = time.time()
    while True:
        time.sleep(BATIDA)
        agora = time.time()
        if agora - antes > SALTO_DO_SONO:
            anotar(pasta, "acordou", segundos_parada=round(agora - antes))
        antes = agora
        if agora >= vence:
            try:
                desinstalar(pasta)
            except OSError as erro:
                anotar(pasta, "não consegui desinstalar, tento de novo", erro=str(erro))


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
    pasta, porta, vence = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    if porta == PORTA_DA_CONEXAO:
        sys.exit("a 8766 é da Conexão com o Anki: a prova nunca a usa")
    if time.time() >= vence:
        desinstalar(pasta)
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
    threading.Thread(target=vigiar_o_sono, args=(pasta, vence), daemon=True).start()
    servidor.serve_forever()


if __name__ == "__main__":
    principal()
