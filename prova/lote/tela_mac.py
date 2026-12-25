import os
import re
import subprocess
import time

import ApplicationServices as AS
import psutil
import Quartz

from anki_real import SAIDA, diga

TIPOS = {"AXWindow": "Window", "AXSheet": "Window", "AXDialog": "Window", "AXStaticText": "Text", "AXButton": "Button", "AXList": "List",
         "AXTable": "List", "AXOutline": "List", "AXTextField": "Edit", "AXComboBox": "Edit", "AXTextArea": "Edit"}
MODIFICADORES = {"^": (59, Quartz.kCGEventFlagMaskControl), "%": (58, Quartz.kCGEventFlagMaskAlternate), "+": (56, Quartz.kCGEventFlagMaskShift)}
TECLAS = {"s": 1}
NAVEGADORES = ("safari", "chrome")


def _janelas_do_sistema():
    return Quartz.CGWindowListCopyWindowInfo(Quartz.kCGWindowListOptionOnScreenOnly | Quartz.kCGWindowListExcludeDesktopElements, Quartz.kCGNullWindowID) or []


def permissoes():
    return {"acessibilidade": bool(AS.AXIsProcessTrusted()), "teclas e mouse": bool(Quartz.CGPreflightPostEventAccess()),
            "foto da tela": bool(Quartz.CGPreflightScreenCaptureAccess()), "telas": [tuple(map(tuple, Quartz.CGDisplayBounds(Quartz.CGMainDisplayID())))]}


def foto(nome):
    os.makedirs(SAIDA, exist_ok=True)
    nome = re.sub(r"[^\w.-]+", "-", nome)
    r = subprocess.run(["screencapture", "-x", os.path.join(SAIDA, nome + ".png")], capture_output=True, text=True)
    if r.returncode:
        diga("sem foto da tela", nome, r.stderr)
    with open(os.path.join(SAIDA, "janelas.log"), "a", encoding="utf-8") as arquivo:
        arquivo.write("%s %r\n" % (nome, titulos()))


def _do_programa(pid, dono):
    try:
        caminho = psutil.Process(pid).exe()
    except psutil.Error:
        caminho = ""
    nome = dono.lower().replace("google ", "")
    return "anki" if "/Anki.app/" in caminho or "AnkiProgramFiles" in caminho else nome


def titulos():
    return [(_do_programa(j["kCGWindowOwnerPID"], j.get("kCGWindowOwnerName", "")), j.get("kCGWindowName") or "") for j in _janelas_do_sistema() if j.get("kCGWindowLayer", 0) < 20]


def _atributo(elemento, nome):
    erro, valor = AS.AXUIElementCopyAttributeValue(elemento, nome, None)
    return None if erro else valor


class Peca:
    def __init__(self, elemento):
        self.elemento = elemento
        self.papel = _atributo(elemento, "AXRole")
        self.tipo = TIPOS.get(self.papel, self.papel)

    def texto(self):
        ordem = ("AXValue", "AXTitle", "AXDescription") if self.tipo in ("Text", "Edit") else ("AXTitle", "AXDescription")
        return next((v for v in (_atributo(self.elemento, nome) for nome in ordem) if isinstance(v, str) and v), "")

    def filhos(self):
        return [Peca(x) for x in _atributo(self.elemento, "AXChildren") or []]

    def canto_e_tamanho(self):
        _, ponto = AS.AXValueGetValue(_atributo(self.elemento, "AXPosition"), AS.kAXValueCGPointType, None)
        _, tamanho = AS.AXValueGetValue(_atributo(self.elemento, "AXSize"), AS.kAXValueCGSizeType, None)
        return ponto.x, ponto.y, tamanho.width, tamanho.height

    def meio(self):
        x, y, largura, altura = self.canto_e_tamanho()
        return x + largura / 2, y + altura / 2


def _pids(programa):
    achados = {j["kCGWindowOwnerPID"] for j in _janelas_do_sistema() if _do_programa(j["kCGWindowOwnerPID"], j.get("kCGWindowOwnerName", "")).startswith(programa)}
    return sorted(achados)


def janelas(programa):
    return [Peca(j) for pid in _pids(programa) for j in _atributo(AS.AXUIElementCreateApplication(pid), "AXWindows") or []]


def _descer(peca, fundo=0):
    for filho in peca.filhos():
        yield filho
        if filho.papel != "AXWebArea" and fundo < 25:
            yield from _descer(filho, fundo + 1)


def dentro(programa, tipos):
    for janela in janelas(programa):
        for peca in _descer(janela):
            if peca.tipo in tipos:
                yield janela, peca


def ler(programa="anki"):
    titulos_das_janelas = [(j.tipo, j.texto()) for j in janelas(programa)]
    return titulos_das_janelas + [(p.tipo, t) for _, p in dentro(programa, ("Window", "Text", "Button", "List")) for t in [p.texto()] if t]


def _tem(janela, trecho):
    return not trecho or any(trecho in p.texto() for p in _descer(janela) if p.tipo == "Text")


def achar(programa, nomes, com=None):
    return next(((j, p) for j, p in dentro(programa, ("Button",)) if p.texto().replace("&", "") in nomes and _tem(j, com)), None)


def _para_a_frente(janela):
    _, pid = AS.AXUIElementGetPid(janela.elemento, None)
    AS.AXUIElementSetAttributeValue(janela.elemento, "AXMinimized", False)
    AS.AXUIElementSetAttributeValue(AS.AXUIElementCreateApplication(pid), "AXFrontmost", True)
    AS.AXUIElementPerformAction(janela.elemento, "AXRaise")


def clicar(programa, nomes, limite=20, com=None):
    fim = time.time() + limite
    while time.time() < fim:
        achado = achar(programa, nomes, com)
        if achado:
            janela, peca = achado
            nome = peca.texto()
            _para_a_frente(janela)
            time.sleep(0.5)
            clicar_no_ponto(*peca.meio())
            diga("clique do mouse em", repr(nome), "no", programa)
            return nome
        time.sleep(0.5)
    diga("não achei", nomes, "em", programa, ler(programa)[:60], "na tela:", titulos())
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
    _para_a_frente(janela)
    x, y, _, _ = janela.canto_e_tamanho()
    clicar_no_ponto(x + 100, y + 150)
    time.sleep(1)
    for letra in nome:
        _tecla(0, 0, letra)
        time.sleep(0.02)
    time.sleep(0.7)
    return nome


def focar(programa):
    janela = janelas(programa)[0]
    _para_a_frente(janela)
    time.sleep(0.7)
    return janela.texto()


def _tecla(codigo, marcas, letra=None):
    for desce in (True, False):
        evento = Quartz.CGEventCreateKeyboardEvent(None, codigo, desce)
        Quartz.CGEventSetFlags(evento, marcas)
        if letra:
            Quartz.CGEventKeyboardSetUnicodeString(evento, len(letra), letra)
        Quartz.CGEventPost(Quartz.kCGHIDEventTap, evento)
        time.sleep(0.02)


def teclar(teclas):
    presas = [MODIFICADORES[t] for t in teclas[:-1]]
    marcas = 0
    for codigo, marca in presas:
        marcas |= marca
        _modificador(codigo, True, marcas)
    _tecla(TECLAS[teclas[-1]], marcas)
    for codigo, marca in reversed(presas):
        marcas &= ~marca
        _modificador(codigo, False, marcas)


def _modificador(codigo, desce, marcas):
    evento = Quartz.CGEventCreateKeyboardEvent(None, codigo, desce)
    Quartz.CGEventSetFlags(evento, marcas)
    Quartz.CGEventPost(Quartz.kCGHIDEventTap, evento)
    time.sleep(0.03)


def clicar_no_ponto(x, y):
    for tipo in (Quartz.kCGEventMouseMoved, Quartz.kCGEventLeftMouseDown, Quartz.kCGEventLeftMouseUp):
        evento = Quartz.CGEventCreateMouseEvent(None, tipo, (x, y), Quartz.kCGMouseButtonLeft)
        if tipo != Quartz.kCGEventMouseMoved:
            Quartz.CGEventSetIntegerValueField(evento, Quartz.kCGMouseEventClickState, 1)
        Quartz.CGEventPost(Quartz.kCGHIDEventTap, evento)
        time.sleep(0.1)


def dono_do_ponto(x, y):
    erro, elemento = AS.AXUIElementCopyElementAtPosition(AS.AXUIElementCreateSystemWide(), x, y, None)
    if erro:
        return "erro %s" % erro
    _, pid = AS.AXUIElementGetPid(elemento, None)
    return _do_programa(pid, psutil.Process(pid).name())


def na_escala_do_clique(ponto, _razao):
    return ponto


def enderecos():
    return [t for programa in NAVEGADORES for _, p in dentro(programa, ("Edit",)) for t in [p.texto()] if "fotos.exemplo" in t]


def preparar_o_clique_no_autor():
    focar("anki")


def fechar_o_navegador_do_autor():
    subprocess.run(["pkill", "-x", "Safari"], capture_output=True)
