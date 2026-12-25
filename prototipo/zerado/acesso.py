import ApplicationServices as Mac
import Quartz

LIMITE_DE_NOS = 3000


def pids(partes):
    todas = Quartz.CGWindowListCopyWindowInfo(Quartz.kCGWindowListOptionOnScreenOnly, Quartz.kCGNullWindowID)
    donos = {j[Quartz.kCGWindowOwnerPID]: str(j.get(Quartz.kCGWindowOwnerName, "")).lower() for j in todas}
    return [pid for pid, dono in donos.items() if any(parte in dono for parte in partes)]


def ler(no, atributo):
    erro, valor = Mac.AXUIElementCopyAttributeValue(no, atributo, None)
    return None if erro else valor


def nome(no):
    return str(ler(no, "AXTitle") or ler(no, "AXDescription") or "")


def nos(raiz):
    fila, vistos = [raiz], 0
    while fila and vistos < LIMITE_DE_NOS:
        no = fila.pop(0)
        vistos += 1
        yield no
        fila.extend(ler(no, "AXChildren") or [])


def janelas(partes):
    return [j for pid in pids(partes) for j in ler(Mac.AXUIElementCreateApplication(pid), "AXWindows") or []]


def do_papel(janela, papel):
    return [no for no in nos(janela) if ler(no, "AXRole") == papel]


def apertar(no):
    return "AXPress: %s" % Mac.AXUIElementPerformAction(no, "AXPress")


def caixas_da(janela):
    if not nome(janela).endswith("- Anki"):
        return [janela]
    return [filho for filho in ler(janela, "AXChildren") or [] if ler(filho, "AXRole") == "AXSheet"]


def botoes(partes):
    caixas = [caixa for j in janelas(partes) for caixa in caixas_da(j)]
    return [("%s: %s" % (partes[0], nome(j)), nome(b), lambda b=b: apertar(b)) for j in caixas for b in do_papel(j, "AXButton") if nome(b)]


def textos(partes):
    return "\n".join(str(ler(t, "AXValue") or nome(t)) for j in janelas(partes) for t in do_papel(j, "AXStaticText"))


def estado(partes):
    lidas = [(nome(j), [nome(b) for b in do_papel(j, "AXButton")]) for j in janelas(partes)]
    return "confiança %s, pids %s, janelas %s" % (Mac.AXIsProcessTrusted(), pids(partes), lidas)
