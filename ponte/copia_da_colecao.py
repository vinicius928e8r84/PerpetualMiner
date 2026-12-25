import contextlib
import os
import shutil
import sqlite3
import threading


class CopiaDaColecao:
    def __init__(self, pasta):
        self._pasta = os.path.join(os.fspath(pasta), "copia-da-colecao")
        self._tranca = threading.Lock()
        self._feita_de = None
        self._conferida = False

    def limpar_o_que_sobrou(self):
        with self._tranca:
            self._comecar_do_zero()

    def descartar(self):
        with self._tranca:
            if self._feita_de is not None:
                self._apagar()

    @contextlib.contextmanager
    def com_o_wal_junto(self, caminho, retratos):
        with self._tranca:
            self._comecar_do_zero()
            if self._feita_de != (caminho, retratos) or not os.path.isfile(self._arquivo()):
                self._refazer(caminho, retratos)
            yield self._arquivo()

    def _arquivo(self):
        return os.path.join(self._pasta, "collection.anki2")

    def _comecar_do_zero(self):
        if not self._conferida:
            self._apagar()
            self._conferida = True

    def _apagar(self):
        self._feita_de = None
        shutil.rmtree(self._pasta, ignore_errors=True)

    def _refazer(self, caminho, retratos):
        self._apagar()
        try:
            os.makedirs(self._pasta, mode=0o700)
            shutil.copyfile(caminho, self._arquivo())
            shutil.copyfile(caminho + "-wal", self._arquivo() + "-wal")
            with contextlib.closing(sqlite3.connect(self._arquivo())) as sqlite:
                sqlite.execute("pragma wal_checkpoint(truncate)").fetchall()
        except BaseException:
            self._apagar()
            raise
        self._feita_de = (caminho, retratos)
