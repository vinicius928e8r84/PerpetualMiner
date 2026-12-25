import json
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import baralhos, envio
from complemento.motor_do_cartao import Cartao
from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import ID, INGLES, EnvioNoTeste, pedido
from complemento.test_envio_fila import FRASE
from complemento.test_envio_trabalho import UmEnvioDeDoisCartoes

TRES = ("give up : She gave up smoking", "keep running : They keep running", "run : They run away")
DISCO_CHEIO = OSError(28, "No space left on device")
MEIO_EMOJI = UnicodeEncodeError("utf-8", "\ud83d", 0, 1, "surrogates not allowed")


class AnkiQueRecusa(ColecaoEmMemoria):
    def __init__(self, erro, so_a_tentativa=None):
        super().__init__(INGLES)
        self.erro, self.so_a_tentativa, self.tentativas = erro, so_a_tentativa, 0

    def gravar_cartao(self, nota, frente):
        self.tentativas += 1
        if self.erro and self.so_a_tentativa in (None, self.tentativas):
            raise self.erro
        return super().gravar_cartao(nota, frente)


def pagos(conexao):
    return len(conexao.openai.chats), len(conexao.openai.imagens)


def dos_cartoes(estado):
    return [(cartao["status"], cartao["error"]) for cartao in estado["cards"].values()]


def tentar_de_novo(conexao):
    status, _, corpo = conexao.pedir("POST", "/jobs/retry", corpo={"jobId": ID})
    assert (status, json.loads(corpo)["status"]) == (200, "queued"), corpo
    return conexao.esperar(ID)


class SemOndeGravarOEnvioParaDePagar(unittest.TestCase):
    def test_o_tipo_de_nota_apagado_no_meio_para_o_envio_no_primeiro_cartao(self):
        colecao = ColecaoEmMemoria(INGLES)
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, colecao=colecao) as conexao:
            conexao.openai.antes_de_responder = lambda *_: colecao._tipos.pop("PerpetualMiner Inglês", None)
            conexao.criar(pedido(ID, *TRES))
            estado = conexao.esperar(ID)
            gasto = pagos(conexao)
        self.assertEqual(gasto, (1, 1))
        self.assertEqual((estado["status"], estado["lastError"]), ("failed", "note_type_missing"))
        self.assertEqual(dos_cartoes(estado), [("failed", "note_type_missing"), ("pending", None), ("pending", None)])

    def test_com_o_disco_cheio_cada_tentativa_para_no_primeiro_e_com_espaco_os_tres_chegam(self):
        colecao = AnkiQueRecusa(DISCO_CHEIO)
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, colecao=colecao) as conexao:
            conexao.criar(pedido(ID, *TRES))
            estado = conexao.esperar(ID)
            primeira = pagos(conexao)
            tentar_de_novo(conexao)
            textos, imagens = pagos(conexao)
            colecao.erro = None
            fim = tentar_de_novo(conexao)
            textos_do_fim = pagos(conexao)[0]
        self.assertEqual((primeira, textos), ((1, 1), 1))
        self.assertLessEqual(imagens, 2)
        self.assertEqual((estado["status"], estado["lastError"], len(estado["failedPhraseIds"])), ("failed", "anki_write_failed", 3))
        self.assertEqual(dos_cartoes(estado), [("failed", "anki_write_failed"), ("pending", None), ("pending", None)])
        self.assertEqual((fim["status"], fim["lastError"], len(colecao.gravadas), textos_do_fim), ("completed", None, 3, 3))

    def test_o_que_ja_chegou_fica_e_o_envio_termina_em_parte(self):
        colecao = AnkiQueRecusa(DISCO_CHEIO, so_a_tentativa=2)
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, colecao=colecao) as conexao:
            conexao.criar(pedido(ID, *TRES))
            estado = conexao.esperar(ID)
            gasto = pagos(conexao)
        self.assertEqual((estado["status"], estado["lastError"], gasto), ("partial", "anki_write_failed", (2, 2)))
        self.assertEqual(dos_cartoes(estado), [("added", None), ("failed", "anki_write_failed"), ("pending", None)])


class ARecusaSoDeUmCartao(unittest.TestCase):
    def test_o_cartao_com_conteudo_que_o_anki_nao_guarda_falha_sozinho(self):
        for erro in (MEIO_EMOJI, TypeError("bad argument type for built-in operation")):
            colecao = AnkiQueRecusa(erro, so_a_tentativa=1)
            with self.subTest(type(erro).__name__), tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, colecao=colecao) as conexao:
                conexao.criar(pedido(ID, *TRES))
                estado = conexao.esperar(ID)
                self.assertEqual((estado["status"], estado["lastError"], len(colecao.gravadas)), ("partial", "anki_write_failed", 2))
                self.assertEqual(dos_cartoes(estado), [("failed", "anki_write_failed"), ("added", None), ("added", None)])


class OsTextosProntosDeUmEnvioAntigo(unittest.TestCase):
    def _com_os_dois_textos_prontos(self, codigo):
        envio_ = UmEnvioDeDoisCartoes(self)
        for posicao in range(2):
            cartao_id = "%d-%d" % (FRASE, posicao)
            envio_.motor.escrever(Cartao(cartao_id, "", "", {}, {}, ID), None)
            envio_.trabalho._cartao(ID, cartao_id, status="failed", error=codigo)
        envio_.motor.ao_montar = envio_.ver()
        return envio_

    def test_depois_da_recusa_o_seguinte_nao_e_montado_nem_espera_o_teto(self):
        for erro, codigo in ((DISCO_CHEIO, "anki_write_failed"), (baralhos.TipoDeNotaAusente(), "note_type_missing")):
            with self.subTest(codigo), mock.patch.object(envio.IaDoEnvio, "conferir_o_teto") as teto:
                envio_ = self._com_os_dois_textos_prontos(codigo)
                with mock.patch.object(envio_.colecao, "gravar_cartao", side_effect=erro):
                    fim = envio_.fazer()
                self.assertEqual((fim[:2], len(envio_.visto), teto.call_count), (("failed", codigo), 1, 1))

    def test_quando_o_anki_volta_a_gravar_os_dois_chegam(self):
        envio_ = self._com_os_dois_textos_prontos("anki_write_failed")
        self.assertEqual((envio_.fazer()[:2], len(envio_.colecao.gravadas)), (("completed", None), 2))


if __name__ == "__main__":
    unittest.main()
