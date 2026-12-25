import contextlib
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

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
        self.assertEqual([registro["type"] for registro in registros], ["tokens"] * 3)
        self.assertAlmostEqual(sum(registro["cost_usd"] for registro in registros), sem_anotar, places=6)

    def test_o_gasto_que_nao_foi_anotado_segura_o_envio_no_teto(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTetoDoMes(pasta) as conexao:
            conexao.conexao.teto.limite = lambda: 0.000001
            with sem_onde_anotar(conexao, ID):
                conexao.criar(pedido(ID, *TRES_FRASES))
                conexao.esperar(ID, lambda estado: esperando_o_teto(estado) or estado["status"] in ("completed", "partial", "failed"))
                parado = conexao.estado(ID)
                pagos = len(chats(conexao.openai))
        self.assertEqual((parado.get("waiting"), pagos), ({"reason": "monthly_cap"}, 1))


if __name__ == "__main__":
    unittest.main()
