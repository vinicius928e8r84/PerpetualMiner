import glob
import os
import re
import subprocess
import sys
import time
import urllib.request

if os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted":
    sys.exit("só nas máquinas do GitHub")
MAC = sys.platform == "darwin"
BASE = os.path.expanduser("~/Library/Application Support/Anki2") if MAC else os.path.join(os.environ["APPDATA"], "Anki2")
APP = "/Applications/Anki.app"
SEM_INTERESSE = ("Minimize", "Maximize", "Close", "")
PROCESSOS_NO_WINDOWS = ("msiexec.exe", "anki.exe", "consent.exe", "openwith.exe", "smartscreen.exe")
PROCESSOS_NO_MAC = ("CoreServicesUIAgent", "Anki", "anki", "python3.13")
SIM = ["I accept the terms in the License Agreement", "Agree", "Open", "Yes", "Sim", "OK", "Next", "Install", "Finish", "Close"]
FORMA_DO_CODIGO = re.compile(r"\b[A-Z0-9]{3}-[A-Z0-9]{4}\b")


def rodar(*comando, limite=60):
    try:
        r = subprocess.run(comando, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=limite)
        return (r.stdout + r.stderr).strip()
    except subprocess.TimeoutExpired:
        return "(passou de %d s)" % limite


def foto(caminho):
    if MAC:
        rodar("screencapture", "-x", caminho)
        return
    from PIL import ImageGrab
    ImageGrab.grab(all_screens=True).save(caminho)


NO_MAC = '''
on run argv
  set alvo to item 1 of argv
  set clicar to item 2 of argv
  set saida to ""
  tell application "System Events"
    if not (exists process alvo) then return ""
    tell process alvo
      repeat with j in windows
        set titulo to ""
        try
          set titulo to name of j
        end try
        if titulo is missing value then set titulo to ""
        if titulo does not end with "- Anki" then
          repeat with b in (entire contents of j)
            try
              if role of b is "AXButton" then
                set n to name of b
                if n is missing value then set n to description of b
                set saida to saida & titulo & "|" & n & linefeed
                if n is clicar then
                  click b
                  return "CLICADO|" & titulo & "|" & n
                end if
              end if
            end try
          end repeat
        end if
      end repeat
    end tell
  end tell
  return saida
end run
'''


def botoes_no_mac(processo):
    achados = []
    for linha in rodar("osascript", "-e", NO_MAC, processo, "", limite=40).splitlines():
        if linha.count("|") == 1:
            titulo, nome = linha.split("|")
            achados.append(("%s: %s" % (processo, titulo), nome, lambda n=nome: rodar("osascript", "-e", NO_MAC, processo, n, limite=40)))
        elif "error" in linha:
            print("  osascript:", linha[:200])
    return achados


def serve_para_clicar(botao):
    return botao.is_enabled() and botao.window_text() not in SEM_INTERESSE


def apertar_na_frente(janela, botao):
    try:
        janela.set_focus()
    except Exception as erro:
        print("  sem foco:", repr(erro)[:120])
    botao.click_input()


def botoes_da_janela(janela):
    import psutil
    processo, titulo = psutil.Process(janela.process_id()).name().lower(), janela.window_text()
    if processo not in PROCESSOS_NO_WINDOWS:
        return []
    if titulo.endswith("- Anki"):
        return [b for dentro in janela.children(control_type="Window") for b in botoes_da_janela(dentro)]
    filhos = janela.descendants(control_type="Button") + janela.descendants(control_type="CheckBox")
    return [("%s: %s" % (processo, titulo), b.window_text(), lambda b=b: apertar_na_frente(janela, b)) for b in filhos if serve_para_clicar(b)]


def tentar_ler(janela):
    try:
        return botoes_da_janela(janela)
    except Exception as erro:
        print("  janela ilegível:", repr(erro)[:160])
        return []


def botoes():
    if MAC:
        return [b for processo in PROCESSOS_NO_MAC for b in botoes_no_mac(processo)]
    from pywinauto import Desktop
    return [b for janela in Desktop(backend="uia").windows() for b in tentar_ler(janela)]


def responde():
    try:
        with urllib.request.urlopen("http://127.0.0.1:8766/health", timeout=2) as r:
            return r.read().decode("utf-8", "replace")
    except OSError:
        return ""


def o_sim_da_caixa(lista, marcados):
    por_nome = {botao.replace("&", ""): (janela, botao, apertar) for janela, botao, apertar in lista if (janela, botao) not in marcados}
    return next((por_nome[quer] for quer in SIM if quer in por_nome), None)


def apertar_sem_quebrar(apertar):
    try:
        print("   ", str(apertar() or "")[:160])
    except Exception as erro:
        print("  não apertei:", repr(erro)[:160])


class Caixas:
    def __init__(self, diario):
        self.diario = diario
        self.ultima, self.repetidas, self.marcados, self.quando = None, 0, set(), time.time()

    def responder(self, lista):
        escolha = o_sim_da_caixa(lista, self.marcados)
        if not escolha:
            self.diario.nota("caixa sem botão conhecido: %s" % [(j, b) for j, b, _ in lista][:8])
            return
        janela, botao, apertar = escolha
        caixa = (janela, tuple(b for _, b, _ in lista))
        self.repetidas = self.repetidas + 1 if caixa == self.ultima else 0
        self.ultima, self.quando = caixa, time.time()
        if self.repetidas == 0 or "msiexec" in janela:
            self.diario.toque("%s [%s]" % (botao, janela), onde="sistema")
        if botao.startswith("I accept"):
            self.marcados.add((janela, botao))
        apertar_sem_quebrar(apertar)

    def travou(self, parado):
        return self.repetidas > 6 or time.time() - self.quando > parado


def seguir(diario, ate, limite, parado=25):
    fim, caixas = time.time() + limite, Caixas(diario)
    while time.time() < fim and not caixas.travou(parado):
        if ate():
            return True
        lista = botoes()
        if lista:
            caixas.responder(lista)
        time.sleep(1.5)
    return bool(ate())


def anki_vivo():
    if MAC:
        return bool(rodar("pgrep", "-f", APP + "/Contents/MacOS"))
    return "anki.exe" in rodar("tasklist", "/FI", "IMAGENAME eq anki.exe").lower()


def fechar_o_anki():
    if MAC:
        rodar("osascript", "-e", 'tell application "Anki" to quit', limite=20)
        time.sleep(6)
        rodar("pkill", "-TERM", "-f", APP + "/Contents/MacOS")
    else:
        rodar("taskkill", "/IM", "anki.exe")
        time.sleep(8)
        rodar("taskkill", "/F", "/T", "/IM", "anki.exe")
    for _ in range(40):
        if not anki_vivo():
            return
        time.sleep(1)
    print("  o Anki não fechou")


def achar_o_anki():
    if MAC:
        return APP if os.path.exists(APP) else ""
    raizes = (os.path.join(os.environ["LOCALAPPDATA"], "Programs"), os.environ["ProgramFiles"], os.environ["ProgramFiles(x86)"])
    return next((achado for raiz in raizes for achado in glob.iglob(os.path.join(glob.escape(raiz), "**", "anki.exe"), recursive=True)), "")


def abrir(caminho):
    if MAC:
        print("  open:", rodar("open", caminho))
        return
    try:
        os.startfile(caminho)
    except OSError as erro:
        print("  O WINDOWS NÃO SABE ABRIR:", erro)
        subprocess.Popen([achar_o_anki(), caminho])


def marcar_como_baixado(caminho):
    if MAC:
        rodar("xattr", "-w", "com.apple.quarantine", "0083;%x;Google Chrome;11111111-2222-3333-4444-555555555555" % int(time.time()), caminho)
        return
    with open(caminho + ":Zone.Identifier", "w") as fluxo:
        fluxo.write("[ZoneTransfer]\r\nZoneId=3\r\n")


def volume_do_anki():
    return os.path.dirname(next(glob.iglob("/Volumes/*/Anki.app"), ""))


def arrastar_do_dmg(diario, instalador):
    seguir(diario, volume_do_anki, 120, parado=90)
    time.sleep(3)
    diario.toque("Arrastar o Anki para Aplicativos", onde="sistema", tipo="arraste")
    origem = volume_do_anki() + "/Anki.app"
    print("  Finder:", rodar("osascript", "-e", 'tell application "Finder" to duplicate (POSIX file "%s" as alias) to (path to applications folder)' % origem, limite=180)[:200])
    if not os.path.exists(APP):
        diario.nota("o Finder não copiou; usei cópia comum")
        rodar("cp", "-R", origem, "/Applications/", limite=180)
        marcar_como_baixado(APP)
    print("  Gatekeeper:", rodar("spctl", "--status"), "|", rodar("spctl", "-a", "-vv", APP), "|", rodar("xattr", "-p", "com.apple.quarantine", APP))


def instalar(diario, instalador):
    abrir(instalador)
    if MAC:
        arrastar_do_dmg(diario, instalador)
    else:
        seguir(diario, lambda: bool(achar_o_anki()) and not botoes(), 420, parado=60)
    return achar_o_anki()


TEXTOS_NO_MAC = '''
tell application "System Events"
  set saida to ""
  repeat with p in (processes whose name is "Anki" or name is "anki" or name is "python3.13")
    repeat with j in windows of p
      repeat with t in (entire contents of j)
        try
          if role of t is "AXStaticText" then set saida to saida & (value of t) & linefeed
        end try
      end repeat
    end repeat
  end repeat
  return saida
end tell
'''


def textos_do_windows():
    import psutil
    from pywinauto import Desktop
    janelas = [j for j in Desktop(backend="uia").windows() if psutil.Process(j.process_id()).name().lower() == "anki.exe"]
    return "\n".join(t.window_text() for j in janelas for t in j.descendants(control_type="Text"))


def ler_o_codigo(limite=60):
    fim = time.time() + limite
    while time.time() < fim:
        achado = FORMA_DO_CODIGO.search(rodar("osascript", "-e", TEXTOS_NO_MAC, limite=40) if MAC else textos_do_windows())
        if achado:
            return achado.group(0)
        time.sleep(1)
    return ""
