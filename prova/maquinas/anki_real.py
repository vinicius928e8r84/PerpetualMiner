import http.client
import json
import os
import pickle
import random
import shutil
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import uuid
import zipfile

import psutil

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, "..", ".."))
sys.path.insert(0, RAIZ)

from complemento import configuracao  # noqa: E402
from complemento import test_imagens_de_mentira as imagens  # noqa: E402
from complemento.test_openai_de_mentira import FirestoreDeMentira, OpenAIDeMentira  # noqa: E402
from complemento.test_voz_de_mentira import VozDeMentira  # noqa: E402

SAIDA = os.path.abspath(os.environ.get("PM_PROVA_SAIDA") or "saida-da-prova")


def diga(*partes):
    print(time.strftime("%H:%M:%S"), *partes, flush=True)


def porta_livre():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class Lentos(list):
    atraso = 0

    def append(self, x):
        super().append(x)
        if self.atraso:
            time.sleep(self.atraso)


class Tudo(dict):
    def get(self, consulta, padrao=None):
        nome = consulta.replace(" ", "_")
        return ["a-" + nome, "b-" + nome]


def _semear_preferencias(base):
    meta = {"ver": 0, "updates": False, "check_for_updates": False, "created": int(time.time()), "id": random.randrange(2 ** 63),
            "lastMsg": 0, "suppressUpdate": True, "firstRun": True, "defaultLang": "en_US", "check_for_addon_updates": False}
    banco = sqlite3.connect(os.path.join(base, "prefs21.db"))
    with banco:
        banco.execute("create table profiles (name text primary key collate nocase, data blob not null)")
        banco.execute("insert into profiles values ('_global', ?)", (pickle.dumps(meta, protocol=4),))
    banco.close()


class Mundo:
    def __init__(self, nome):
        self.nome = nome
        self.raiz = tempfile.mkdtemp(prefix="pm-prova-%s-" % nome)
        self.base = os.path.join(self.raiz, "base")
        self.addons = os.path.join(self.base, "addons21")
        os.makedirs(self.addons)
        open(os.path.join(self.base, "anki-de-teste"), "w").close()
        _semear_preferencias(self.base)
        shutil.copytree(os.path.join(AQUI, "gancho"), os.path.join(self.addons, "000_prova"))
        self.openai, self.voz = OpenAIDeMentira("aceita"), VozDeMentira()
        self.openverse, self.firestore = imagens.OpenverseDeMentira(), FirestoreDeMentira()
        for servico in self.servicos():
            servico.__enter__()
        self.openverse.baixados = Lentos()
        self.openverse.fotos = Tudo()
        self.porta, self.controle, self.token = porta_livre(), porta_livre(), uuid.uuid4().hex
        self.processo = self.anki = None

    def servicos(self):
        return (self.openai, self.voz, self.openverse, self.firestore)

    def arquivo(self, nome):
        return os.path.join(self.raiz, nome)

    def instalar(self, pacote, pasta="1108882947", mod=1797194595):
        destino = os.path.join(self.addons, pasta)
        with zipfile.ZipFile(pacote) as z:
            z.extractall(destino)
        with open(os.path.join(destino, "meta.json"), "w", encoding="utf-8") as m:
            json.dump({"name": "PerpetualMiner", "mod": mod, "disabled": False, "min_point_version": 50}, m)
        return destino

    def abrir(self):
        ambiente = dict(os.environ)
        ambiente.update(
            ANKI_BASE=self.base, ANKI_SINGLE_INSTANCE_KEY="so-" + os.path.basename(self.raiz), PM_ANKI_DE_TESTE_PORTA=str(self.porta),
            PM_PROVA_CONTROLE=str(self.controle), PM_PROVA_TOKEN=self.token,
            PM_PROVA_BLOQUEADOS=self.arquivo("bloqueados.log"), PM_PROVA_ANKIWEB=self.arquivo("ankiweb.json"),
            PM_PROVA_SERVICOS=json.dumps({"voz": self.voz.base, "prefixos": [
                [configuracao.OPENAI_BASE, self.openai.base], [configuracao.OPENVERSE_BASE, self.openverse.base],
                [configuracao.FIRESTORE_BASE, self.firestore.base]]}),
        )
        with open(self.arquivo("anki.log"), "a") as log:
            self.processo = subprocess.Popen(json.loads(os.environ["PM_ANKI_CMD"]), env=ambiente, cwd=self.raiz,
                                             stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT)
        fim = time.monotonic() + 180
        while time.monotonic() < fim:
            try:
                pid = self.no_anki("import os\nresultado = os.getpid() if mw.col is not None else None")
                if pid:
                    self.anki = psutil.Process(pid)
                    return
            except (OSError, http.client.HTTPException, ValueError):
                assert self.processo.poll() in (None, 0), "o Anki fechou sozinho: %s\n%s" % (self.processo.returncode, self.fim_do_log())
            time.sleep(0.5)
        raise AssertionError("o Anki não respondeu\n" + self.fim_do_log())

    def versao_do_anki(self):
        return self.no_anki("import sys, platform\nfrom anki.buildinfo import version\nresultado = [version, platform.python_version(), sys.executable]")

    def registro(self):
        caminho = os.path.join(self.addons, "1108882947", "user_files", "logs", "complemento.log")
        if not os.path.exists(caminho):
            return []
        with open(caminho, encoding="utf-8", errors="replace") as a:
            return a.read().splitlines()

    def fim_do_log(self):
        with open(self.arquivo("anki.log"), errors="replace") as a:
            saida = a.readlines()[-40:]
        return "".join(saida) + "\n".join(self.registro()[-40:])

    def no_anki(self, codigo):
        ligacao = http.client.HTTPConnection("127.0.0.1", self.controle, timeout=40)
        try:
            ligacao.request("POST", "/", body=codigo.encode("utf-8"), headers={"X-Token": self.token})
            resposta = json.loads(ligacao.getresponse().read())
        finally:
            ligacao.close()
        assert "erro" not in resposta, resposta["erro"]
        return resposta["ok"]

    def fechar(self, limite=90):
        inicio = time.monotonic()
        self.no_anki("mw.progress.single_shot(100, mw.close, False)")
        codigo = self.anki.wait(limite)
        demorou = round(time.monotonic() - inicio, 1)
        self.processo.wait(30)
        self.processo = self.anki = None
        return codigo, demorou

    def bloqueados(self):
        if not os.path.exists(self.arquivo("bloqueados.log")):
            return []
        with open(self.arquivo("bloqueados.log"), encoding="utf-8") as a:
            return sorted(set(a.read().split("\n")) - {""})

    def estouros(self):
        with open(self.arquivo("anki.log"), errors="replace") as a:
            return [l.strip() for l in a if any(t in l for t in ("Segmentation", "Fatal Python", "core dumped", "Traceback"))]

    def guardar_o_estado(self, destino):
        if self.anki is not None and self.anki.is_running():
            try:
                with open(os.path.join(destino, "pilhas.txt"), "w", encoding="utf-8") as a:
                    a.write(self.no_anki("PILHAS"))
            except Exception as erro:
                diga("sem pilhas:", repr(erro))
        with open(os.path.join(destino, "arvore.txt"), "w", encoding="utf-8") as a:
            for pasta, pastas, nomes in os.walk(self.addons):
                a.write("%s %s\n" % (os.path.relpath(pasta, self.addons), sorted(nomes)))
        guardado = os.path.join(self.addons, "files_backup", "logs", "complemento.log")
        if os.path.exists(guardado):
            shutil.copy(guardado, os.path.join(destino, "complemento-em-files_backup.log"))

    def acabar(self):
        destino = os.path.join(SAIDA, self.nome)
        os.makedirs(destino, exist_ok=True)
        self.guardar_o_estado(destino)
        if self.anki is not None and self.anki.is_running():
            self.anki.kill()
        if self.processo is not None and self.processo.poll() is None:
            self.processo.kill()
        for servico in self.servicos():
            servico.__exit__(None, None, None)
        for origem in (self.arquivo("anki.log"), self.arquivo("bloqueados.log"), os.path.join(self.addons, "1108882947", "user_files", "logs", "complemento.log")):
            if os.path.exists(origem):
                shutil.copy(origem, destino)
        shutil.rmtree(self.raiz, ignore_errors=True)
