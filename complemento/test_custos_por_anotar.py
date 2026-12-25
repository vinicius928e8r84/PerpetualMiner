import contextlib
import os
import sys
import tempfile
import unittest
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import custos, envio
from complemento.custos_por_anotar import CustosDoEnvio, CustosPorAnotar
from complemento.ia_dos_cartoes import CORRECAO, PedidosDoTexto
from complemento.test_envio import ID, EnvioNoTeste, chats, pedido
from complemento.test_envio_retomada import TRES_FRASES
from complemento.test_teto_do_mes import EnvioNoTetoDoMes, esperando_o_teto, teto_de


@contextlib.contextmanager
def sem_onde_anotar(conexao, job_id):
    no_lugar_da_pasta = os.path.join(conexao.pasta, "custos", job_id)
    with open(no_lugar_da_pasta, "w", encoding="utf-8"):
        pass
    try:
        yield
    finally:
        os.remove(no_lugar_da_pasta)


def tentar_de_novo(conexao, job_id):
    conexao.pedir("POST", "/jobs/retry", corpo={"jobId": job_id})
    return conexao.esperar(job_id)


class OTextoPagoFicaQuandoOCustoNaoPodeSerAnotado(unittest.TestCase):
    def test_tres_frases_e_um_tentar_de_novo_pagam_tres_textos_e_o_teto_ve_o_gasto_antes_e_depois_de_anotar(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            with sem_onde_anotar(conexao, ID):
                conexao.criar(pedido(ID, *TRES_FRASES))
                conexao.esperar(ID)
                estado = tentar_de_novo(conexao, ID)
                pagos = len(chats(conexao.openai))
                sem_anotar = teto_de(conexao)[1]["spentUsd"]
            anotado = [teto_de(conexao)[1]["spentUsd"] for _ in range(2)]
            registros = conexao.conexao.fila.registros_de_custo(ID)
        self.assertEqual((pagos, estado["status"]), (3, "completed"))
        self.assertGreater(sem_anotar, 0)
        self.assertEqual(anotado, [sem_anotar, sem_anotar])
        self.assertEqual([registro["type"] for registro in registros], ["tokens", "image", "image_pipeline"] * 3)
        self.assertAlmostEqual(sum(registro.get("cost_usd", 0) for registro in registros), sem_anotar, places=6)

    def test_o_gasto_que_nao_foi_anotado_segura_o_envio_no_teto(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTetoDoMes(pasta) as conexao:
            conexao.conexao.teto.limite = lambda: 0.000001
            with sem_onde_anotar(conexao, ID):
                conexao.criar(pedido(ID, *TRES_FRASES))
                conexao.esperar(ID, lambda estado: esperando_o_teto(estado) or estado["status"] in ("completed", "partial", "failed"))
                parado = conexao.estado(ID)
                pagos = len(chats(conexao.openai))
        self.assertEqual((parado.get("waiting"), pagos), ({"reason": "monthly_cap"}, 1))

    def test_a_correcao_paga_pela_chave_tambem_volta_e_o_custo_dela_fica_guardado(self):
        class Provedores:
            @staticmethod
            def texto(cred, sistema, mensagem, **opcoes):
                return "She gave up smoking", {"entrada": 1000, "saida": 200}

        motor = type("Motor", (), {"provedores": Provedores, "cost_tracker": envio.motor_do_complemento().cost_tracker})
        with tempfile.TemporaryDirectory() as raiz:
            pasta, por_anotar = os.path.join(raiz, "envio"), CustosPorAnotar()
            with open(pasta, "w", encoding="utf-8"):
                pass
            pedidos = PedidosDoTexto(motor, {"modelo": "gpt-4o"}, CustosDoEnvio(pasta, por_anotar), "gpt-4o")
            texto = pedidos.do_caso(CORRECAO, False)("s", "m", "1-0")
            guardados = por_anotar.anotar_o_que_der()
        self.assertEqual(texto, "She gave up smoking")
        self.assertEqual([(registro["type"], registro["cost_usd"]) for registro in guardados], [("correction_tokens", 0.0045)])


class OQueFicouPorAnotar(unittest.TestCase):
    REGISTRO = {"date": "2026-10-12", "type": "tokens", "cost_usd": 0.5, "keyword": "1-0"}

    def test_a_linha_que_o_disco_cheio_cortou_nao_estraga_a_que_vem_depois(self):
        por_anotar = CustosPorAnotar()
        with tempfile.TemporaryDirectory() as pasta:
            with open(os.path.join(pasta, "costs.jsonl"), "w", encoding="utf-8") as arquivo:
                arquivo.write('{"date": "2026-10-12", "ty')
            por_anotar.guardar(pasta, self.REGISTRO)
            restantes = por_anotar.anotar_o_que_der()
            lidos = custos.registros(pasta)
        self.assertEqual((restantes, lidos), ([], [self.REGISTRO]))

    def test_o_que_foi_pago_no_mes_passado_nao_conta_no_teto_deste_mes(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, hoje=lambda: date(2026, 11, 1)) as conexao:
            with sem_onde_anotar(conexao, ID):
                conexao.conexao.ia.por_anotar.guardar(os.path.join(pasta, "custos", ID), self.REGISTRO)
                novembro = teto_de(conexao)[1]["spentUsd"]
                conexao.conexao.teto.hoje = lambda: date(2026, 10, 31)
                outubro = teto_de(conexao)[1]["spentUsd"]
        self.assertEqual((novembro, outubro), (0.0, 0.5))


if __name__ == "__main__":
    unittest.main()
