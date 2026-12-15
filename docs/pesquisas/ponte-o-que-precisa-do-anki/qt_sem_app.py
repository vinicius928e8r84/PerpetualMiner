"""Experimento de ponte-o-que-precisa-do-anki.md: o AdaptadorQt (complemento/imagem_qt.py) converte imagens num processo fora do Anki,
sem QApplication nem QGuiApplication?

Uso: <python com aqt[qt]> qt_sem_app.py <worktree> <pasta das imagens>
"""
import os
import sys

sys.path.insert(0, sys.argv[1])
pasta = sys.argv[2]

from PyQt6.QtCore import QCoreApplication

from complemento.imagem_qt import AdaptadorQt
from complemento.motor import image_utils

print("QCoreApplication.instance():", QCoreApplication.instance())
print("QT_QPA_PLATFORM:", os.environ.get("QT_QPA_PLATFORM"), "DISPLAY:", os.environ.get("DISPLAY"))
adaptador = AdaptadorQt()
for nome in sorted(os.listdir(pasta)):
    with open(os.path.join(pasta, nome), "rb") as arquivo:
        dados = arquivo.read()
    for formato in ("PNG", "JPEG"):
        try:
            saida = adaptador.converter(dados, formato)
            print("%-18s -> %-4s %s (%d bytes)" % (nome, formato, image_utils.detect_supported_image_format(saida), len(saida)))
        except Exception as erro:
            print("%-18s -> %-4s ERRO %s: %s" % (nome, formato, type(erro).__name__, erro))
image_utils.usar_adaptador(adaptador)
with open(os.path.join(pasta, "foto.webp"), "rb") as arquivo:
    print("normalize_image_bytes(webp) ->", image_utils.normalize_image_bytes(arquivo.read(), target_format="PNG")[1])
print("QCoreApplication.instance() no fim:", QCoreApplication.instance())
