import os
import re
import time

import psutil
from PIL import ImageGrab
from pywinauto import Desktop, mouse
from pywinauto.keyboard import send_keys

from anki_real import SAIDA, diga


def foto(nome):
    os.makedirs(SAIDA, exist_ok=True)
    try:
        ImageGrab.grab(all_screens=True).save(os.path.join(SAIDA, nome + ".png"))
    except OSError as erro:
        diga("sem foto da tela", nome, erro)


def processo(janela):
    try:
        return psutil.Process(janela.process_id()).name().lower()
    except psutil.Error:
        return ""


def janelas(programa):
    return [j for j in Desktop(backend="uia").windows() if processo(j).startswith(programa)]


def dentro(programa, tipos):
    for janela in janelas(programa):
        try:
            for peca in janela.descendants():
                if peca.element_info.control_type in tipos:
                    yield janela, peca
        except Exception as erro:
            diga("janela mudou enquanto era lida:", repr(erro)[:160])


def ler(programa="anki"):
    tipos = ("Window", "Text", "Button", "List")
    titulos = [(j.element_info.control_type, j.window_text()) for j in janelas(programa)]
    return titulos + [(p.element_info.control_type, p.window_text()) for _, p in dentro(programa, tipos) if p.window_text()]


def achar(programa, nomes, tipos=("Button",)):
    for janela, peca in dentro(programa, tipos):
        if peca.window_text().replace("&", "") in nomes and peca.is_visible():
            return janela, peca
    return None


def clicar(programa, nomes, limite=20):
    fim = time.time() + limite
    while time.time() < fim:
        achado = achar(programa, nomes)
        if achado:
            janela, peca = achado
            nome = peca.window_text()
            janela.set_focus()
            time.sleep(0.4)
            peca.click_input()
            diga("clique do mouse em", repr(nome), "no", programa)
            return nome
        time.sleep(0.5)
    diga("não achei", nomes, "em", programa, ler(programa)[:60])
    return None


def esperar(programa, condicao, limite=60):
    fim = time.time() + limite
    while time.time() < fim:
        lido = ler(programa)
        if condicao(lido):
            return lido
        time.sleep(0.7)
    return None


def codigo_na_tela(lido):
    achado = re.search(r"\b[A-Z0-9]{3}-[A-Z0-9]{3}\b", " ".join(texto for _, texto in lido))
    return achado.group(0) if achado else None


def escolher_o_idioma(nome):
    janela = janelas("anki")[0]
    janela.set_focus()
    canto = janela.rectangle()
    clicar_no_ponto(canto.left + 100, canto.top + 150)
    time.sleep(1)
    send_keys(nome, with_spaces=True, pause=0.02)
    time.sleep(0.7)
    return nome


def focar(programa):
    janela = janelas(programa)[0]
    janela.set_focus()
    time.sleep(0.5)
    return janela.window_text()


def teclar(teclas):
    send_keys(teclas)


def clicar_no_ponto(x, y):
    mouse.click(button="left", coords=(int(x), int(y)))


def titulos():
    return [(processo(j), j.window_text()) for j in Desktop(backend="uia").windows()]


def permissoes():
    return "o Windows não pede"


def dono_do_ponto(x, y):
    return processo(Desktop(backend="uia").from_point(int(x), int(y)))


def na_escala_do_clique(ponto, razao):
    return [x * razao for x in ponto]


def enderecos():
    achados = []
    for programa in ("msedge", "chrome"):
        achados += [p.get_value() for _, p in dentro(programa, ("Edit",)) if "fotos.exemplo" in (p.get_value() or "")]
    return achados


def preparar_o_clique_no_autor():
    import winreg
    with winreg.CreateKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Policies\Microsoft\Edge") as chave:
        winreg.SetValueEx(chave, "HideFirstRunExperience", 0, winreg.REG_DWORD, 1)
    for janela in janelas("chrome"):
        janela.minimize()


def fechar_o_navegador_do_autor():
    pass
