import contextlib
import os
import shutil
import sqlite3
import tempfile
import time

from complemento.baralhos import ColecaoIndisponivel
from complemento.no_anki import _cartoes_do_baralho

from . import arquivo_da_colecao, quem_usa_a_colecao

TENTATIVAS = 3
PAUSA_S = 0.1


class ColecaoEmUso(ColecaoIndisponivel):
    def __init__(self, pids=()):
        super().__init__("collection_in_use")
        self.pids = tuple(pids)


class _MudouNoMeio(Exception):
    pass


def _retrato(caminho):
    try:
        dados = os.stat(caminho)
    except FileNotFoundError:
        return None
    return dados.st_size, dados.st_mtime_ns, dados.st_ino


class ColecaoFechada:
    def __init__(self, caminho, outros_processos=quem_usa_a_colecao.outros_processos, pausa_s=PAUSA_S):
        self._caminho = os.fspath(caminho)
        self._outros_processos = outros_processos
        self._pausa_s = pausa_s

    def nomes_dos_baralhos(self):
        return self._ler(lambda colecao: [baralho.name for baralho in colecao.decks.all_names_and_ids()])

    def cartoes_do_baralho(self, nome):
        return self._ler(lambda colecao: _cartoes_do_baralho(colecao, nome))

    def _ler(self, leitura):
        motivo = "collection_changing"
        for tentativa in range(TENTATIVAS):
            if tentativa:
                time.sleep(self._pausa_s)
            try:
                return self._ler_uma_vez(leitura)
            except _MudouNoMeio:
                motivo = "collection_changing"
            except arquivo_da_colecao.EsquemaDesconhecido as erro:
                raise ColecaoIndisponivel("collection_unknown_schema") from erro
            except (sqlite3.Error, OSError):
                motivo = "collection_unreadable"
        raise ColecaoIndisponivel(motivo)

    def _ler_uma_vez(self, leitura):
        antes = self._livre()
        with self._arquivo_inteiro(antes) as arquivo, arquivo_da_colecao.aberto(arquivo) as colecao:
            lido = leitura(colecao)
        if self._livre() != antes:
            raise _MudouNoMeio()
        return lido

    def _livre(self):
        if not os.path.isfile(self._caminho):
            raise ColecaoIndisponivel("collection_missing")
        try:
            pids = self._outros_processos(self._caminho)
        except quem_usa_a_colecao.NaoDeuParaSaber as erro:
            raise ColecaoIndisponivel("collection_state_unknown") from erro
        if pids:
            raise ColecaoEmUso(pids)
        return _retrato(self._caminho), _retrato(self._caminho + "-wal")

    @contextlib.contextmanager
    def _arquivo_inteiro(self, retratos):
        wal = retratos[1]
        if not wal or not wal[0]:
            yield self._caminho
            return
        with tempfile.TemporaryDirectory(prefix="perpetualminer-leitura-") as pasta:
            copia = os.path.join(pasta, "collection.anki2")
            shutil.copyfile(self._caminho, copia)
            shutil.copyfile(self._caminho + "-wal", copia + "-wal")
            if self._livre() != retratos:
                raise _MudouNoMeio()
            _juntar_o_wal(copia)
            yield copia


def _juntar_o_wal(copia):
    with contextlib.closing(sqlite3.connect(copia)) as sqlite:
        sqlite.execute("pragma wal_checkpoint(truncate)").fetchall()
