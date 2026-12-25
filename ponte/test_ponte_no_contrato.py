import json
import os
import sqlite3
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import test_harness
from complemento.test_comparar_com_o_contrato import igual_ao_do_contrato
from complemento.test_pareamento_de_mentira import pedir_como_o_exemplo
from ponte import colecao_inventada
from ponte.canal import Canal
from ponte.colecao_da_ponte import ColecaoDaPonte
from ponte.copia_da_colecao import CopiaDaColecao
from ponte.perfis_do_anki import PerfisDoAnki

LEITURAS = {"/health", "/anki/decks", "/anki/stats/decks", "/anki/vocabulary", "/anki/profiles", "/anki/responde"}


def criar_os_perfis(pasta, nomes):
    with sqlite3.connect(os.path.join(pasta, "prefs21.db")) as db:
        db.execute("create table profiles (name text primary key collate nocase, data blob not null)")
        db.executemany("insert into profiles values (?, x'')", [(nome,) for nome in ("_global", *nomes)])
    db.close()


def e_de_leitura(exemplo):
    contexto = exemplo["contexto"]
    nome = contexto.get("colecao")
    return exemplo["pedido"]["caminho"] in LEITURAS and nome and contexto.get("perfil", "Usuário 1") and not test_harness.ler_o_contrato()["colecoes"][nome].get("quebra")


class PonteNoContrato(unittest.TestCase):
    def colecao_no_arquivo(self, contexto):
        anki = tempfile.TemporaryDirectory()
        self.addCleanup(anki.cleanup)
        perfis = PerfisDoAnki(anki.name)
        criar_os_perfis(anki.name, contexto.get("perfis", ("Usuário 1",)))
        aberto = perfis.colecao(contexto.get("perfil", "Usuário 1"))
        os.makedirs(os.path.dirname(aberto), exist_ok=True)
        colecao_inventada.criar(aberto, test_harness.ler_o_contrato()["colecoes"][contexto["colecao"]])
        return ColecaoDaPonte(perfis, CopiaDaColecao(anki.name), Canal())

    def test_cada_leitura_do_contrato_tem_a_mesma_resposta_com_o_anki_fechado(self):
        exemplos = [exemplo for exemplo in test_harness.exemplos_do_contrato() if e_de_leitura(exemplo)]
        self.assertGreater(len(exemplos), 5)
        for exemplo in exemplos:
            with self.subTest(exemplo["nome"]), tempfile.TemporaryDirectory() as pasta, \
                    mock.patch.object(test_harness, "colecao_do_exemplo", self.colecao_no_arquivo), \
                    test_harness.conexao_do_exemplo(pasta, exemplo) as conexao:
                status, _, corpo = pedir_como_o_exemplo(conexao, exemplo["pedido"])
                self.assertEqual(status, exemplo["resposta"]["status"], corpo)
                self.assertTrue(igual_ao_do_contrato(json.loads(corpo), exemplo["resposta"]["json"]), corpo.decode("utf-8"))


if __name__ == "__main__":
    unittest.main()
