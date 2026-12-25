import os
import sys
import tempfile
import time
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import baralhos
from complemento.test_colecao_em_memoria import ColecaoEmMemoria, NotaAGravar
from complemento.test_envio import ID, INGLES, EnvioNoTeste, chats, pedido

LINHA = "gave up : She gave up smoking"
FRENTE = "She <b>gave up</b> smoking"
CARTAO = "1760000000000-0"


def com_a_nota(baralho="Inglês", **nota):
    return ColecaoEmMemoria({"baralhos": [{"nome": "Inglês"}, {"nome": baralho, "notas": [dict({"frente": FRENTE, "verso": "x"}, **nota)]}]})


class ColecaoQueMudaNaConferencia(ColecaoEmMemoria):
    def __init__(self, descricao, antes=None, depois=None):
        super().__init__(descricao)
        self.antes, self.depois = antes, depois

    def situacao_do_cartao(self, guid, baralho, frente):
        antes, self.antes = self.antes, None
        if antes:
            antes(self, guid)
        situacao = super().situacao_do_cartao(guid, baralho, frente)
        depois, self.depois = self.depois, None
        if depois:
            depois(self, guid)
        return situacao


def outra_nota_igual(colecao, guid):
    ColecaoEmMemoria.adicionar_nota(colecao, NotaAGravar("Inglês", "Básico", {"Frente": FRENTE, "Verso": "x"}, [], "de-outro"))


class OCartaoRepetido(unittest.TestCase):
    def enviar(self, colecao, *linhas):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, colecao=colecao) as conexao:
            conexao.openverse.fotos = {"gave up": ["foto-a"]}
            conexao.criar(pedido(ID, *(linhas or (LINHA,))))
            estado = conexao.esperar(ID)
            self.textos = len(chats(conexao.openai))
            self.gastos = {
                "voz": len(conexao.voz.pedidos), "busca": len(conexao.openverse.buscas),
                "juiz": len(conexao.openai.juizes), "imagem": len(conexao.openai.imagens),
            }
        return estado

    def assert_nada_pago_alem_do_texto(self):
        self.assertEqual(self.gastos, {"voz": 0, "busca": 0, "juiz": 0, "imagem": 0})

    def test_o_repetido_termina_duplicate_sem_pedir_voz_foto_juiz_nem_imagem(self):
        estado = self.enviar(com_a_nota())
        self.assertEqual((estado["status"], estado["cards"][CARTAO]["status"], estado["duplicatePhraseIds"]), ("completed", "duplicate", [1760000000000]))
        self.assert_nada_pago_alem_do_texto()

    def test_o_repetido_de_um_subbaralho_tambem_para_antes_de_pagar(self):
        estado = self.enviar(com_a_nota("Inglês::Séries"))
        self.assertEqual(estado["cards"][CARTAO]["status"], "duplicate")
        self.assert_nada_pago_alem_do_texto()

    def test_a_mesma_frente_em_outro_baralho_nao_e_repetida(self):
        estado = self.enviar(com_a_nota("Outro"))
        self.assertEqual(estado["cards"][CARTAO]["status"], "added")

    def test_o_cartao_novo_sai_com_os_mesmos_pedidos_de_antes(self):
        colecao = ColecaoEmMemoria(INGLES)
        estado = self.enviar(colecao)
        self.assertEqual((estado["cards"][CARTAO]["status"], len(colecao.gravadas), self.textos), ("added", 1, 1))
        self.assertEqual((self.gastos["voz"], self.gastos["juiz"], self.gastos["imagem"]), (2, 1, 0))
        self.assertGreater(self.gastos["busca"], 0)

    def test_a_segunda_de_duas_frases_iguais_no_mesmo_envio_nao_paga_nada(self):
        self.enviar(ColecaoEmMemoria(INGLES))
        de_uma = self.gastos
        colecao = ColecaoEmMemoria(INGLES)
        estado = self.enviar(colecao, LINHA, LINHA)
        self.assertEqual([cartao["status"] for cartao in estado["cards"].values()], ["added", "duplicate"])
        self.assertEqual((len(colecao.gravadas), self.gastos), (1, de_uma))

    def test_o_repetido_que_entra_durante_a_montagem_ainda_e_pego_na_gravacao(self):
        colecao = ColecaoQueMudaNaConferencia(INGLES, depois=outra_nota_igual)
        estado = self.enviar(colecao)
        self.assertEqual(estado["cards"][CARTAO]["status"], "duplicate")
        self.assertEqual([nota["guid"] for nota in colecao.gravadas], ["de-outro"])
        self.assertEqual(self.gastos["voz"], 2)

    def test_o_cartao_que_este_envio_ja_gravou_continua_added_e_nao_vira_repetido_de_si_mesmo(self):
        def a_gravacao_atrasada(colecao, guid):
            colecao.adicionar_nota(NotaAGravar("Inglês", "Básico", {"Frente": FRENTE, "Verso": "x"}, [], guid))

        estado = self.enviar(ColecaoQueMudaNaConferencia(INGLES, antes=a_gravacao_atrasada))
        self.assertEqual((estado["cards"][CARTAO]["status"], estado["duplicatePhraseIds"]), ("added", []))
        self.assertTrue(estado["cards"][CARTAO]["guid"])
        self.assert_nada_pago_alem_do_texto()

    def test_a_leitura_que_quebra_falha_so_este_cartao_como_na_gravacao(self):
        def quebrar(colecao, guid):
            raise RuntimeError("banco")

        estado = self.enviar(ColecaoQueMudaNaConferencia(INGLES, antes=quebrar), LINHA, "late : Better late than never")
        self.assertEqual([(c["status"], c["error"]) for c in estado["cards"].values()], [("failed", "anki_write_failed"), ("added", None)])


class OAnkiQueNaoResponde(unittest.TestCase):
    def test_a_conferencia_espera_o_anki_sem_pagar_e_continua_quando_ele_volta(self):
        ocupado = [True]

        class Ocupada(ColecaoEmMemoria):
            def situacao_do_cartao(self, *argumentos):
                if ocupado[0]:
                    raise baralhos.ColecaoIndisponivel("anki_busy")
                return super().situacao_do_cartao(*argumentos)

        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, colecao=Ocupada(INGLES)) as conexao:
            conexao.criar(pedido(ID, LINHA))
            conexao.esperar(ID, lambda estado: estado["stage"] == "wait_anki")
            time.sleep(0.2)
            durante = conexao.estado(ID)["status"], len(conexao.voz.pedidos), len(conexao.openverse.buscas)
            ocupado[0] = False
            final = conexao.esperar(ID)
            textos = len(chats(conexao.openai))
        self.assertEqual(durante, ("running", 0, 0))
        self.assertEqual((final["cards"][CARTAO]["status"], textos), ("added", 1))


if __name__ == "__main__":
    unittest.main()
