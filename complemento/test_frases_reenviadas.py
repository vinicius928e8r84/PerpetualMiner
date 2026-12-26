import json
import os
import sys
import tempfile
import unittest
from datetime import datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import retencao_dos_envios
from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import ID, OUTRO_ID, EnvioNoTeste, chats, pedido
from complemento.test_fila_ilegivel import arquivo_da_fila, corromper, ids_na_fila
from complemento.test_retencao_dos_envios import envelhecer

FUMAR, CORRER = "give up : She gave up smoking", "keep running : They keep running"


def criado_ha(pasta, job_id, dias):
    caminho = os.path.join(pasta, "fila", job_id + ".json")
    with open(caminho, encoding="utf-8") as arquivo:
        guardado = json.load(arquivo)
    guardado["createdAt"] = (datetime.now().astimezone() - timedelta(days=dias)).isoformat(timespec="seconds")
    corromper(caminho, json.dumps(guardado).encode("utf-8"))


class AFilaRefeitaNaoRepeteAFraseReenviada(unittest.TestCase):
    def setUp(self):
        guardada = tempfile.TemporaryDirectory()
        self.addCleanup(guardada.cleanup)
        self.pasta = guardada.name
        self.colecao = ColecaoEmMemoria({"baralhos": [{"nome": "Inglês"}, {"nome": "Outro"}]})

    def perder_da_fila(self, corpo):
        with EnvioNoTeste(self.pasta, trabalhando=False) as conexao:
            conexao.criar(corpo)
        corromper(arquivo_da_fila(self.pasta), b'{"jobs": []}')
        criado_ha(self.pasta, corpo["jobId"], 40)

    def enviar(self, corpo, depois=lambda conexao: None):
        with EnvioNoTeste(self.pasta, colecao=self.colecao) as conexao:
            conexao.criar(corpo)
            self.assertEqual(conexao.esperar(corpo["jobId"])["status"], "completed")
            depois(conexao)

    def corromper_a_fila_e_esperar(self, job_id):
        corromper(arquivo_da_fila(self.pasta), b"{")
        with EnvioNoTeste(self.pasta, colecao=self.colecao) as conexao:
            fim = conexao.esperar(job_id)
            return fim["status"], fim["duplicatePhraseIds"], len(chats(conexao.openai)), conexao.log()

    def cartoes(self):
        return sorted((nota["baralho"], nota["campos"]["Palavra"].split(" - ")[0]) for nota in self.colecao.gravadas)

    def test_o_envio_perdido_cuja_frase_foi_reenviada_termina_sem_pagar_nem_criar_outro_cartao(self):
        self.perder_da_fila(pedido(ID, FUMAR))
        self.enviar(pedido(OUTRO_ID, FUMAR, baralho="Outro"))
        status, duplicadas, pagos, log = self.corromper_a_fila_e_esperar(ID)
        self.assertEqual((status, duplicadas, pagos), ("completed", [1760000000000], 0))
        self.assertEqual((self.cartoes(), ids_na_fila(self.pasta)), ([("Outro", "give up")], [ID, OUTRO_ID]))
        self.assertIn("Envio %s: 1 Cartões não são feitos de novo" % ID, log)

    def test_a_frase_do_envio_perdido_que_nao_foi_reenviada_ainda_vira_cartao(self):
        self.perder_da_fila(pedido(ID, FUMAR, CORRER))
        self.enviar(pedido(OUTRO_ID, FUMAR, baralho="Outro"))
        status, duplicadas, pagos, _ = self.corromper_a_fila_e_esperar(ID)
        self.assertEqual((status, duplicadas, pagos), ("completed", [1760000000000], 1))
        self.assertEqual(self.cartoes(), [("Inglês", "keep running"), ("Outro", "give up")])

    def test_o_reenvio_que_a_retencao_ja_apagou_ainda_conta(self):
        def reter(conexao):
            envelhecer(conexao, OUTRO_ID, 31)
            self.assertEqual(retencao_dos_envios.reter(conexao.conexao.fila), [OUTRO_ID])

        self.perder_da_fila(pedido(ID, FUMAR))
        self.enviar(pedido(OUTRO_ID, FUMAR, baralho="Outro"), depois=reter)
        status, _, pagos, _ = self.corromper_a_fila_e_esperar(ID)
        self.assertEqual((status, pagos, self.cartoes()), ("completed", 0, [("Outro", "give up")]))

    def test_o_envio_mais_novo_da_mesma_frase_que_esperava_na_fila_ainda_vira_cartao(self):
        self.enviar(pedido(ID, FUMAR))
        criado_ha(self.pasta, ID, 1)
        with EnvioNoTeste(self.pasta, trabalhando=False) as conexao:
            conexao.criar(pedido(OUTRO_ID, FUMAR, baralho="Outro"))
        status, duplicadas, pagos, _ = self.corromper_a_fila_e_esperar(OUTRO_ID)
        self.assertEqual((status, duplicadas, pagos), ("completed", [], 1))
        self.assertEqual(self.cartoes(), [("Inglês", "give up"), ("Outro", "give up")])

    def test_o_envio_que_ja_tinha_falhado_continua_como_terminou(self):
        with EnvioNoTeste(self.pasta, colecao=self.colecao) as conexao:
            conexao.openai.recusar_o_chat_de("give up", 429, "rate_limit_exceeded")
            conexao.criar(pedido(ID, FUMAR))
            antes = conexao.esperar(ID)
        criado_ha(self.pasta, ID, 1)
        self.enviar(pedido(OUTRO_ID, FUMAR, baralho="Outro"))
        self.corromper_a_fila_e_esperar(OUTRO_ID)
        with EnvioNoTeste(self.pasta, trabalhando=False) as conexao:
            depois = conexao.estado(ID)
        self.assertEqual((antes["status"], depois), ("failed", antes))


if __name__ == "__main__":
    unittest.main()
