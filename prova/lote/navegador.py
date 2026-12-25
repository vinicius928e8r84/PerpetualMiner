import glob
import json
import os
import re
import subprocess
import sys
import time

from anki_real import RAIZ, SAIDA, diga
from mundo import AQUI

PORTA = "9391"
PACOTE = os.path.abspath(os.environ["PM_PACOTE"])
NO_MAC = sys.platform == "darwin"
DO_WINDOWS = [os.path.join(os.environ.get(v, ""), "Google", "Chrome", "Application", "chrome.exe") for v in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA")]
PROGRAMA = next(p for p in ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"] + DO_WINDOWS if os.path.exists(p))


def texto(p):
    return " | ".join(x.strip() for x in p.locator("body").inner_text().split("\n") if x.strip())


def visivel(p, procurado, limite=30):
    try:
        p.get_by_text(procurado, exact=False).locator("visible=true").first.wait_for(timeout=limite * 1000)
        return True
    except Exception:
        return False


def clicar_no_texto(p, procurado, exato=False):
    p.get_by_text(procurado, exact=exato).locator("visible=true").first.click(timeout=15000)


def botao(p, nome):
    p.get_by_role("button", name=nome, exact=True).locator("visible=true").first.click(timeout=15000, no_wait_after=True)


def perfil_novo(raiz):
    perfil = os.path.join(raiz, "perfil")
    if NO_MAC:
        subprocess.run(["defaults", "write", "com.google.Chrome", "AppleLanguages", "-array", "pt-BR"], check=True)
        os.makedirs(perfil)
        os.symlink(os.path.expanduser("~/Library/Application Support/Google/Chrome/NativeMessagingHosts"), os.path.join(perfil, "NativeMessagingHosts"))
    return perfil


class Navegador:
    def __init__(self, pw, raiz):
        self.extensao = os.path.join(PACOTE, "pm-teste")
        self.processo = subprocess.Popen(["node", os.path.join(AQUI, "chrome.js"), PROGRAMA, perfil_novo(raiz), self.extensao, PORTA], stdout=subprocess.PIPE, text=True)
        carregada = json.loads(self.processo.stdout.readline())
        diga("extensão:", carregada)
        self.id = carregada["result"]["id"]
        self.browser = pw.chromium.connect_over_cdp("http://127.0.0.1:" + PORTA)
        self.contexto = self.browser.contexts[0]
        self.browser.new_browser_cdp_session().send("Browser.setDownloadBehavior", {"behavior": "default"})
        self.erros = []
        self.contexto.on("weberror", lambda e: self.erros.append(str(e.error)))
        diga("Chrome", self.browser.version)

    def boas_vindas(self):
        fim = time.time() + 40
        while time.time() < fim:
            for p in self.contexto.pages:
                if "chrome-extension" in p.url:
                    p.wait_for_timeout(2000)
                    p.bring_to_front()
                    return p
            self.contexto.pages[0].wait_for_timeout(300)
        raise AssertionError("as Boas-vindas não abriram: %s" % [p.url for p in self.contexto.pages])

    def abrir(self, caminho, espera=4000):
        p = self.contexto.new_page()
        p.goto("chrome-extension://%s/%s" % (self.id, caminho))
        p.wait_for_timeout(espera)
        return p

    def popup(self, espera=5000):
        return self.abrir("popup/popup.html", espera)

    def painel(self):
        return self.abrir("painel/painel.html")

    def bolha(self, nome):
        r = subprocess.run(["node", os.path.join(AQUI, "bolha.js"), RAIZ, PORTA, os.path.join(SAIDA, nome + ".png")], capture_output=True, text=True, encoding="utf-8", timeout=90)
        assert r.returncode == 0, r.stderr[-1500:]
        return json.loads(r.stdout.strip().splitlines()[-1])

    def foto(self, p, nome):
        try:
            p.screenshot(path=os.path.join(SAIDA, nome + ".png"), timeout=15000)
        except Exception as erro:
            diga("sem foto da página", nome, repr(erro)[:200])

    def socorro(self, nome):
        for i, p in enumerate(self.contexto.pages):
            try:
                diga("PÁGINA", i, p.url, texto(p)[:1500])
                self.foto(p, "%s-pagina-%d" % (nome, i))
            except Exception as erro:
                diga("página ilegível", repr(erro)[:200])

    def fechar(self):
        self.browser.close()
        self.processo.kill()
        subprocess.run(["pkill", "-f", "Google Chrome"] if NO_MAC else ["taskkill", "/F", "/IM", "chrome.exe"], capture_output=True)


def baixados():
    return set(glob.glob(os.path.join(os.path.expanduser("~"), "Downloads", "*.ankiaddon")))


def esperar_o_download(antes, limite=30):
    fim = time.time() + limite
    while time.time() < fim:
        novos = baixados() - antes
        if novos:
            return novos.pop()
        time.sleep(0.5)
    return None


def juntas(tecla):
    return re.sub(r"\s*\+\s*", "+", tecla or "")
