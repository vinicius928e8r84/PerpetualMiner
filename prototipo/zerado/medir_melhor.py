import os
import shutil
import subprocess
import sys
import tempfile
import time

from playwright.sync_api import sync_playwright

import conexao_no_mac
import maquina
import pareada
from diario import Diario

AQUI = os.path.dirname(os.path.abspath(__file__))
DONOS_DO_CHROME = ("chrome", "chromium")
PERMITIR = ("Allow", "Permitir")
JANELA_NO_MAC = '''
tell application "System Events"
  repeat with p in (processes whose name is "Google Chrome for Testing" or name is "Chromium")
    repeat with j in windows of p
      if name of j contains "pm-" then
        set {x, y} to position of j
        set {l, a} to size of j
        return (name of j) & "|" & (x + l - 40) & "|" & (y + a - 60)
      end if
    end repeat
  end repeat
end tell
'''


def montar_a_extensao():
    pasta = os.path.join(tempfile.mkdtemp(prefix="pm-melhor-"), "extensao")
    shutil.copytree(os.path.join(AQUI, "melhor"), pasta)
    conexao = os.path.join(pasta, "perpetualminer.ankiaddon")
    shutil.copy(os.path.join(AQUI, "..", "..", "conexao", "perpetualminer.ankiaddon"), conexao)
    pareada.por_o_navegador_no_pacote(conexao)
    return pasta


def abrir_o_chrome(extensao):
    with sync_playwright() as p:
        programa = p.chromium.executable_path
    return subprocess.Popen([programa, "--user-data-dir=" + tempfile.mkdtemp(prefix="pm-perfil-"), "--no-first-run", "--no-default-browser-check",
                             "--disable-extensions-except=" + extensao, "--load-extension=" + extensao, "--window-size=900,600", "--window-position=0,0"])


def janelas_do_chrome():
    from pywinauto import Desktop
    return [j for j in Desktop(backend="uia").windows() if "pm-" in j.window_text()]


def titulo():
    if maquina.MAC:
        return maquina.rodar("osascript", "-e", JANELA_NO_MAC).split("|")[0]
    return next((j.window_text() for j in janelas_do_chrome()), "")


def fase():
    return titulo().partition("pm-")[2].split(" - ")[0].strip()


def tocar_na_tela(diario, texto):
    diario.toque(texto)
    if not maquina.MAC:
        janela = janelas_do_chrome()[0]
        janela.set_focus()
        janela.click_input()
        return
    nome, x, y = maquina.rodar("osascript", "-e", JANELA_NO_MAC).split("|")
    import rato
    print("  toque em", nome, rato.clicar(float(x), float(y)))


def tocar_ate_atender(diario, texto):
    antes = fase()
    tocar_na_tela(diario, texto)
    time.sleep(4)
    if fase() == antes:
        tocar_na_tela(diario, texto + ", de novo: o primeiro toque só trouxe o Chrome para a frente")


def botoes_do_chrome():
    if maquina.MAC:
        import rato
        return rato.permitir_na_pergunta(DONOS_DO_CHROME)
    return [("Chrome", b.window_text(), b.click_input) for j in janelas_do_chrome() for b in j.descendants(control_type="Button")]


def permitir_no_chrome(diario):
    time.sleep(2)
    for _ in range(15):
        achado = next((b for b in botoes_do_chrome() if b[1] in PERMITIR), None)
        if achado:
            diario.toque("%s, na pergunta do Chrome" % achado[1])
            achado[2]()
            return
        time.sleep(1)
    diario.nota("Não achei a pergunta de permissão do Chrome: %s" % [b[1] for b in botoes_do_chrome()][:20])


def esperar_a_fase(diario, quer, limite):
    desde, atual = time.time(), fase()
    while atual != quer and time.time() - desde < limite:
        if atual.startswith("erro"):
            break
        time.sleep(1)
        atual = fase()
    diario.espera("Tela em: " + atual, desde)
    if atual != quer:
        raise RuntimeError("esperava %s e a tela ficou em %s" % (quer, atual))


def instalar_pelo_nosso_botao(diario):
    tocar_na_tela(diario, "Abrir o instalador do Anki, no nosso botão")
    desde = time.time()
    if maquina.MAC:
        maquina.arrastar_do_dmg(diario)
    else:
        maquina.seguir(diario, lambda: bool(maquina.achar_o_anki()) and not maquina.botoes(), 420, parado=60)
    diario.espera("Do instalador até o Anki instalado", desde)
    if not maquina.achar_o_anki():
        raise RuntimeError("o Anki não foi instalado")


def percorrer(diario):
    esperar_a_fase(diario, "guardar", 60)
    tocar_na_tela(diario, "Guardar no Anki")
    permitir_no_chrome(diario)
    esperar_a_fase(diario, "abrir", 300)
    instalar_pelo_nosso_botao(diario)
    esperar_a_fase(diario, "ligar", 30)
    tocar_ate_atender(diario, "Ligar o PerpetualMiner, no nosso botão")
    if maquina.MAC:
        conexao_no_mac.terminar(diario, lambda: tocar_ate_atender(diario, "Ligar de novo, no nosso botão"))
    else:
        maquina.seguir(diario, maquina.responde, 300, parado=150)
    esperar_a_fase(diario, "conectado", 30)
    return pareada.ja_nasceu_pareada()


def principal(saidas):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
    if maquina.achar_o_anki() or os.path.exists(maquina.BASE):
        sys.exit("a máquina já tinha Anki")
    diario, conectado = Diario(saidas, maquina.foto), False
    chrome = abrir_o_chrome(montar_a_extensao())
    try:
        conectado = percorrer(diario)
    except Exception as erro:
        diario.travou("Parou aqui: " + repr(erro)[:400])
    diario.resumo(entrada="melhorado", sistema=sys.platform, conectado=conectado)
    chrome.kill()
    return conectado


sys.exit(0 if principal(os.path.abspath(sys.argv[1])) else 1)
