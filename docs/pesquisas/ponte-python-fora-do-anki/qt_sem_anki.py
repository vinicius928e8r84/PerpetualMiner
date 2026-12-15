"""Experimento: o Qt do Anki (`aqt.qt`) fora do Anki, sem tela, para converter uma imagem.

Repete as chamadas de `complemento/imagem_qt.py` (QBuffer + QImageReader + QImage.save) sobre um
PNG gerado aqui mesmo, sem QApplication. Mede tempo e memória.

Uso: QT_QPA_PLATFORM=offscreen <python com aqt> -I qt_sem_anki.py
"""
import resource
import sys
import time

inicio = time.monotonic()
from aqt import qt  # noqa: E402

importou = time.monotonic() - inicio

origem = qt.QImage(64, 48, qt.QImage.Format.Format_ARGB32)
origem.fill(qt.QColor(200, 30, 30, 128))
png = qt.QByteArray()
buffer = qt.QBuffer(png)
buffer.open(qt.QIODevice.OpenModeFlag.WriteOnly)
assert origem.save(buffer, "PNG")
buffer.close()

entrada = qt.QBuffer()
entrada.setData(png)
entrada.open(qt.QIODevice.OpenModeFlag.ReadOnly)
leitor = qt.QImageReader(entrada)
imagem = leitor.read()
saida = qt.QByteArray()
destino = qt.QBuffer(saida)
destino.open(qt.QIODevice.OpenModeFlag.WriteOnly)
ok = imagem.convertToFormat(qt.QImage.Format.Format_RGB32).save(destino, "JPEG")
destino.close()
print("python", sys.version.split()[0], "Qt", qt.QT_VERSION_STR, "PyQt", qt.PYQT_VERSION_STR)
print("PNG -> JPEG:", ok, len(bytes(saida)), "bytes, começa com", bytes(saida)[:3].hex())
print("QtWebEngine carregado pelo aqt.qt:", any("WebEngine" in m for m in sys.modules))
print("tempo para importar aqt.qt: %.2f s; memória máxima: %.0f MB" % (importou, resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024))
