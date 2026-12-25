import contextlib
import errno
import json
import os
import stat
import sys
import tempfile
import time
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import ID, INGLES, OUTRO_ID, EnvioNoTeste, chats, pedido

TRES_FRASES = ("give up : She gave up smoking", "keep running : They keep running", "run : They run away")
IDS_DAS_FRASES = [1760000000000, 1760000000001, 1760000000002]
SO_LEITURA, SEM_ACESSO = 0o500, 0
NAO_FAZER_NADA = lambda *_: None


@contextlib.contextmanager
def com_a_permissao(caminho, modo):
    antes = stat.S_IMODE(os.stat(caminho).st_mode)
    os.chmod(caminho, modo)
    try:
        yield
    finally:
        os.chmod(caminho, antes)


def tentar_de_novo(conexao, job_id=ID):
    status, _, corpo = conexao.pedir("POST", "/jobs/retry", corpo={"jobId": job_id})
    return status, json.loads(corpo)


def fim_de(estado):
    return estado["status"], estado["stage"], estado["lastError"], estado["successfulPhraseIds"], estado["failedPhraseIds"]


class NaPasta(unittest.TestCase):
    def setUp(self):
        guardada = tempfile.TemporaryDirectory()
        self.addCleanup(guardada.cleanup)
        self.pasta = guardada.name
        self.estados = os.path.join(self.pasta, "estado")

    def no_disco(self, job_id=ID):
        with open(os.path.join(self.estados, job_id + ".json"), encoding="utf-8") as arquivo:
            return json.load(arquivo)

    def esperar_no_disco(self, status, limite=10):
        fim = time.monotonic() + limite
        while time.monotonic() < fim:
            if self.no_disco()["status"] == status:
                return
            time.sleep(0.02)
        self.fail("o estado no disco ficou %r" % self.no_disco()["status"])


@unittest.skipIf(os.name == "nt" or os.geteuid() == 0, "o root e o Windows gravam na pasta sem permissão")
class ODiscoQueNaoGravaOEstado(NaPasta):
    def disco_que_falha_no_primeiro_texto(self, conexao):
        os.makedirs(self.estados, exist_ok=True)
        self.addCleanup(os.chmod, self.estados, 0o700)
        conexao.openai.antes_de_responder = lambda metodo, _: os.chmod(self.estados, SO_LEITURA if metodo == "POST" else 0o700)

    def disco_volta(self, conexao):
        conexao.openai.antes_de_responder = NAO_FAZER_NADA
        os.chmod(self.estados, 0o700)

    def test_o_envio_termina_com_um_motivo_e_tentar_de_novo_nao_paga_o_texto_pronto(self):
        colecao = ColecaoEmMemoria(INGLES)
        with EnvioNoTeste(self.pasta, colecao=colecao) as conexao:
            self.disco_que_falha_no_primeiro_texto(conexao)
            conexao.criar(pedido(ID, *TRES_FRASES))
            parado = conexao.esperar(ID)
            sem_disco = tentar_de_novo(conexao)
            ainda = conexao.estado(ID)
            pagos_na_falha = len(chats(conexao.openai))
            self.disco_volta(conexao)
            com_disco = tentar_de_novo(conexao)
            final = conexao.esperar(ID)
            pagos = len(chats(conexao.openai))
        self.assertEqual(fim_de(parado), ("failed", "failed", "internal_error", [], IDS_DAS_FRASES))
        self.assertEqual((sem_disco, fim_de(ainda)), ((500, {"error": "internal_error"}), fim_de(parado)))
        self.assertEqual(com_disco, (200, {"jobId": ID, "status": "queued"}))
        self.assertEqual(fim_de(final), ("completed", "completed", None, IDS_DAS_FRASES, []))
        self.assertEqual((pagos_na_falha, pagos, len(colecao.gravadas)), (1, 3, 3))

    def test_quando_o_disco_volta_o_motivo_e_gravado_sozinho_e_os_outros_envios_andam(self):
        with EnvioNoTeste(self.pasta) as conexao:
            self.disco_que_falha_no_primeiro_texto(conexao)
            conexao.criar(pedido(ID, *TRES_FRASES))
            conexao.esperar(ID)
            antes = self.no_disco()["status"]
            self.disco_volta(conexao)
            self.esperar_no_disco("failed")
            conexao.criar(pedido(OUTRO_ID, "give in : They gave in"))
            outro = conexao.esperar(OUTRO_ID)["status"]
        self.assertEqual((antes, fim_de(self.no_disco())), ("running", ("failed", "failed", "internal_error", [], IDS_DAS_FRASES)))
        self.assertEqual(outro, "completed")

    def test_a_conexao_que_sobe_com_o_disco_falho_retoma_o_envio_quando_ele_volta(self):
        for nome, modo in (("não grava", SO_LEITURA), ("não lê nem grava", SEM_ACESSO)):
            with self.subTest(nome), tempfile.TemporaryDirectory() as self.pasta:
                self.estados = os.path.join(self.pasta, "estado")
                colecao = ColecaoEmMemoria(INGLES)
                colecao.fechar()
                with EnvioNoTeste(self.pasta, colecao=colecao) as conexao:
                    conexao.criar(pedido(ID, TRES_FRASES[0]))
                    conexao.esperar(ID, lambda estado: estado["stage"] == "wait_anki")
                colecao.abrir()
                conexao = EnvioNoTeste(self.pasta, colecao=colecao)
                with com_a_permissao(self.estados, modo):
                    conexao.__enter__()
                try:
                    final = conexao.esperar(ID)
                    pagos = len(chats(conexao.openai))
                finally:
                    conexao.__exit__(None, None, None)
                self.assertEqual((final["status"], pagos, len(colecao.gravadas)), ("completed", 1, 1))


class ODiscoCheioNaHoraDeGravarOTextoPago(NaPasta):
    def test_tentar_de_novo_grava_o_texto_que_ja_foi_pago(self):
        with EnvioNoTeste(self.pasta) as conexao:
            motor = conexao.conexao.fila.motor.generate_cards
            with mock.patch.object(motor, "_write_card", side_effect=OSError(errno.ENOSPC, "disco cheio")):
                conexao.criar(pedido(ID, *TRES_FRASES))
                parado = conexao.esperar(ID)
            conexao.criar(pedido(OUTRO_ID, "give in : They gave in"))
            conexao.esperar(OUTRO_ID)
            tentar_de_novo(conexao)
            final = conexao.esperar(ID)
            pagos = len(chats(conexao.openai))
        self.assertEqual((parado["status"], parado["lastError"], final["status"]), ("failed", "internal_error", "completed"))
        self.assertEqual(pagos, 4)

    def test_apagar_tudo_esquece_o_texto_pago_que_so_estava_na_memoria(self):
        with EnvioNoTeste(self.pasta) as conexao:
            fila = conexao.conexao.fila
            with mock.patch.object(fila.motor.generate_cards, "_write_card", side_effect=OSError(errno.ENOSPC, "disco cheio")):
                conexao.criar(pedido(ID, *TRES_FRASES))
                conexao.esperar(ID)
            antes = repr(vars(fila.textos_pagos))
            conexao.pedir("POST", "/jobs/apagar-frases", corpo={})
            depois = repr(vars(fila.textos_pagos))
        self.assertIn("She gave up smoking", antes)
        self.assertNotIn("She gave up smoking", depois)


if __name__ == "__main__":
    unittest.main()
