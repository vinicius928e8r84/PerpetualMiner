import logging
import os
import sys
import tempfile
import unittest
from datetime import datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import envio as do_envio
from complemento.test_envio import pedido
from complemento.test_envio_fila import ID, LINHA, MOTOR, PastaDoEnvio, um_pedido
from complemento.test_pareamento_concluir import LogDeMentira


class AHoraDoEnvio(unittest.TestCase):
    def test_o_envio_novo_guarda_a_hora_local_com_o_fuso(self):
        with tempfile.TemporaryDirectory() as pasta:
            envio = PastaDoEnvio(pasta)
            self.assertEqual(envio.fila.criar(pedido(ID, LINHA))[0], 201)
            guardado, estado = envio.ler("fila"), envio.fila.mudar(ID, lambda _: None)
        for campo in (guardado["createdAt"], estado["updatedAt"]):
            quando = datetime.fromisoformat(campo)
            self.assertEqual(quando.utcoffset(), datetime.now().astimezone().utcoffset())
            self.assertLess(abs(datetime.now().astimezone() - quando), timedelta(minutes=1))


class OPedidoDoEnvio(unittest.TestCase):
    def test_um_id_que_sai_da_pasta_da_fila_nao_le_arquivo_nenhum(self):
        with tempfile.TemporaryDirectory() as pasta:
            envio = PastaDoEnvio(pasta)
            envio.gravar(os.path.join(envio.dados.raiz, "fora.json"), {"segredo": "de fora"})
            self.assertIsNone(envio.fila.pedido("../fora"))

    def test_o_estado_refeito_do_pedido_fica_registrado_no_log(self):
        log = LogDeMentira()
        logger = logging.getLogger("fila-do-envio-bordas")
        logger.handlers, logger.propagate = [log], False
        logger.setLevel(logging.DEBUG)
        with tempfile.TemporaryDirectory() as pasta:
            envio = PastaDoEnvio(pasta).com(um_pedido(ID, {"phraseId": 1, "line": LINHA}))
            do_envio.Fila(envio.dados, MOTOR, logger).estado_ou_refazer(ID)
        self.assertEqual(log.linhas, [("INFO", "Envio %s: o estado faltava e foi refeito do pedido" % ID)])


if __name__ == "__main__":
    unittest.main()
