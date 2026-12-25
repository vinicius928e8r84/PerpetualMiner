import importlib.util
import json
import os
import socket
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import servidor
from complemento.test_harness import ConexaoNoTeste

LIMITE = 64 * 1024


def corpo_de(tamanho):
    moldura = json.dumps({"x": ""})
    return json.dumps({"x": "a" * (tamanho - len(moldura))})


class OPedidoNasBordas(unittest.TestCase):
    def pedir(self, corpo_bruto):
        with tempfile.TemporaryDirectory() as pasta, ConexaoNoTeste(pasta, pareado=False) as conexao:
            status, cabecalhos, corpo = conexao.pedir("POST", "/pareamento/comecar", corpo_bruto=corpo_bruto, assinar=False)
        return status, cabecalhos, json.loads(corpo)

    def test_o_corpo_do_tamanho_do_limite_entra_e_um_byte_a_mais_nao(self):
        self.assertEqual(self.pedir(corpo_de(LIMITE))[::2], (200, {"ok": True}))
        self.assertEqual(self.pedir(corpo_de(LIMITE + 1))[::2], (400, {"error": "invalid_json"}))

    def test_um_corpo_de_um_byte_que_nao_e_json_e_recusado(self):
        self.assertEqual(self.pedir("x")[::2], (400, {"error": "invalid_json"}))

    def test_a_resposta_diz_que_e_json_em_utf8_e_nao_diz_a_versao_do_python(self):
        cabecalhos = self.pedir("{}")[1]
        self.assertEqual((cabecalhos["Content-Type"], cabecalhos["Server"].strip()), ("application/json; charset=utf-8", "PerpetualMiner"))


class APortaDaConexao(unittest.TestCase):
    def test_depois_de_parar_ninguem_atende_na_porta_e_ela_fica_livre(self):
        with tempfile.TemporaryDirectory() as pasta:
            with ConexaoNoTeste(pasta) as conexao:
                porta = conexao.conexao.porta
                conexao.conexao.parar()
                self.assertFalse(conexao.conexao.no_ar)
                with self.assertRaises(OSError):
                    socket.create_connection(("127.0.0.1", porta), timeout=2).close()
                conexao.conexao.porta = porta
                self.assertTrue(conexao.conexao.iniciar())

    def test_so_fora_do_windows_o_endereco_e_reaproveitado(self):
        for sistema, reaproveita in (("nt", False), ("posix", True)):
            with self.subTest(sistema):
                especificacao = importlib.util.spec_from_file_location("complemento.servidor_de_outro_sistema", servidor.__file__)
                modulo = importlib.util.module_from_spec(especificacao)
                with mock.patch.object(os, "name", sistema):
                    especificacao.loader.exec_module(modulo)
                self.assertIs(modulo._Servidor.allow_reuse_address, reaproveita)


if __name__ == "__main__":
    unittest.main()
