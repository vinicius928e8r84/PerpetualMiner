import unittest
from pathlib import Path

from image_queries import _extract_multiline_image_queries

PROMPTS = Path(__file__).resolve().parent / "prompts"
CONSULTAS_PEDIDAS = [
    "Main visible object or action, in English words",
    "Common synonym of query 1, in English words",
    "Concrete symbol of the meaning, in English words",
    "Person's action or facial expression, in English words",
    "Broader everyday scene, in English words",
    "Literal image of the expression, or another common wording, in English words",
]


class ConsultasDeImagemNosPrompts(unittest.TestCase):
    def test_todo_prompt_de_cartao_pede_seis_consultas_curtas_em_ingles_do_sentido_e_a_sexta_e_a_literal_quando_a_expressao_tem_imagem(self):
        arquivos = sorted(PROMPTS.glob("en_*.txt")) + sorted(PROMPTS.glob("ru_*.txt"))
        self.assertEqual(len(arquivos), 8)
        for arquivo in arquivos:
            with self.subTest(prompt=arquivo.stem):
                texto = arquivo.read_text(encoding="utf-8")
                self.assertEqual(_extract_multiline_image_queries(texto), CONSULTAS_PEDIDAS)
                prompt = " ".join(texto.split())
                for regra in (
                    "Each query has 1 to 3 words",
                    "Queries 1 to 5 search the MEANING of the target in this sentence, never the literal words of an idiom",
                    '"a piece of cake" -> "slice of cake"',
                ):
                    self.assertIn(regra, prompt)
                self.assertNotRegex(prompt, r"(?i)\bfour (English|queries)")


if __name__ == "__main__":
    unittest.main()
