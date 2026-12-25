import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import no_anki
from complemento.test_anki_de_mentira import AnkiComColecaoDeMentira
from complemento.test_envio import ID, OUTRO_ID, EnvioNoTeste, pedido

FILTRADO = "Estudo extra"
FRASE = "give up : She gave up smoking"
OUTRA_FRASE = "keep running : They keep running"
DESCRICAO = {"baralhos": [
    {"nome": "Default"},
    {"nome": "Inglês", "notas": [{"frente": "I gave her the book", "verso": "give /ɡɪv/"}]},
    {"nome": FILTRADO, "filtrado": True, "notas": [{"frente": "They look happy", "verso": "look /lʊk/"}]},
]}


class OBaralhoFiltrado(unittest.TestCase):
    def setUp(self):
        self.anki = AnkiComColecaoDeMentira(DESCRICAO)
        self.addCleanup(self.anki.encerrar)
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.conexao = EnvioNoTeste(pasta.name, colecao=no_anki.ColecaoDoAnki(self.anki))
        self.conexao.__enter__()
        self.addCleanup(self.conexao.__exit__, None, None, None)

    def pedir(self, caminho, corpo):
        return json.loads(self.conexao.pedir("POST", caminho, corpo=corpo)[2])

    def enviar(self, id_, *linhas):
        self.conexao.criar(pedido(id_, *linhas, baralho=FILTRADO))
        return self.fim(id_)

    def fim(self, id_):
        estado = self.conexao.esperar(id_)
        return estado["status"], estado["lastError"]

    def pagos(self):
        return len(self.conexao.openai.chats), len(self.conexao.openai.imagens)

    def onde_ficaram(self):
        nomes = {baralho.id: baralho.name for baralho in self.anki.col._baralhos}
        linhas = self.anki.col._sqlite.execute("select c.did from cards c join notes n on n.id = c.nid where n.guid is not null order by c.id")
        return [nomes[did] for did, in linhas]

    def filtrar(self, nome, filtrado):
        next(baralho for baralho in self.anki.col._baralhos if baralho.name == nome).filtrado = filtrado

    def test_a_lista_de_baralhos_nao_oferece_o_filtrado(self):
        self.assertEqual(self.pedir("/anki/decks", {}), {"decks": ["Inglês"]})

    def test_quem_ja_tinha_um_filtrado_escolhido_nao_paga_nem_grava_no_default(self):
        fins = [self.enviar(ID, FRASE), self.enviar(OUTRO_ID, FRASE)]
        self.pedir("/jobs/retry", {"jobId": ID})
        fins.append(self.fim(ID))
        self.assertEqual((fins, self.pagos(), self.onde_ficaram()), ([("failed", "anki_write_failed")] * 3, (0, 0), []))

    def test_o_envio_parado_termina_quando_o_baralho_deixa_de_ser_filtrado(self):
        parado = self.enviar(ID, FRASE)
        self.filtrar(FILTRADO, False)
        self.pedir("/jobs/retry", {"jobId": ID})
        self.assertEqual((parado, self.fim(ID), self.onde_ficaram()), (("failed", "anki_write_failed"), ("completed", None), [FILTRADO]))

    def test_o_baralho_que_vira_filtrado_no_meio_do_envio_para_no_primeiro_cartao(self):
        self.filtrar(FILTRADO, False)
        atender = self.conexao.openai.atender

        def filtrar_e_atender(pedido_http):
            self.filtrar(FILTRADO, True)
            return atender(pedido_http)

        self.conexao.openai.atender = filtrar_e_atender
        fim = self.enviar(ID, FRASE, OUTRA_FRASE)
        self.assertEqual((fim, self.pagos()[0], self.onde_ficaram()), (("failed", "anki_write_failed"), 1, []))

    def test_quem_ja_tinha_um_filtrado_escolhido_continua_vendo_os_numeros_e_o_vocabulario_dele(self):
        numeros = self.pedir("/anki/stats/decks", {"decks": [{"deckName": FILTRADO, "lang": "en"}]})
        vocabulario = self.pedir("/anki/vocabulary", {"deck": FILTRADO, "lang": "en"})
        self.assertEqual((numeros["decks"][0]["cards"], vocabulario["totalCards"]), (1, 1))


if __name__ == "__main__":
    unittest.main()
