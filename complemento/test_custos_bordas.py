import os
import sys
import tempfile
import unittest
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import custos


class ACobrancaDaVoz(unittest.TestCase):
    def test_a_primeira_fala_cria_a_pasta_dos_custos_e_cada_fala_fica_anotada(self):
        with tempfile.TemporaryDirectory() as raiz:
            pasta = os.path.join(raiz, "custos", "envio")
            custos.anotar_a_voz(pasta, "tts-1", 40, 0.0000016)
            custos.anotar_a_voz(pasta, "tts-1-hd", 10, 0.0003)
            lidos = custos.registros(pasta)
        hoje = date.today().isoformat()
        self.assertEqual(lidos, [
            {"date": hoje, "type": "tts", "model": "tts-1", "characters": 40, "cost_usd": 0.000002},
            {"date": hoje, "type": "tts", "model": "tts-1-hd", "characters": 10, "cost_usd": 0.0003},
        ])


if __name__ == "__main__":
    unittest.main()
