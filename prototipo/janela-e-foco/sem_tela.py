"""PROTÓTIPO: o pedaço que iria no complemento. Aberto pela Ponte, o Anki não mostra a janela até a pessoa o chamar."""
import os

from aqt import mw
from aqt.qt import Qt


def voltar(*_):
    for nome in ("show", "activateWindow", "raise_"):
        mw.__dict__.pop(nome, None)
    mw.showNormal()
    mw.activateWindow()
    mw.raise_()


def ao_mudar(estado):
    if estado == Qt.ApplicationState.ApplicationActive and "show" in mw.__dict__:
        voltar()


if os.environ.get("PM_ABERTO_PELA_PONTE") == "1":
    for nome in ("show", "activateWindow", "raise_"):
        setattr(mw, nome, lambda: None)
    mw.app.appMsg.connect(voltar)
    mw.app.applicationStateChanged.connect(ao_mudar)
