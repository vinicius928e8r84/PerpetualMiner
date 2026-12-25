import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import uuid

import psutil

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(AQUI), "maquinas"))

import tela  # noqa: E402
from anki_real import SAIDA, FirestoreDeMentira, Mundo, OpenAIDeMentira, VozDeMentira, configuracao, diga, http, porta_livre  # noqa: E402
from servicos import GERADA, Openverse  # noqa: E402

PLACAR = {}
OBSERVACOES = []
JANELAS = """
from aqt.qt import QApplication, QLabel, QPushButton
resultado = [[type(w).__name__, w.windowTitle(), [x.text() for x in w.findChildren(QLabel) if x.isVisible()],
              [b.text() for b in w.findChildren(QPushButton) if b.isVisible()]] for w in QApplication.topLevelWidgets() if w.isVisible()]
"""
SOBRE = """
from anki.buildinfo import version
pm = mw.pm
resultado = {"versao": version, "idioma": pm.meta.get("defaultLang"), "perfil": pm.name, "conta": pm.profile.get("syncKey"), "base": str(pm.base),
             "colecao": mw.col.path, "baralhos": [d.name for d in mw.col.decks.all_names_and_ids()],
             "modelos": [m.name for m in mw.col.models.all_names_and_ids()]}
"""
NOTAS = """
import os
def midia(n):
    pasta = mw.col.media.dir()
    return [[m, os.path.exists(os.path.join(pasta, m))] for m in mw.col.media.files_in_str(n.mid, " ".join(n.fields))]
resultado = [{"campos": dict(n.items()), "midia": midia(n)} for n in map(mw.col.get_note, mw.col.find_notes(""))]
"""


def linha(numero, nome, passou, extra=""):
    PLACAR.setdefault(str(numero), []).append({"nome": nome, "passou": bool(passou), "extra": repr(extra)[:900]})
    diga(("ok" if passou else "FALHOU"), "linha %s:" % numero, nome, repr(extra)[:900] if extra != "" else "")
    if not passou:
        tela.foto("falhou-%s-%d" % (numero, len(PLACAR[str(numero)])))
    return bool(passou)


def observar(*partes):
    OBSERVACOES.append(" ".join(map(str, partes)))
    diga("OBSERVAÇÃO:", *partes)


def imagem(nota):
    return next(valor for campo, valor in nota["campos"].items() if "mage" in campo)


def com_credito(notas):
    return [n for n in notas if "Foto:" in imagem(n)]


NO_MAC = sys.platform == "darwin"
PASTA_DO_ANKI = os.path.expanduser("~/Library/Application Support/Anki2") if NO_MAC else os.path.join(os.environ["APPDATA"], "Anki2")
REGISTRAR = "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"


def aplicativo():
    return json.loads(os.environ["PM_ANKI_CMD"])[0].split("/Contents/")[0]


class Zerado(Mundo):
    def __init__(self):
        self.nome = "lote"
        self.raiz = tempfile.mkdtemp(prefix="pm-prova-lote-")
        self.base = PASTA_DO_ANKI
        assert not os.path.exists(self.base), "já existe uma Anki2 nesta máquina"
        self.addons = os.path.join(self.base, "addons21")
        self.pasta = os.path.join(self.addons, "1108882947", "user_files")
        self.gancho()
        self.openai, self.voz, self.firestore = OpenAIDeMentira(), VozDeMentira(), FirestoreDeMentira()
        for servico in self.servicos():
            servico.__enter__()
        self.openai.imagem_gerada = GERADA
        self.openverse = Openverse(10)
        self.porta, self.controle, self.token = 8766, porta_livre(), uuid.uuid4().hex
        self.processo = self.anki = None
        os.environ.pop("PYTHONUTF8", None)
        ambiente = dict(
            PM_PROVA_CONTROLE=str(self.controle), PM_PROVA_TOKEN=self.token, PM_PROVA_BLOQUEADOS=self.arquivo("bloqueados.log"),
            PM_PROVA_ANKIWEB=self.arquivo("ankiweb.json"), PM_PROVA_SERVICOS=json.dumps({"voz": self.voz.base, "prefixos": [
                [configuracao.OPENAI_BASE, self.openai.base], [configuracao.OPENVERSE_BASE, self.openverse.base],
                [configuracao.FIRESTORE_BASE, self.firestore.base]]}))
        os.environ.update(ambiente)
        with open(os.path.join(self.addons, "000_prova", "ambiente.json"), "w", encoding="utf-8") as arquivo:
            json.dump(ambiente, arquivo)

    def gancho(self):
        os.makedirs(self.addons)
        shutil.copytree(os.path.join(AQUI, "..", "maquinas", "gancho"), os.path.join(self.addons, "000_prova"))

    def servicos(self):
        return (self.openai, self.voz, self.firestore)

    def abrir_o_pacote(self, pacote):
        if not NO_MAC:
            return os.startfile(pacote)
        subprocess.run([REGISTRAR, "-f", aplicativo()], check=True)
        r = subprocess.run(["open", pacote], capture_output=True, text=True)
        diga("open do pacote:", r.returncode, r.stderr)

    def abrir(self):
        if NO_MAC:
            subprocess.run(["open", "-a", aplicativo()], check=True)
            return self.esperar_aberto()
        with open(self.arquivo("anki.log"), "a") as log:
            self.processo = subprocess.Popen(json.loads(os.environ["PM_ANKI_CMD"]), cwd=self.raiz, stdin=subprocess.DEVNULL, stdout=log, stderr=log)
        self.esperar_aberto()

    def esperar_aberto(self, limite=180):
        fim = time.monotonic() + limite
        while time.monotonic() < fim:
            pid = self.pid()
            if pid:
                self.anki = psutil.Process(pid)
                return pid
            time.sleep(0.5)
        tela.foto("anki-nao-respondeu")
        raise AssertionError("o Anki não respondeu\n%s\n%s" % (tela.ler()[:40], self.fim_do_log()))

    def pid(self):
        try:
            return self.no_anki("import os\nresultado = os.getpid() if mw.col is not None else None")
        except (OSError, http.client.HTTPException, ValueError):
            return None

    def fim_do_log(self):
        return super().fim_do_log() if os.path.exists(self.arquivo("anki.log")) else "\n".join(self.registro()[-40:])

    def sair(self):
        self.no_anki("mw.progress.single_shot(100, mw.close, False)")
        self.anki.wait(90)
        self.anki = None
        time.sleep(1)

    def janelas(self):
        return self.no_anki(JANELAS)

    def sobre(self):
        return self.no_anki(SOBRE)

    def notas(self):
        return self.no_anki(NOTAS)

    def fila(self):
        achados = []
        for arquivo in glob.glob(self.pasta + "/**/*.json", recursive=True):
            with open(arquivo, encoding="utf-8", errors="ignore") as aberto:
                texto = aberto.read()
            if '"cards"' in texto:
                achados.append(json.loads(texto))
        return max((x for x in achados if isinstance(x.get("cards"), dict)), key=lambda x: len(x["cards"]))

    def prontos(self):
        return sum(x["status"] in ("added", "duplicate") for x in self.fila()["cards"].values())

    def acabar_os_servicos(self):
        for servico in self.servicos():
            servico.__exit__(None, None, None)

    def guardar_os_logs(self):
        os.makedirs(SAIDA, exist_ok=True)
        for origem in (self.arquivo("anki.log"), self.arquivo("bloqueados.log"), os.path.join(self.pasta, "logs", "complemento.log")):
            if os.path.exists(origem):
                shutil.copy(origem, SAIDA)


def sem_o_registro_recente(texto):
    return re.sub(r" \| ÚLTIMAS.*", "", texto)
