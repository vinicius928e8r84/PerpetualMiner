"""PROTÓTIPO, só nas máquinas do GitHub: mede a janelinha de Permitir e quem fica na frente enquanto o Anki abre.

  python medir.py janela <python que roda a janelinha> <pasta das saídas>
  python medir.py foco <pasta das saídas>
"""
import ctypes
import os
import shutil
import subprocess
import sys
import time

AQUI = os.path.dirname(os.path.abspath(__file__))
MAC = sys.platform == "darwin"
ANKI = os.path.join(AQUI, "..", "nas-maquinas", "anki.py")
RUIM = []
PELA_PONTE = "complemento que segura a janela"
if os.environ.get("RUNNER_ENVIRONMENT") != "github-hosted":
    sys.exit("só nas máquinas do GitHub")
sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)


def conferir(nome, bom, visto=""):
    print("%s %s%s" % ("ok    " if bom else "FALHOU", nome, " [%s]" % visto if visto != "" else ""))
    if not bom:
        RUIM.append(nome)


def saida(*comando):
    return subprocess.run(comando, capture_output=True, text=True, encoding="utf-8", errors="replace").stdout.strip()


def foto(caminho):
    if MAC:
        subprocess.run(["screencapture", "-x", caminho])
        return
    subprocess.run(["powershell", "-NoProfile", "-Command", "Add-Type -AssemblyName System.Windows.Forms,System.Drawing;$t=[Windows.Forms.SystemInformation]::VirtualScreen;"
                    "$b=New-Object Drawing.Bitmap $t.Width,$t.Height;$g=[Drawing.Graphics]::FromImage($b);$g.CopyFromScreen($t.X,$t.Y,0,0,$b.Size);$b.Save('%s')" % caminho.replace("'", "''")])


def na_frente():
    if MAC:
        return saida("lsappinfo", "info", "-only", "name", saida("lsappinfo", "front")).split("=")[-1].strip('"')
    usuario, pid = ctypes.WinDLL("user32"), ctypes.c_ulong()
    usuario.GetForegroundWindow.restype = ctypes.c_void_p
    janela = ctypes.c_void_p(usuario.GetForegroundWindow())
    usuario.GetWindowThreadProcessId(janela, ctypes.byref(pid))
    nucleo = ctypes.WinDLL("kernel32")
    nucleo.OpenProcess.restype = ctypes.c_void_p
    processo = ctypes.c_void_p(nucleo.OpenProcess(0x1000, False, pid.value))
    nome, tamanho = ctypes.create_unicode_buffer(1024), ctypes.c_ulong(1024)
    nucleo.QueryFullProcessImageNameW(processo, 0, nome, ctypes.byref(tamanho))
    nucleo.CloseHandle(processo)
    return os.path.basename(nome.value).lower() or "(ninguém)"


def por_o_editor_na_frente():
    if MAC:
        with open("/tmp/lendo.txt", "w") as arquivo:
            arquivo.write("a pessoa estava aqui")
        subprocess.run(["open", "-a", "TextEdit", "/tmp/lendo.txt"])
        editor = "TextEdit"
    else:
        subprocess.Popen([os.path.join(os.environ["SystemRoot"], "System32", "charmap.exe")])
        editor = "charmap.exe"
    for _ in range(100):
        if na_frente() == editor:
            time.sleep(2)
            return editor
        time.sleep(0.2)
    return editor


def janela_do_permitir():
    if MAC:
        return "Permitir" in saida("osascript", "-e", 'tell application "System Events" to tell process "osascript" to get name of buttons of window 1')
    usuario = ctypes.WinDLL("user32")
    usuario.FindWindowW.restype = ctypes.c_void_p
    return usuario.FindWindowW(None, ctypes.c_wchar_p("Conexão com o Anki"))


def clicar(botao):
    if MAC:
        r = subprocess.run(["osascript", "-e", 'tell application "System Events" to tell process "osascript" to click button "%s" of window 1' % botao], capture_output=True, text=True)
        if r.returncode:
            print("       clique:", r.stderr.strip())
        return
    numero = {"Permitir": 101, "Não permitir": 102}[botao]
    ctypes.WinDLL("user32").SendMessageW(ctypes.c_void_p(janela_do_permitir()), 0x0400 + 102, ctypes.c_size_t(numero), ctypes.c_ssize_t(0))


def tecla_enter():
    if MAC:
        subprocess.run(["osascript", "-e", 'tell application "System Events" to key code 36'])
    else:
        usuario = ctypes.WinDLL("user32")
        for solta in (0, 2):
            usuario.keybd_event(0x0D, 0, solta, 0)


def janela(python, pasta):
    for nome, agir, vence, espera in (
        ("clicar em Permitir", lambda: clicar("Permitir"), 60, "permitir"),
        ("clicar em Não permitir", lambda: clicar("Não permitir"), 60, "nao"),
        ("apertar Enter sem ler", tecla_enter, 60, "nao"),
        ("não responder", lambda: None, 6, "venceu"),
    ):
        editor = por_o_editor_na_frente()
        resposta = os.path.join(pasta, "resposta.txt")
        if os.path.exists(resposta):
            os.remove(resposta)
        inicio = time.time()
        processo = subprocess.Popen([python, "-I", "-S", os.path.join(AQUI, "permitir.py"), "Chrome", str(vence), resposta])
        while time.time() - inicio < 15 and not janela_do_permitir() and processo.poll() is None:
            time.sleep(0.1)
        apareceu = time.time() - inicio
        conferir("%s: a janelinha apareceu" % nome, bool(janela_do_permitir()), "%.1f s, sobre %s; na frente: %s" % (apareceu, editor, na_frente()))
        time.sleep(1)
        foto(os.path.join(pasta, "permitir-%s.png" % espera))
        agir()
        try:
            processo.wait(vence + 20)
        except subprocess.TimeoutExpired:
            processo.kill()
        visto = open(resposta, encoding="utf-8").read() if os.path.exists(resposta) else "(sem resposta)"
        conferir("%s: vale %s" % (nome, espera), visto == espera, visto)


def abrir_o_anki(jeito):
    if MAC and jeito == PELA_PONTE:
        return subprocess.Popen(["open", "-g", "--env", "PM_ABERTO_PELA_PONTE=1", "/Applications/Anki.app"])
    if MAC:
        return subprocess.Popen(["open", *{"comum": [], "-g": ["-g"], "-g -j": ["-g", "-j"]}[jeito], "/Applications/Anki.app"])
    como = subprocess.STARTUPINFO()
    como.dwFlags = subprocess.STARTF_USESHOWWINDOW
    como.wShowWindow = {"comum": 1, "minimizado sem ativar": 7, "escondido": 0, PELA_PONTE: 7}[jeito]
    return subprocess.Popen([os.path.join(os.environ["PASTA_DO_ANKI"], "anki.exe")], startupinfo=como, env={**os.environ, **({"PM_ABERTO_PELA_PONTE": "1"} if jeito == PELA_PONTE else {})})


def fechar_o_anki():
    if MAC:
        subprocess.run(["pkill", "-TERM", "-x", "-i", "anki"])
    else:
        subprocess.run(["taskkill", "/F", "/T", "/IM", "anki.exe"], capture_output=True)
        subprocess.run(["taskkill", "/F", "/IM", "pythonw.exe"], capture_output=True)
    subprocess.run([sys.executable, ANKI, "fechado"], check=True)
    time.sleep(3)


def foco(pasta):
    subprocess.run([sys.executable, ANKI, "preparar"], check=True)
    addons = os.path.expanduser("~/Library/Application Support/Anki2/addons21") if MAC else os.path.join(os.environ["APPDATA"], "Anki2", "addons21")
    os.makedirs(os.path.join(addons, "prova_sem_tela"))
    shutil.copy(os.path.join(AQUI, "sem_tela.py"), os.path.join(addons, "prova_sem_tela", "__init__.py"))
    abrir_o_anki("comum")
    subprocess.run([sys.executable, ANKI, "esperar"], check=True)
    time.sleep(20)
    fechar_o_anki()
    for jeito in ("comum", *(("-g", "-g -j") if MAC else ("minimizado sem ativar", "escondido")), PELA_PONTE):
        editor = por_o_editor_na_frente()
        conferir("%s: o editor começou na frente" % jeito, na_frente() == editor, na_frente())
        abrir_o_anki(jeito)
        espera = subprocess.Popen([sys.executable, ANKI, "esperar"])
        inicio, passagem, fim = time.time(), [], None
        while fim is None or time.time() < fim:
            agora = na_frente()
            if not passagem or passagem[-1][1] != agora:
                passagem.append(("%.1f s" % (time.time() - inicio), agora))
            if fim is None and espera.poll() is not None:
                fim = time.time() + 15
            time.sleep(0.05)
        roubou = any(quem != editor for _, quem in passagem)
        foto(os.path.join(pasta, "anki-%s.png" % jeito.replace(" ", "")))
        if jeito == "comum":
            conferir("comum: a medição enxerga o Anki tomando a frente", roubou, passagem)
        elif jeito == PELA_PONTE:
            conferir("%s: ninguém tomou a frente" % jeito, not roubou, passagem)
            abrir_o_anki("comum")
            for _ in range(150):
                if na_frente().lower().startswith("anki"):
                    break
                time.sleep(0.2)
            time.sleep(3)
            conferir("%s: a pessoa abre o Anki e ele aparece" % jeito, na_frente().lower().startswith("anki"), na_frente())
            foto(os.path.join(pasta, "anki-pela-pessoa.png"))
        else:
            print("%s Anki aberto com %s: %s" % ("ROUBOU" if roubou else "ok    ", jeito, passagem))
        fechar_o_anki()


{"janela": janela, "foco": foco}[sys.argv[1]](*sys.argv[2:])
sys.exit(bool(RUIM))
