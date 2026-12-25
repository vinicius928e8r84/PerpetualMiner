import os
import sys
import tempfile
import unittest
from datetime import datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import retencao_dos_envios
from complemento.test_envio_fila import ID, PastaDoEnvio, um_estado, um_pedido

MUITO_DEPOIS = datetime.now().astimezone() + timedelta(days=3650)


class SoOArquivoDeEnvioEVarrido(unittest.TestCase):
    def terminado(self, pasta, job_id):
        envio = PastaDoEnvio(pasta)
        return envio.com(um_pedido(job_id), um_estado(job_id, "completed", {}), job_id=job_id)

    def test_o_json_cujo_nome_nao_e_de_um_envio_fica(self):
        with tempfile.TemporaryDirectory() as pasta:
            envio = self.terminado(pasta, "anotacoes")
            apagados = retencao_dos_envios.reter(envio.fila, MUITO_DEPOIS)
            ficaram = (envio.ler("fila", "anotacoes") is not None, envio.ler("estado", "anotacoes") is not None)
        self.assertEqual((apagados, ficaram), ([], (True, True)))

    @unittest.skipUnless(os.name == "posix", "criar link no Windows pede privilégio")
    def test_o_link_com_nome_de_envio_fica(self):
        with tempfile.TemporaryDirectory() as pasta:
            envio = self.terminado(pasta, ID)
            links = []
            for onde in (envio.dados.fila, envio.dados.estado):
                original = os.path.join(onde, ID + ".json")
                guardado = os.path.join(pasta, "%d-guardado.json" % len(links))
                os.replace(original, guardado)
                os.symlink(guardado, original)
                links.append(original)
            apagados = retencao_dos_envios.reter(envio.fila, MUITO_DEPOIS)
            ficaram = [os.path.islink(link) for link in links]
        self.assertEqual((apagados, ficaram), ([], [True, True]))


if __name__ == "__main__":
    unittest.main()
