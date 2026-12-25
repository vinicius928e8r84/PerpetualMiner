import json
import os
import sys
import tempfile
import threading
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import no_anki
from complemento.paradas_do_envio import Interrompido
from complemento.test_anki_de_mentira import AnkiComColecaoDeMentira
from complemento.test_envio import ID, OUTRO_ID, EnvioNoTeste, pedido

FILTRADO = "Estudo extra"
FRASE = "give up : She gave up smoking"
OUTRA_FRASE = "keep running : They keep running"
TERCEIRA_FRASE = "better late : Better late than never"
IDS = [1760000000000, 1760000000001, 1760000000002]
DESCRICAO = {"baralhos": [
    {"nome": "Default"},
    {"nome": "Inglês", "notas": [{"frente": "I gave her the book", "verso": "give /ɡɪv/"}]},
    {"nome": FILTRADO, "filtrado": True, "notas": [{"frente": "They look happy", "verso": "look /lʊk/"}]},
]}


class ColecaoQueCaiDepoisDeGravar(no_anki.ColecaoDoAnki):
    def __init__(self, anki, notas):
        super().__init__(anki)
        self.notas_ate_cair, self.caiu = notas, threading.Event()

    def gravar_cartao(self, nota, frente):
        super().gravar_cartao(nota, frente)
        self.notas_ate_cair -= 1
        if self.notas_ate_cair:
            return "added"
        self.caiu.set()
        raise Interrompido()


class ComOBaralhoFiltrado(unittest.TestCase):
    def setUp(self):
        self.anki = AnkiComColecaoDeMentira(DESCRICAO)
        self.addCleanup(self.anki.encerrar)
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.pasta = pasta.name
        self.ligar(no_anki.ColecaoDoAnki(self.anki))
        self.addCleanup(self.desligar)

    def ligar(self, colecao):
        self.conexao = EnvioNoTeste(self.pasta, colecao=colecao)
        self.conexao.__enter__()

    def desligar(self):
        self.conexao.__exit__(None, None, None)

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


class OBaralhoFiltrado(ComOBaralhoFiltrado):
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

    def test_depois_da_parada_os_cartoes_com_o_texto_pronto_nao_sao_montados(self):
        self.filtrar(FILTRADO, False)
        self.conexao.voz.recusar("*", 400)
        corpo = pedido(ID, FRASE, OUTRA_FRASE, TERCEIRA_FRASE, baralho=FILTRADO)
        corpo["tts"]["reserva"] = []
        self.conexao.criar(corpo)
        self.assertEqual(self.fim(ID)[0], "failed")
        antes = self.pagos()
        self.conexao.voz.recusar("*", None)
        self.conexao.voz.pedidos.clear()
        self.conexao.voz.antes_de_responder = lambda: self.filtrar(FILTRADO, True)
        self.pedir("/jobs/retry", {"jobId": ID})
        fim = self.fim(ID)
        textos, imagens = (depois - ja for depois, ja in zip(self.pagos(), antes))
        self.assertEqual((antes[0], fim, self.onde_ficaram()), (3, ("failed", "anki_write_failed"), []))
        self.assertEqual((textos, imagens, len(self.conexao.voz.pedidos)), (0, 1, 2))

    def test_quem_ja_tinha_um_filtrado_escolhido_continua_vendo_os_numeros_e_o_vocabulario_dele(self):
        numeros = self.pedir("/anki/stats/decks", {"decks": [{"deckName": FILTRADO, "lang": "en"}]})
        vocabulario = self.pedir("/anki/vocabulary", {"deck": FILTRADO, "lang": "en"})
        self.assertEqual((numeros["decks"][0]["cards"], vocabulario["totalCards"]), (1, 1))


class OEnvioQueCaiuDepoisDeANotaEntrarNoAnki(ComOBaralhoFiltrado):
    def cair_depois_de(self, notas, *linhas):
        self.desligar()
        self.filtrar(FILTRADO, False)
        colecao = ColecaoQueCaiDepoisDeGravar(self.anki, notas)
        self.ligar(colecao)
        self.conexao.criar(pedido(ID, *linhas, baralho=FILTRADO))
        self.assertTrue(colecao.caiu.wait(15))
        self.desligar()

    def voltar_com_o_baralho_filtrado(self):
        self.filtrar(FILTRADO, True)
        self.ligar(no_anki.ColecaoDoAnki(self.anki))
        return self.conexao.esperar(ID)

    def test_o_cartao_que_ja_esta_no_anki_nao_vira_falha_nem_e_pago_de_novo(self):
        self.cair_depois_de(2, FRASE, OUTRA_FRASE, TERCEIRA_FRASE)
        estado = self.voltar_com_o_baralho_filtrado()
        self.assertEqual((estado["status"], estado["lastError"]), ("partial", "anki_write_failed"))
        self.assertEqual((estado["successfulPhraseIds"], estado["failedPhraseIds"]), (IDS[:2], IDS[2:]))
        self.assertEqual((self.pagos(), self.onde_ficaram()), ((0, 0), [FILTRADO] * 2))

    def test_com_todos_os_cartoes_no_anki_o_envio_termina_inteiro(self):
        self.cair_depois_de(1, FRASE)
        estado = self.voltar_com_o_baralho_filtrado()
        self.assertEqual((estado["status"], estado["lastError"], estado["successfulPhraseIds"]), ("completed", None, IDS[:1]))
        self.assertEqual((self.pagos(), self.onde_ficaram()), ((0, 0), [FILTRADO]))


if __name__ == "__main__":
    unittest.main()
