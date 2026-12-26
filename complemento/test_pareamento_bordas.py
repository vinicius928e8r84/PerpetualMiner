import datetime
import os
import sys
import tempfile
import time
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import pareamento
from complemento.test_harness import ConexaoNoTeste
from complemento.test_pareamento_concluir import Cenario, gastar_um_codigo
from complemento.test_pareamento_de_mentira import CLIENTE, CODIGO, PRIMEIRO, SEGREDO, UM_CLIENTE_NOVO, semear

CODIGO_ERRADO = "AAA-AAA"


class OPareamentoNasBordas(unittest.TestCase):
    def setUp(self):
        self.pasta = tempfile.TemporaryDirectory()
        self.addCleanup(self.pasta.cleanup)
        self.c = Cenario(self.pasta.name)
        self.addCleanup(self.c.p.parar)

    def test_a_janela_do_codigo_fecha_sozinha_quando_o_prazo_acaba(self):
        p = pareamento.Pareamento(self.c.arquivo, self.c.p._logger, pareamento.Fontes(sortear=lambda: CODIGO), na_tela=self.c.tela)
        self.addCleanup(p.parar)
        with mock.patch.object(pareamento, "VALIDADE_DO_CODIGO_S", 0.05):
            p.comecar()
        fim = time.monotonic() + 5
        while self.c.tela.aberta and time.monotonic() < fim:
            time.sleep(0.01)
        self.assertFalse(self.c.tela.aberta)

    def test_passado_o_bloqueio_sao_precisos_outros_tres_codigos_gastos_para_bloquear_de_novo(self):
        for _ in range(2):
            for _ in range(pareamento.CODIGOS_ESGOTADOS_PARA_BLOQUEAR):
                gastar_um_codigo(self.c.p, UM_CLIENTE_NOVO)
            self.assertEqual(self.c.p.comecar(), (429, {"error": "pairing_locked"}))
            self.c.hora[0] += pareamento.BLOQUEIO_S + 1

    def test_depois_de_parear_um_codigo_errado_do_mesmo_navegador_nao_devolve_o_segredo(self):
        self.c.p.comecar()
        self.assertEqual(self.c.p.concluir(CODIGO, UM_CLIENTE_NOVO, "")[0], 200)
        self.assertEqual(self.c.p.concluir(CODIGO_ERRADO, UM_CLIENTE_NOVO, ""), (410, {"error": "pairing_code_expired"}))

    def test_o_navegador_pareado_fica_gravado_com_o_nome_e_a_hora_em_utc(self):
        self.c.p.comecar()
        self.c.p.concluir(CODIGO, UM_CLIENTE_NOVO, "Meu Chrome")
        linha = self.c.arquivo_lido()["clientes"][0]
        criado = datetime.datetime.strptime(linha["criadoEm"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=datetime.timezone.utc)
        self.assertEqual(linha["nome"], "Meu Chrome")
        self.assertLess(abs((datetime.datetime.now(datetime.timezone.utc) - criado).total_seconds()), 60)

    def test_sem_a_janela_do_anki_concluir_nao_registra_erro(self):
        self.c.p.comecar()
        self.c.p.na_tela = None
        self.assertEqual(self.c.p.concluir(CODIGO, UM_CLIENTE_NOVO, "")[0], 200)
        self.assertEqual([linha for linha in self.c.log.linhas if linha[0] == "ERROR"], [])


class OPedidoRepetido(unittest.TestCase):
    def test_com_a_memoria_de_nonces_cheia_os_mais_novos_continuam_recusados(self):
        with tempfile.TemporaryDirectory() as pasta:
            arquivo = os.path.join(pasta, "pareamento.json")
            semear(arquivo)
            c = Cenario(pasta)
            p = c.p

            def verificar(cabecalhos):
                resposta = p.verificar("POST", "/jobs", b"{}", cabecalhos)
                return resposta.status, resposta.erro

            pedidos = [PRIMEIRO.assinar(p.sessao, "POST", "/jobs", b"{}") for _ in range(3)]
            with mock.patch.object(pareamento, "NONCES_LEMBRADOS", 2):
                self.assertEqual([verificar(pedido) for pedido in pedidos], [(200, None)] * 3)
                for mais_novo in (pedidos[2], pedidos[1]):
                    self.assertEqual(verificar(mais_novo), (401, "pairing_invalid"))


class ONonceForaDoFormato(unittest.TestCase):
    def test_o_pedido_assinado_com_nonce_curto_e_recusado_como_invalido(self):
        with tempfile.TemporaryDirectory() as pasta:
            semear(os.path.join(pasta, "pareamento.json"))
            p = Cenario(pasta).p
            resposta = p.verificar("POST", "/jobs", b"{}", PRIMEIRO.com_nonce("curto").assinar(p.sessao, "POST", "/jobs", b"{}"))
        self.assertEqual((resposta.status, resposta.erro), (401, "pairing_invalid"))


class OsCabecalhosQueAExtensaoManda(unittest.TestCase):
    def test_o_pedido_com_os_nomes_de_lib_pareamento_js_entra_e_a_resposta_leva_a_prova(self):
        with tempfile.TemporaryDirectory() as pasta, ConexaoNoTeste(pasta) as conexao:
            sessao, nonce = conexao.conexao.pareamento.sessao, "nonce-literal-0001"
            selo = pareamento.Selo(SEGREDO, sessao, nonce)
            status, cabecalhos, _ = conexao.pedir("POST", "/custos/teto", corpo_bruto="{}", assinar=False, cabecalhos={
                "Content-Type": "application/json",
                "X-PerpetualMiner-Cliente": CLIENTE,
                "X-PerpetualMiner-Sessao": sessao,
                "X-PerpetualMiner-Nonce": nonce,
                "X-PerpetualMiner-Assinatura": pareamento.assinatura_do_pedido(selo, "POST", "/custos/teto", b"{}"),
            })
        self.assertEqual(status, 200)
        self.assertIn("X-PerpetualMiner-Prova", cabecalhos)


if __name__ == "__main__":
    unittest.main()
