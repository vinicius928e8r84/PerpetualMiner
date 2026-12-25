import traceback
import sys
import json
import os
import re
import socket
import threading
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from types import SimpleNamespace

import aqt
import aqt.addons

SERVICOS = json.loads(os.environ["PM_PROVA_SERVICOS"])
BLOQUEADOS = os.environ["PM_PROVA_BLOQUEADOS"]
TOKEN = os.environ["PM_PROVA_TOKEN"]
ANKIWEB_DE_VERDADE = os.environ.get("PM_PROVA_ANKIWEB_DE_VERDADE") == "1"
LIBERADOS = set()


def anotar(texto):
    with open(BLOQUEADOS, "a", encoding="utf-8") as arquivo:
        arquivo.write(texto + "\n")


def local(host):
    return host in ("127.0.0.1", "localhost", "::1") or str(host).startswith("127.")


_conectar, _conectar_ex, _resolver = socket.socket.connect, socket.socket.connect_ex, socket.getaddrinfo


def conectar(soquete, endereco):
    if isinstance(endereco, tuple) and not (local(endereco[0]) or endereco[0] in LIBERADOS):
        anotar("connect %s" % (endereco[0],))
        raise OSError("rede bloqueada pela prova")
    return _conectar(soquete, endereco)


def conectar_ex(soquete, endereco):
    if isinstance(endereco, tuple) and not (local(endereco[0]) or endereco[0] in LIBERADOS):
        anotar("connect_ex %s" % (endereco[0],))
        return 111
    return _conectar_ex(soquete, endereco)


def do_ankiweb(host):
    nome = host.decode() if isinstance(host, bytes) else str(host)
    return ANKIWEB_DE_VERDADE and (nome == "ankiweb.net" or nome.endswith(".ankiweb.net"))


def resolver(host, *args, **kwargs):
    if do_ankiweb(host):
        achados = _resolver(host, *args, **kwargs)
        LIBERADOS.update(achado[4][0] for achado in achados)
        return achados
    if host is not None and not local(host.decode() if isinstance(host, bytes) else host):
        anotar("dns %s" % (host,))
        raise socket.gaierror("rede bloqueada pela prova")
    return _resolver(host, *args, **kwargs)


socket.socket.connect, socket.socket.connect_ex, socket.getaddrinfo = conectar, conectar_ex, resolver

_abrir = urllib.request.OpenerDirector.open


def desviar(url):
    for de, para in SERVICOS["prefixos"]:
        if url.startswith(de):
            return para + url[len(de):]
    achado = re.match(r"https://translate\.google\.([a-z.]+)(/.*)", url)
    if achado:
        return SERVICOS["voz"].replace("{tld}", achado.group(1)) + achado.group(2)
    return url


def abrir(opener, pedido, *args, **kwargs):
    if isinstance(pedido, str):
        pedido = desviar(pedido)
    else:
        pedido.full_url = desviar(pedido.full_url)
    return _abrir(opener, pedido, *args, **kwargs)


urllib.request.OpenerDirector.open = abrir


def ankiweb():
    try:
        with open(os.environ["PM_PROVA_ANKIWEB"], encoding="utf-8") as arquivo:
            return json.load(arquivo)
    except FileNotFoundError:
        return None


def informacoes(ids):
    publicado = ankiweb()
    return [SimpleNamespace(id=i, modified=publicado["mtime"]) for i in ids] if publicado else []


def baixar(client, id_):
    publicado = ankiweb()
    with open(publicado["pacote"], "rb") as arquivo:
        dados = arquivo.read()
    return aqt.addons.DownloadOk(
        data=dados, filename="PerpetualMiner.ankiaddon", mod_time=publicado["mtime"],
        min_point_version=50, max_point_version=0, branch_index=0,
    )


if not ANKIWEB_DE_VERDADE:
    aqt.addons.fetch_update_info = informacoes
    aqt.addons.download_addon = baixar


def pilhas():
    nomes = {t.ident: t.name for t in threading.enumerate()}
    return "".join("== %s\n%s" % (nomes.get(i, i), "".join(traceback.format_stack(q))) for i, q in sys._current_frames().items())


instalar_do_anki = aqt.addons.AddonManager._install


def instalar_contando_o_erro(gerente, module, zfile):
    try:
        return instalar_do_anki(gerente, module, zfile)
    except BaseException:
        print("PROVA: a instalação estourou", file=sys.__stderr__, flush=True)
        traceback.print_exc(file=sys.__stderr__)
        raise


aqt.addons.AddonManager._install = instalar_contando_o_erro


class Controle(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        corpo = self.rfile.read(int(self.headers["Content-Length"])).decode("utf-8")
        if self.headers.get("X-Token") != TOKEN:
            self.send_response(403)
            self.end_headers()
            return
        if corpo == "PILHAS":
            self.responder({"ok": pilhas()})
            return
        pronto, resposta = threading.Event(), {}

        def rodar():
            escopo = {"mw": aqt.mw, "aqt": aqt, "resultado": None}
            try:
                exec(corpo, escopo)
                resposta["ok"] = escopo["resultado"]
            except Exception as erro:
                resposta["erro"] = repr(erro)
            pronto.set()

        aqt.mw.taskman.run_on_main(rodar)
        pronto.wait(30)
        self.responder(resposta)

    def responder(self, resposta):
        dados = json.dumps(resposta, default=str).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Length", str(len(dados)))
        self.end_headers()
        self.wfile.write(dados)


controle = ThreadingHTTPServer(("127.0.0.1", int(os.environ["PM_PROVA_CONTROLE"])), Controle)
controle.daemon_threads = True
threading.Thread(target=controle.serve_forever, daemon=True).start()
