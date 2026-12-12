import json
import unittest
from pathlib import Path

import generate_cards

CONJUNTO = Path(__file__).resolve().parent.parent / "docs" / "pesquisas" / "conjunto-de-teste" / "frases.json"


def _frases_em_ingles():
    frases = json.loads(CONJUNTO.read_text(encoding="utf-8"))["frases"]
    return [frase for frase in frases if frase["idioma"] == "en"]


class ConjuntoDeTesteTests(unittest.TestCase):
    def test_o_termo_de_cada_frase_em_ingles_esta_na_frase_como_o_motor_o_aceita(self):
        for frase in _frases_em_ingles():
            with self.subTest(id=frase["id"], termo=frase["termo"]):
                self.assertTrue(generate_cards._phrase_holds_the_keyword(frase["frase"], frase["termo"]))

    def test_o_cartao_certo_de_uma_frase_do_conjunto_passa_na_validacao_do_motor(self):
        frase = next(f for f in _frases_em_ingles() if f["id"] == "en-21")
        cartao = f"Front: Don't *give up* now, you're closer than you think.\n\nBack: {frase['termo']} - /x/\n"

        self.assertEqual(frase["termo"], "give up")
        self.assertTrue(generate_cards._validate_keyword(cartao, frase["termo"]))


if __name__ == "__main__":
    unittest.main()
