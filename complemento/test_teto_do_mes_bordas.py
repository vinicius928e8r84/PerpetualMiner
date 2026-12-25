import json
import os
import sys
import tempfile
import threading
import unittest
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import custos
from complemento.teto_do_mes import TETO_PADRAO, TetoDoMes


class FilaDeUmEnvio:
    def __init__(self, pasta, criado_em):
        self.pasta, self.criado_em = pasta, criado_em
        self.tranca = threading.RLock()
        self.despertador = threading.Event()

    def envios_dos_custos(self):
        return [{"jobId": "envio", "createdAt": self.criado_em}]

    def pasta_dos_custos(self, job_id):
        return os.path.join(self.pasta, job_id)

    def registros_de_custo(self, job_id):
        return custos.registros(self.pasta_dos_custos(job_id))


class OGastoDoMes(unittest.TestCase):
    def test_o_registro_sem_data_conta_no_dia_em_que_o_envio_foi_criado(self):
        hoje = date.today()
        with tempfile.TemporaryDirectory() as pasta:
            fila = FilaDeUmEnvio(pasta, hoje.isoformat() + "T10:00:00")
            os.makedirs(fila.pasta_dos_custos("envio"))
            with open(os.path.join(fila.pasta_dos_custos("envio"), "costs.jsonl"), "w", encoding="utf-8") as arquivo:
                arquivo.write(json.dumps({"type": "tokens", "cost_usd": 0.25}) + "\n")
            gasto = TetoDoMes(os.path.join(pasta, "teto.json"), fila, hoje=lambda: hoje).gasto()
        self.assertEqual(gasto, 0.25)


class AEscolhaDoTeto(unittest.TestCase):
    def test_escolher_o_valor_padrao_fica_gravado(self):
        with tempfile.TemporaryDirectory() as pasta:
            arquivo = os.path.join(pasta, "teto.json")
            TetoDoMes(arquivo, FilaDeUmEnvio(pasta, None)).definir(TETO_PADRAO)
            with open(arquivo, encoding="utf-8") as lido:
                self.assertEqual(json.load(lido), {"limitUsd": TETO_PADRAO})


if __name__ == "__main__":
    unittest.main()
