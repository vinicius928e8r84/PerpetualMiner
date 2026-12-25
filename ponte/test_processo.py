import http.client
import json
import os
import signal
import socket
import subprocess
import sys
import tempfile
import unittest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RAIZ)

from complemento import configuracao
from ponte.perfis_do_anki import PerfisDoAnki, pasta_padrao
from ponte.processo import Ponte


def porta_livre():
    with socket.socket() as tomada:
        tomada.bind(("127.0.0.1", 0))
        return tomada.getsockname()[1]


class Processo(unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.dados, self.anki = os.path.join(pasta.name, "dados"), os.path.join(pasta.name, "anki")

    def ligar(self, porta):
        comando = [sys.executable, "-m", "ponte", "--dados", self.dados, "--anki", self.anki, "--porta", str(porta)]
        ponte = subprocess.Popen(comando, cwd=RAIZ, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        self.addCleanup(ponte.stdout.close)
        self.addCleanup(ponte.stderr.close)
        self.addCleanup(ponte.wait)
        self.addCleanup(ponte.kill)
        return ponte

    def saude(self, porta, origem):
        pedido = http.client.HTTPConnection("127.0.0.1", porta, timeout=10)
        try:
            pedido.request("GET", "/health", headers={"Origin": origem})
            resposta = pedido.getresponse()
            return resposta.status, json.loads(resposta.read() or b"{}")
        finally:
            pedido.close()

    def test_sem_anki_nenhum_ela_responde_a_extensao_e_recusa_outra_origem(self):
        porta = porta_livre()
        ponte = self.ligar(porta)
        self.assertIn(b"ouvindo", ponte.stdout.readline())
        self.assertEqual(self.saude(porta, configuracao.ORIGENS_ACEITAS[0]), (200, {"ok": True, "versao": configuracao.VERSAO, "perfil": None}))
        self.assertEqual(self.saude(porta, "https://exemplo.com")[0], 403)
        self.assertFalse(os.path.exists(self.anki))

    def test_ao_comecar_ela_apaga_a_copia_que_outra_ponte_deixou_ao_morrer(self):
        sobra = os.path.join(self.dados, "user_files", "copia-da-colecao")
        os.makedirs(sobra)
        with open(os.path.join(sobra, "collection.anki2"), "wb") as arquivo:
            arquivo.write(b"x")
        porta = porta_livre()
        self.ligar(porta).stdout.readline()
        self.assertEqual(self.saude(porta, configuracao.ORIGENS_ACEITAS[0])[0], 200)
        self.assertFalse(os.path.exists(sobra))

    def test_com_a_porta_ocupada_ela_espera_sem_fechar_ninguem_e_entra_quando_vaga(self):
        with socket.socket() as outro:
            outro.bind(("127.0.0.1", 0))
            outro.listen()
            ponte = self.ligar(outro.getsockname()[1])
            self.assertIn(b"ocupada", ponte.stdout.readline())
            self.assertIsNone(ponte.poll())
        self.assertIn(b"ouvindo", ponte.stdout.readline())

    def test_a_espera_pela_porta_vai_para_o_log_uma_vez_so(self):
        recusas = []
        with socket.socket() as outro:
            outro.bind(("127.0.0.1", 0))
            outro.listen()
            os.makedirs(self.dados)
            ponte = Ponte(self.dados, PerfisDoAnki(self.anki), outro.getsockname()[1])
            ponte.espera_da_porta_s = 0.01

            def avisar(texto):
                recusas.append(texto)
                if len(recusas) == 5:
                    ponte.sair()

            with self.assertLogs(ponte.logger, "WARNING") as log:
                ponte.rodar(avisar)
        self.assertEqual((len(recusas), len(log.records)), (5, 1))

    @unittest.skipIf(os.name == "nt", "o Windows não entrega SIGTERM a outro processo")
    def test_o_pedido_de_saida_encerra_sem_erro(self):
        ponte = self.ligar(porta_livre())
        ponte.stdout.readline()
        ponte.send_signal(signal.SIGTERM)
        self.assertEqual(ponte.wait(20), 0)

    def test_a_porta_da_conexao_de_hoje_e_recusada(self):
        ponte = self.ligar(configuracao.PORTA)
        self.assertEqual(ponte.wait(30), 2)

    def test_a_pasta_do_anki_e_a_que_ele_usa_em_cada_sistema(self):
        self.assertEqual(pasta_padrao("darwin", {}, "/c"), os.path.join("/c", "Library", "Application Support", "Anki2"))
        self.assertEqual(pasta_padrao("win32", {"APPDATA": "R"}, "/c"), os.path.join("R", "Anki2"))
        self.assertEqual(pasta_padrao("linux", {"ANKI_BASE": "/x"}, "/c"), "/x")


if __name__ == "__main__":
    unittest.main()
