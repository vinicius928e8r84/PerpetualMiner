import unittest
from pathlib import Path

import extract_prompts

PROMPTS = Path(__file__).resolve().parent / "prompts"
CENA_GRAVADA = (
    "A person is climbing a tall ladder against a house, reaching for the roof. Another person is holding the base of the ladder "
    "to keep it steady. The scene is outdoors, with a clear sky. Simple clear picture, no written text, no letters, no captions."
)


class LinhaDaImagemEmIngles(unittest.TestCase):
    def test_cada_prompt_do_ingles_pede_uma_cena_concreta_sem_texto_escrito_e_nunca_none(self):
        arquivos = sorted(PROMPTS.glob("en_*.txt"))
        self.assertEqual([a.stem for a in arquivos], ["en_avancado", "en_card", "en_iniciante", "en_intermediario"])
        for arquivo in arquivos:
            with self.subTest(prompt=arquivo.stem):
                prompt = " ".join(arquivo.read_text(encoding="utf-8").split())
                self.assertIn("Image: [ONE English sentence of 25 to 45 words describing one concrete everyday scene", prompt)
                self.assertIn('End the sentence with: "Simple clear picture, no written text, no letters, no captions."', prompt)
                self.assertIn('Never write "None".]', prompt)
                self.assertNotIn('write "None"]', prompt)

    def test_a_cena_que_o_modelo_escreveu_com_essa_instrucao_vira_o_pedido_da_imagem_inteira(self):
        cartao = "Back: ladder - /ˈlæd.ər/\n\nImage: " + CENA_GRAVADA + "\nGoogle Image Search Queries:\n1. ladder\n2. climbing ladder"
        self.assertEqual(extract_prompts.card_prompt(cartao), CENA_GRAVADA)


if __name__ == "__main__":
    unittest.main()
