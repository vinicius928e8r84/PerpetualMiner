import unittest

from texto_na_imagem import letras_legiveis, texto_demais


def _leitor(*trechos):
    return lambda imagem: list(trechos)


def _leitor_quebrado(imagem):
    raise RuntimeError("o leitor parou")


class LetrasLegiveis(unittest.TestCase):
    def test_soma_as_letras_de_todos_os_trechos(self):
        self.assertEqual(letras_legiveis(["OPEN", "bakery"]), 10)

    def test_numero_espaco_e_pontuacao_nao_sao_letra(self):
        self.assertEqual(letras_legiveis(["Rua 25, loja 100!", "..."]), 7)

    def test_letra_russa_conta_e_o_acento_de_tonicidade_nao(self):
        self.assertEqual(letras_legiveis(["хле́б"]), 4)

    def test_sem_texto_na_imagem_sao_zero_letras(self):
        self.assertEqual(letras_legiveis([]), 0)
        self.assertEqual(letras_legiveis(None), 0)


class TextoDemais(unittest.TestCase):
    def test_trinta_e_nove_letras_passam(self):
        self.assertFalse(texto_demais(_leitor("a" * 20, "b" * 19), "placa.png"))

    def test_quarenta_letras_sao_recusadas(self):
        self.assertTrue(texto_demais(_leitor("a" * 20, "b" * 20), "placa.png"))

    def test_o_leitor_recebe_a_imagem_uma_vez(self):
        lidas = []
        texto_demais(lambda imagem: lidas.append(imagem), "placa.png")
        self.assertEqual(lidas, ["placa.png"])

    def test_leitor_que_falha_nao_recusa_a_imagem_e_deixa_aviso(self):
        with self.assertLogs("perpetualminer.motor", "WARNING") as avisos:
            self.assertFalse(texto_demais(_leitor_quebrado, "placa.png"))
        self.assertIn("RuntimeError", avisos.output[0])
        self.assertNotIn("placa.png", avisos.output[0])


if __name__ == "__main__":
    unittest.main()
