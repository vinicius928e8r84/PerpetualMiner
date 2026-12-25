import contextlib
import os
import shutil
import sqlite3
import threading

from .copiar_sem_prender import copiar

LER_PRENDE_O_ARQUIVO = os.name == "nt"


def _tem_wal(retratos):
    wal = retratos[1]
    return bool(wal and wal[0])


class CopiaDaColecao:
    def __init__(self, pasta, sempre=LER_PRENDE_O_ARQUIVO):
        self._sempre = sempre
        self._pasta = os.path.join(os.fspath(pasta), "copia-da-colecao")
        self._tranca = threading.Lock()
        self._feita_de = None
        self._conferida = False

    def precisa(self, retratos):
        return self._sempre or _tem_wal(retratos)

    def limpar_o_que_sobrou(self):
        with self._tranca:
            self._comecar_do_zero()

    def descartar(self):
        with self._tranca:
            if self._feita_de is not None:
                self._apagar()

    @contextlib.contextmanager
    def aberta(self, caminho, retratos):
        with self._tranca:
            self._comecar_do_zero()
            if self._feita_de != (caminho, retratos):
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

    def _juntar_o_wal(self, caminho):
        copiar(caminho + "-wal", self._arquivo() + "-wal")
        with contextlib.closing(sqlite3.connect(self._arquivo())) as sqlite:
            sqlite.execute("pragma wal_checkpoint(truncate)").fetchall()

    def _refazer(self, caminho, retratos):
        self._apagar()
        try:
            os.makedirs(self._pasta, mode=0o700)
            copiar(caminho, self._arquivo())
            if _tem_wal(retratos):
                self._juntar_o_wal(caminho)
        except BaseException:
            self._apagar()
            raise
        self._feita_de = (caminho, retratos)
