import contextlib
import os
import sqlite3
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


class _TentarDeNovo(Exception):
    pass


def _retrato(caminho):
    try:
        dados = os.stat(caminho)
    except FileNotFoundError:
        return None
    return dados.st_size, dados.st_mtime_ns, dados.st_ino


class ColecaoFechada:
    def __init__(self, caminho, copia, outros_processos=quem_usa_a_colecao.outros_processos, pausa_s=PAUSA_S):
        self._caminho = os.path.realpath(caminho)
        self._copia = copia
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
            except _TentarDeNovo as erro:
                motivo = str(erro)
            except arquivo_da_colecao.EsquemaDesconhecido as erro:
                raise ColecaoIndisponivel("collection_unknown_schema") from erro
            except (sqlite3.Error, OSError, arquivo_da_colecao.ArquivoIlegivel):
                motivo = "collection_unreadable"
        raise ColecaoIndisponivel(motivo)

    def _ler_uma_vez(self, leitura):
        antes = self._livre()
        with self._arquivo_inteiro(antes) as arquivo, arquivo_da_colecao.aberto(arquivo) as colecao:
            lido = leitura(colecao)
        if self._livre() != antes:
            raise _TentarDeNovo("collection_changing")
        return lido

    def _livre(self):
        if not os.path.isfile(self._caminho):
            raise ColecaoIndisponivel("collection_missing")
        try:
            pids = self._outros_processos(self._caminho)
        except quem_usa_a_colecao.NaoDeuParaSaber as erro:
            raise ColecaoIndisponivel("collection_state_unknown") from erro
        if pids:
            self._copia.descartar()
            raise ColecaoEmUso(pids)
        diario = _retrato(self._caminho + "-journal")
        if diario and diario[0]:
            raise _TentarDeNovo("collection_unfinished_write")
        return _retrato(self._caminho), _retrato(self._caminho + "-wal")

    @contextlib.contextmanager
    def _arquivo_inteiro(self, retratos):
        wal = retratos[1]
        if not wal or not wal[0]:
            self._copia.descartar()
            yield self._caminho
            return
        with self._copia.com_o_wal_junto(self._caminho, retratos) as copia:
            yield copia
