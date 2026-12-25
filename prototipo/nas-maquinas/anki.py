"""PROTÓTIPO: o Anki descartável das máquinas do GitHub. NUNCA rodar no computador de alguém: escreve na pasta padrão do Anki.

  python anki.py preparar   perfil em inglês, sem perguntas, e um complemento mínimo que segura a 8766
  python anki.py esperar    até o Anki responder na 8766
  python anki.py fechado    até ninguém mais escutar na 8766
"""
import os
import pickle
import sqlite3
import sys
import time
import urllib.request

COMPLEMENTO = '''
import json, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
class A(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200); self.end_headers(); self.wfile.write(b"anki descartavel")
    def log_message(self, *a): pass
threading.Thread(target=ThreadingHTTPServer(("127.0.0.1", 8766), A).serve_forever, daemon=True).start()
'''


def pasta():
    if os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted":
        sys.exit("só nas máquinas do GitHub")
    if sys.platform == "darwin":
        return os.path.expanduser("~/Library/Application Support/Anki2")
    return os.path.join(os.environ["APPDATA"], "Anki2")


def preparar():
    base = pasta()
    if os.path.exists(base):
        sys.exit("já há uma pasta do Anki: " + base)
    complemento = os.path.join(base, "addons21", "prova_8766")
    os.makedirs(complemento)
    with open(os.path.join(complemento, "__init__.py"), "w") as arquivo:
        arquivo.write(COMPLEMENTO)
    meta = {"ver": 0, "updates": False, "created": int(time.time()), "id": 1, "lastMsg": 0, "suppressUpdate": True, "firstRun": False, "defaultLang": "en_US"}
    banco = sqlite3.connect(os.path.join(base, "prefs21.db"))
    banco.execute("create table profiles (name text primary key collate nocase, data blob not null)")
    banco.execute("insert into profiles values ('_global', ?)", (pickle.dumps(meta, protocol=4),))
    banco.commit()
    banco.close()


def responde():
    try:
        return urllib.request.urlopen("http://127.0.0.1:8766/", timeout=2).read() == b"anki descartavel"
    except OSError:
        return False


def ate(quer, limite):
    fim = time.time() + limite
    while time.time() < fim:
        if responde() == quer:
            print("Anki descartável:", "aberto, responde na 8766" if quer else "fechado, 8766 livre")
            return
        time.sleep(1)
    sys.exit("o Anki descartável não ficou %s em %d s" % ("aberto" if quer else "fechado", limite))


{"preparar": preparar, "esperar": lambda: ate(True, 240), "fechado": lambda: ate(False, 60)}[sys.argv[1]]()
