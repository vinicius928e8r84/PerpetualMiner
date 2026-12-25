import time

import Quartz

DONO_DO_AVISO = "CoreServicesUIAgent"


def janelas(dono):
    todas = Quartz.CGWindowListCopyWindowInfo(Quartz.kCGWindowListOptionOnScreenOnly, Quartz.kCGNullWindowID)
    return [dict(j[Quartz.kCGWindowBounds]) for j in todas if j[Quartz.kCGWindowOwnerName] == dono]


def donos():
    todas = Quartz.CGWindowListCopyWindowInfo(Quartz.kCGWindowListOptionOnScreenOnly, Quartz.kCGNullWindowID)
    return sorted({j[Quartz.kCGWindowOwnerName] for j in todas})


def clicar(x, y):
    for tipo in (Quartz.kCGEventMouseMoved, Quartz.kCGEventLeftMouseDown, Quartz.kCGEventLeftMouseUp):
        evento = Quartz.CGEventCreateMouseEvent(None, tipo, (x, y), Quartz.kCGMouseButtonLeft)
        Quartz.CGEventPost(Quartz.kCGHIDEventTap, evento)
        time.sleep(0.15)
    return "clique em %d, %d" % (x, y)


def abrir_no_aviso(caixa):
    return clicar(caixa["X"] + caixa["Width"] * 0.727, caixa["Y"] + caixa["Height"] - 30)


def botoes_do_aviso():
    achadas = [c for c in janelas(DONO_DO_AVISO) if c["Width"] > 200 and c["Height"] > 150]
    return [("Aviso do Mac: app baixado da internet", "Open", lambda c=c: abrir_no_aviso(c)) for c in achadas[:1]]
