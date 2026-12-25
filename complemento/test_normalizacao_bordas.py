import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import normalizacao


class APronunciaDepoisDaExplicacao(unittest.TestCase):
    def test_a_pronuncia_so_vale_antes_de_cada_rotulo_de_explicacao(self):
        for rotulo in ("Definition:", "Simple meaning:", "Other example:", "Trigger:"):
            with self.subTest(rotulo):
                self.assertEqual(normalizacao.extract_target_term("nothing bold", "word %s he said /x/" % rotulo, "en"), "")


if __name__ == "__main__":
    unittest.main()
