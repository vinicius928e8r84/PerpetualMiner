import os
import sys
import tempfile
import types
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import no_anki
from complemento.test_anki_de_mentira import AnkiComColecaoDeMentira
from complemento.test_colecao_em_memoria import ContratoDoAdaptadorDaColecao
from complemento.test_contrato_da_previa import ContratoDaPrevia
from complemento.test_contrato_do_perfil_fixo import ContratoDoPerfilFixo
from ponte.test_ponte_com_canal import PerfisDeMentira, esperar, ligar_o_anki, ponte_no_ar


class AdaptadorPeloCanal(ContratoDoAdaptadorDaColecao, ContratoDoPerfilFixo, ContratoDaPrevia, unittest.TestCase):
    def setUp(self):
        self.anki, self.lados = None, {}
        self.janelas_abertas = []
        aqt = types.ModuleType("aqt")
        aqt.dialogs = types.SimpleNamespace(open=lambda nome, mw, search: self.janelas_abertas.append((nome, mw, search)))
        patcher = patch.dict(sys.modules, {"aqt": aqt})
        patcher.start()
        self.addCleanup(patcher.stop)

    def _depois(self, contexto):
        valor = contexto.__enter__()
        self.addCleanup(contexto.__exit__, None, None, None)
        return valor

    def adaptador(self, descricao, perfis=("Usuário 1",), aberto=None):
        anki = self.anki = AnkiComColecaoDeMentira(descricao, perfis, aberto)
        self.addCleanup(anki.encerrar)
        pasta = self._depois(tempfile.TemporaryDirectory())
        ponte = self._depois(ponte_no_ar(pasta, PerfisDeMentira(perfis), lambda *_: no_anki.ColecaoDoAnki(anki)))
        do_anki, lado = ligar_o_anki(anki, pasta)
        self.addCleanup(lado.parar)
        self.lados[id(ponte.colecao)] = do_anki
        esperar(ponte.canal.ligado)
        return ponte.colecao

    def adaptador_fechado(self, perfis=("Usuário 1",)):
        return self.adaptador(None, perfis)

    def navegador_aberto(self, colecao):
        ids = [int(busca[0].split(":")[1]) for janela, _, busca in self.janelas_abertas if janela == "Browser"]
        return [self.anki.col._sqlite.execute("select guid from notes where id = ?", (nid,)).fetchone()[0] for nid in ids]

    def midia_guardada(self, colecao):
        return dict(self.anki.col.arquivos_de_midia)

    def sincronizar(self, colecao, sincronizando):
        do_anki = self.lados[id(colecao)]
        (do_anki.sincronizacao_comecou if sincronizando else do_anki.sincronizacao_terminou)()

    def test_a_ponte_so_toca_a_colecao_pela_thread_principal_do_anki(self):
        colecao = self.adaptador(self.DESCRICAO)
        self.gravar_uma_nota(colecao)
        self.assertEqual(self.anki.col.fora_da_principal, [])


if __name__ == "__main__":
    unittest.main()
