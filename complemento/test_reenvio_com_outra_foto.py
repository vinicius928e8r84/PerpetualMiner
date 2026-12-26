import os
import re
import sys
import tempfile
import time
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento.servicos_de_fora import ServicosDeFora
from complemento.test_anki_de_mentira import AnkiComColecaoDeMentira
from complemento.test_colecao_em_memoria import DESCRICAO
from complemento.test_imagens_de_mentira import OpenverseDeMentira, png_de
from complemento.test_no_anki import SemRegistroReal, ler_pelo_http
from complemento.test_openai_de_mentira import OpenAIDeMentira
from complemento.test_pareamento_de_mentira import ao_carregar_pareado, travar_o_item_de_login_do_computador
from complemento.test_voz_de_mentira import VozDeMentira

ID = "11111111-2222-4333-8444-555555555555"
PEDIDO = {"jobId": ID, "lang": "en", "deckName": "Inglês", "entries": [{"phraseId": 1, "line": "keep going : They keep going"}]}


def setUpModule():
    travar_o_item_de_login_do_computador()


def falhar_a_primeira_gravacao(colecao):
    gravar, falhas = colecao.add_note, ["disco cheio"]

    def add_note(*argumentos):
        if falhas:
            raise RuntimeError(falhas.pop())
        return gravar(*argumentos)

    colecao.add_note = add_note


class OReenvioComOutraFoto(SemRegistroReal, unittest.TestCase):
    def esperar(self, porta):
        fim = time.monotonic() + 15
        while True:
            estado = ler_pelo_http(porta, "/jobs/get", {"jobId": ID})[1]["state"]
            if estado["status"] in ("completed", "partial", "failed"):
                return estado
            self.assertLess(time.monotonic(), fim)
            time.sleep(0.05)

    def test_o_credito_e_o_da_foto_que_o_cartao_mostra_quando_a_primeira_gravacao_falhou(self):
        anki = AnkiComColecaoDeMentira(DESCRICAO)
        self.addCleanup(anki.encerrar)
        falhar_a_primeira_gravacao(anki.col)
        with tempfile.TemporaryDirectory() as pasta, OpenAIDeMentira() as openai, VozDeMentira() as voz, OpenverseDeMentira({"keep going": ["rua-1"]}) as openverse:
            servicos = ServicosDeFora(openai=openai.base, openverse=openverse.base, voz=voz.base)
            conexao = ao_carregar_pareado(anki, pasta, porta=0, abridor=None, ao_sincronizar=lambda aviso: None, servicos=servicos)
            try:
                conexao.cofre.guardar("openai", "sk-proj-chave-do-anki-0000")
                ler_pelo_http(conexao.porta, "/jobs", PEDIDO)
                primeiro = self.esperar(conexao.porta)
                openverse.fotos = {"keep going": ["rua-2"]}
                ler_pelo_http(conexao.porta, "/jobs/retry", {"jobId": ID})
                segundo = self.esperar(conexao.porta)
            finally:
                conexao.parar()
        self.assertEqual((primeiro["lastError"], segundo["status"]), ("anki_write_failed", "completed"))
        campos = anki.col.notas_gravadas()[0][0]
        arquivo = re.search(r'<img src="([^"]+)">', campos).group(1)
        self.assertEqual(anki.col.arquivos_de_midia[arquivo], png_de("rua-2"))
        self.assertIn('href="https://fotos.exemplo/rua-2"', campos)


if __name__ == "__main__":
    unittest.main()
