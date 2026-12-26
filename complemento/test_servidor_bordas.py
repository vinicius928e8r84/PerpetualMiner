import http.client
import importlib.util
import json
import os
import socket
import sys
import tempfile
import threading
import time
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import servidor
from complemento.test_harness import ORIGEM, ConexaoNoTeste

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


class OCorpoDoEnvio(unittest.TestCase):
    LIMITE_DO_ENVIO = 4 * 1024 * 1024

    def test_o_envio_de_quatro_megabytes_entra(self):
        with tempfile.TemporaryDirectory() as pasta, ConexaoNoTeste(pasta) as conexao:
            corpo = conexao.pedir("POST", "/jobs", corpo_bruto=corpo_de(self.LIMITE_DO_ENVIO))[2]
        self.assertNotEqual(json.loads(corpo), {"error": "invalid_json"})

    def test_o_envio_que_declara_um_byte_a_mais_e_recusado_sem_o_corpo_ser_esperado(self):
        with tempfile.TemporaryDirectory() as pasta, ConexaoNoTeste(pasta) as conexao:
            pedido = http.client.HTTPConnection("127.0.0.1", conexao.conexao.porta, timeout=5)
            try:
                pedido.putrequest("POST", "/jobs")
                pedido.putheader("Origin", ORIGEM)
                pedido.putheader("Content-Length", str(self.LIMITE_DO_ENVIO + 1))
                pedido.endheaders()
                resposta = pedido.getresponse()
                status, corpo = resposta.status, json.loads(resposta.read())
            finally:
                pedido.close()
        self.assertEqual((status, corpo), (400, {"error": "invalid_json"}))


class PararDuranteAPassagem(unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        no_teste = ConexaoNoTeste(pasta.name)
        self.addCleanup(lambda: [handler.close() for handler in list(no_teste.logger.handlers)])
        self.conexao = no_teste.conexao
        self.rodando, self.liberar, self.terminou = threading.Event(), threading.Event(), threading.Event()
        self.addCleanup(self.conexao.parar)
        self.addCleanup(self.liberar.set)

    def passar(self, preparo):
        self.conexao.iniciar_depois(preparo)
        self.assertTrue(self.rodando.wait(5))

    def test_parar_avisa_a_passagem_e_a_conexao_nao_sobe_depois(self):
        def preparo(cancelado):
            self.rodando.set()
            while not cancelado() and not self.liberar.is_set():
                time.sleep(0.01)
            self.terminou.set()

        self.passar(preparo)
        self.conexao.parar()
        self.assertEqual((self.terminou.is_set(), self.conexao.no_ar), (True, False))

    def test_a_passagem_travada_nao_prende_o_fechamento(self):
        def preparo(_cancelado):
            self.rodando.set()
            self.liberar.wait(30)

        self.passar(preparo)
        parando = threading.Thread(target=self.conexao.parar, daemon=True)
        parando.start()
        parando.join(10)
        self.assertFalse(parando.is_alive())


if __name__ == "__main__":
    unittest.main()
