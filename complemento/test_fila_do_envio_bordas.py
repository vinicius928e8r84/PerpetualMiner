import os
import sys
import tempfile
import unittest
from datetime import datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento.test_envio import pedido
from complemento.test_envio_fila import ID, LINHA, PastaDoEnvio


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


if __name__ == "__main__":
    unittest.main()
