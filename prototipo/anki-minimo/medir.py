import base64
import glob
import hashlib
import hmac
import json
import os
import pickle
import secrets
import shutil
import sqlite3
import subprocess
import sys
import time
import urllib.request
import zipfile

if os.environ.get("GITHUB_ACTIONS") != "true" or os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted":
    sys.exit("só nas máquinas do GitHub")
sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
MAC = sys.platform == "darwin"
INSTALADOR, CONEXAO, SAIDAS = map(os.path.abspath, sys.argv[1:4])
BASE = os.path.expanduser("~/Library/Application Support/Anki2") if MAC else os.path.join(os.environ["APPDATA"], "Anki2")
APP = "/Applications/Anki.app"
SEM_INTERESSE = ("Minimize", "Maximize", "Close", "")
PROCESSOS_NO_WINDOWS = ("msiexec.exe", "anki.exe", "consent.exe", "openwith.exe")
PROCESSOS_NO_MAC = ("CoreServicesUIAgent", "Anki", "anki", "python3.13")
SIM = ["I accept the terms in the License Agreement", "Agree", "Open", "Yes", "Sim", "OK", "Next", "Install", "Finish", "Close"]
CLIQUES = []
NAVEGADOR = "11111111-2222-4333-8444-555555555555"
SEGREDO = secrets.token_bytes(32)
ORIGEM = "chrome-extension://ohpoogiccjmdgilgegholdidgfhjkadf"
RESUMO = {}


def rodar(*comando, limite=60):
    try:
        r = subprocess.run(comando, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=limite)
        return (r.stdout + r.stderr).strip()
    except subprocess.TimeoutExpired:
        return "(passou de %d s)" % limite


def foto(nome):
    caminho = os.path.join(SAIDAS, nome + ".png")
    if MAC:
        rodar("screencapture", "-x", caminho)
    else:
        from PIL import ImageGrab
        ImageGrab.grab(all_screens=True).save(caminho)


def clique(o_que, onde="pessoa"):
    CLIQUES.append(o_que)
    n = "%02d" % len(CLIQUES)
    print("  clique %s: %s" % (n, o_que))
    foto("%s-%s" % (ROTA, n))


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


def botoes_da_janela(janela):
    import psutil
    processo, titulo = psutil.Process(janela.process_id()).name().lower(), janela.window_text()
    if processo not in PROCESSOS_NO_WINDOWS:
        return []
    if titulo.endswith("- Anki"):
        return [b for dentro in janela.children(control_type="Window") for b in botoes_da_janela(dentro)]
    filhos = janela.descendants(control_type="Button") + janela.descendants(control_type="CheckBox")
    return [("%s: %s" % (processo, titulo), b.window_text(), b.click_input) for b in filhos if serve_para_clicar(b)]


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
    def __init__(self):
        self.ultima, self.repetidas, self.marcados, self.quando = None, 0, set(), time.time()

    def responder(self, lista):
        escolha = o_sim_da_caixa(lista, self.marcados)
        if not escolha:
            print("  caixa sem botão conhecido:", [(j, b) for j, b, _ in lista][:8])
            return
        janela, botao, apertar = escolha
        caixa = (janela, tuple(b for _, b, _ in lista))
        self.repetidas = self.repetidas + 1 if caixa == self.ultima else 0
        self.ultima, self.quando = caixa, time.time()
        if self.repetidas == 0 or "msiexec" in janela:
            clique("%s [%s]" % (botao, janela))
        if botao.startswith("I accept"):
            self.marcados.add((janela, botao))
        apertar_sem_quebrar(apertar)

    def travou(self, parado):
        return self.repetidas > 6 or time.time() - self.quando > parado


def por_o_navegador_no_pacote():
    linha = {"cliente": NAVEGADOR, "segredo": base64.b64encode(SEGREDO).decode("ascii"), "nome": "Chrome", "criadoEm": "2026-12-25T00:00:00Z"}
    with zipfile.ZipFile(CONEXAO, "a") as pacote:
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


def seguir(ate, limite, parado=25):
    fim, caixas = time.time() + limite, Caixas()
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


def sem_caixa(a, b):
    return (a.lower() > b.lower()) - (a.lower() < b.lower())


def baralhos():
    copia = os.path.join(SAIDAS, "copia.anki2")
    arquivo = next(glob.iglob(os.path.join(glob.escape(BASE), "*", "collection.anki2")), "")
    if not arquivo:
        return None, []
    shutil.copy(arquivo, copia)
    banco = sqlite3.connect(copia)
    banco.create_collation("unicase", sem_caixa)
    nomes = [n for (n,) in banco.execute("select name from decks")]
    banco.close()
    os.remove(copia)
    return os.path.basename(os.path.dirname(arquivo)), nomes


def fechar_a_conta(rota):
    saude = responde()
    pareada = ja_nasceu_pareada()
    foto(rota + "-fim")
    time.sleep(8)
    fechar_o_anki()
    perfil, nomes = baralhos()
    complementos = [os.path.basename(c) for c in glob.glob(os.path.join(glob.escape(BASE), "addons21", "*"))]
    RESUMO[rota] = {"conexao_respondeu": bool(saude), "pareada_sem_codigo": pareada, "cliques": list(CLIQUES), "quantos": len(CLIQUES), "perfil": perfil, "baralhos": nomes, "complementos": complementos, "saude": saude[:300], "segundos": round(time.time() - INICIO)}
    print(json.dumps(RESUMO[rota], ensure_ascii=False, indent=1))


def comecar(rota):
    global ROTA, INICIO
    ROTA, INICIO = rota, time.time()
    CLIQUES.clear()
    print("\n######## " + rota)


def marcar_como_baixado(caminho):
    if MAC:
        rodar("xattr", "-w", "com.apple.quarantine", "0083;%x;Google Chrome;11111111-2222-3333-4444-555555555555" % int(time.time()), caminho)
    else:
        with open(caminho + ":Zone.Identifier", "w") as fluxo:
            fluxo.write("[ZoneTransfer]\r\nZoneId=3\r\n")


def instalar_pela_tela():
    clique("Abrir o instalador que o navegador baixou")
    abrir(INSTALADOR)
    if MAC:
        arrastar_do_dmg()
    else:
        seguir(lambda: bool(achar_o_anki()) and not botoes(), 420, parado=60)


def volume_do_anki():
    return os.path.dirname(next(glob.iglob("/Volumes/*/Anki.app"), ""))


def arrastar_do_dmg():
    print("  licença no DMG:", [l for l in rodar("hdiutil", "imageinfo", INSTALADOR).splitlines() if "License" in l])
    seguir(volume_do_anki, 120, parado=90)
    time.sleep(3)
    print("  volume:", volume_do_anki(), )
    clique("Arrastar o Anki para Aplicativos")
    print("  Finder:", rodar("osascript", "-e", 'tell application "Finder" to duplicate (POSIX file "%s/Anki.app" as alias) to (path to applications folder)' % volume_do_anki(), limite=180)[:200])
    if not os.path.exists(APP):
        print("  o Finder não copiou; cópia comum:", rodar("cp", "-R", volume_do_anki() + "/Anki.app", "/Applications/", limite=180))
        rodar("xattr", "-w", "com.apple.quarantine", "0083;%x;Google Chrome;11111111-2222-3333-4444-555555555555" % int(time.time()), APP)
    print("  quarentena no app:", rodar("xattr", "-p", "com.apple.quarantine", APP), "| Gatekeeper:", rodar("spctl", "--status"), "|", rodar("spctl", "-a", "-vv", APP))


def ligar_pelo_arquivo():
    clique("Abrir o perpetualminer.ankiaddon que o navegador baixou")
    abrir(CONEXAO)
    if not seguir(responde, 300, parado=150) and not responde():
        print("  a Conexão não subiu sem reiniciar; reiniciando")
        clique("Fechar o Anki")
        fechar_o_anki()
        clique("Abrir o Anki de novo")
        abrir(achar_o_anki())
        seguir(responde, 180, parado=90)
    return responde()


def rota_sem_anki():
    comecar("sem-anki")
    if achar_o_anki() or os.path.exists(BASE):
        sys.exit("a máquina já tinha Anki")
    clique("Botão da página: baixa o Anki e o arquivo da Conexão")
    instalar_pela_tela()
    print("  Anki em", achar_o_anki() or "LUGAR NENHUM")
    ligar_pelo_arquivo()
    fechar_a_conta("sem-anki")


def tirar_o_complemento():
    shutil.rmtree(os.path.join(BASE, "addons21"), ignore_errors=True)


def rota_com_anki(aberto):
    comecar("com-anki-" + ("aberto" if aberto else "fechado"))
    tirar_o_complemento()
    if aberto:
        abrir(achar_o_anki())
        time.sleep(30)
        print("  Anki aberto:", anki_vivo(), "Conexão:", bool(responde()))
    clique("Botão da página: baixa o arquivo da Conexão")
    ligar_pelo_arquivo()
    fechar_a_conta(ROTA)


def reinstalar_sem_tela():
    if not MAC:
        print("  desinstalar:", rodar("msiexec", "/x", INSTALADOR, "/qn", "/norestart", limite=300))
        print("  instalar sem tela:", subprocess.run(["msiexec", "/i", INSTALADOR, "/qn", "/norestart"], timeout=400).returncode)
        return
    shutil.rmtree(APP)
    ponto = os.path.join(SAIDAS, "..", "ponto")
    os.makedirs(ponto, exist_ok=True)
    subprocess.run('yes | hdiutil attach -nobrowse -readonly -mountpoint "%s" "%s" > /dev/null' % (ponto, INSTALADOR), shell=True)
    rodar("cp", "-R", os.path.join(ponto, "Anki.app"), "/Applications/", limite=180)
    rodar("hdiutil", "detach", ponto)
    rodar("xattr", "-dr", "com.apple.quarantine", APP)


def deixar_o_anki_configurado():
    shutil.rmtree(BASE, ignore_errors=True)
    with zipfile.ZipFile(CONEXAO) as pacote:
        pacote.extractall(os.path.join(BASE, "addons21", "perpetualminer"))
    meta = {"ver": 0, "updates": False, "created": int(time.time()), "id": 1, "lastMsg": 0, "suppressUpdate": True, "firstRun": False, "defaultLang": "pt_BR"}
    banco = sqlite3.connect(os.path.join(BASE, "prefs21.db"))
    banco.execute("create table profiles (name text primary key collate nocase, data blob not null)")
    banco.execute("insert into profiles values ('_global', ?)", (pickle.dumps(meta, protocol=4),))
    banco.commit()
    banco.close()


def rota_do_ajudante():
    comecar("ajudante")
    reinstalar_sem_tela()
    deixar_o_anki_configurado()
    abrir(achar_o_anki())
    seguir(responde, 180, parado=120)
    fechar_a_conta("ajudante")


def msi():
    texto = rodar("powershell", "-NoProfile", "-Command", "$i=New-Object -ComObject WindowsInstaller.Installer;$s=$i.GetType().InvokeMember('SummaryInformation','GetProperty',$null,$i,@('%s',0));"
                  "'palavra='+$s.GetType().InvokeMember('Property','GetProperty',$null,$s,@(15));$d=$i.GetType().InvokeMember('OpenDatabase','InvokeMethod',$null,$i,@('%s',0));"
                  "$v=$d.GetType().InvokeMember('OpenView','InvokeMethod',$null,$d,@('SELECT `Property`,`Value` FROM `Property`'));$v.GetType().InvokeMember('Execute','InvokeMethod',$null,$v,$null);"
                  "while($r=$v.GetType().InvokeMember('Fetch','InvokeMethod',$null,$v,$null)){$n=$r.GetType().InvokeMember('StringData','GetProperty',$null,$r,@(1));if($n -match 'ALLUSERS|PERUSER|WIXUI'){$n+'='+$r.GetType().InvokeMember('StringData','GetProperty',$null,$r,@(2))}}" % (INSTALADOR, INSTALADOR))
    print("MSI (palavra com o bit 8 = não pede administrador):", texto)
    print("Assinatura:", rodar("powershell", "-NoProfile", "-Command", "(Get-AuthenticodeSignature '%s') | Format-List Status,@{n='Quem';e={$_.SignerCertificate.Subject}}" % INSTALADOR))


def tentar(nome, rota):
    try:
        rota()
    except Exception as erro:
        print("ROTA QUEBROU", nome, repr(erro))
        foto("quebrou-" + nome)
        RESUMO["quebrou-" + nome] = {"erro": repr(erro)}
        fechar_o_anki()


def principal():
    os.makedirs(SAIDAS, exist_ok=True)
    marcar_como_baixado(INSTALADOR)
    por_o_navegador_no_pacote()
    marcar_como_baixado(CONEXAO)
    if not MAC:
        msi()
    tentar("sem-anki", rota_sem_anki)
    tentar("aberto", lambda: rota_com_anki(True))
    tentar("fechado", lambda: rota_com_anki(False))
    tentar("ajudante", rota_do_ajudante)
    with open(os.path.join(SAIDAS, "resumo.json"), "w", encoding="utf-8") as arquivo:
        json.dump(RESUMO, arquivo, ensure_ascii=False, indent=1)
    return all(r.get("pareada_sem_codigo") for r in RESUMO.values())


ROTA, INICIO = "inicio", time.time()
sys.exit(0 if principal() else 1)
