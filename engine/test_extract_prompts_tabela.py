"""O prompt de imagem de um Cartão (`extract_prompts.py`), gravado com o código de antes da refatoração do CodeScene.

Cada linha é o texto de um Cartão e o prompt que sai dele: a linha `Image:`, senão a primeira consulta de busca com o pedido de não escrever texto na imagem, senão vazio.
"""

import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest import mock

import extract_prompts

SEM_TEXTO = ". Simple clear picture, no written text, no letters, no captions."

CASOS_DE_PROMPT = [
    ("a linha Image vence a consulta de busca", "Image: a red door\nImage Search Query: door", "a red door"),
    ("a linha Image em negrito perde os asteriscos", "**Image:** a red door**", "a red door"),
    ("Image none cai para a consulta", "Image: None.\nImage Search Query: door", "door" + SEM_TEXTO),
    ("Image n/a cai para a consulta", "Image: N/A\nGoogle Image Search: door", "door" + SEM_TEXTO),
    ("sem Image e sem consulta sai vazio", "Front: oi\nBack: hi", ""),
    ("o bloco de consultas devolve a primeira", "Image: none\nGoogle Image Search Queries:\n1. eye\n2. person looking", "eye" + SEM_TEXTO),
    ("o título do bloco aceita negrito e caixa", "**image search queries:**\n- first\n- second", "first" + SEM_TEXTO),
    ("a lista com letra perde o marcador", "Image search queries:\nb) witness\nc) other", "witness" + SEM_TEXTO),
    ("a lista com parêntese perde o marcador", "Image search queries:\n2) eye", "eye" + SEM_TEXTO),
    ("a linha sem marcador vale inteira", "Image search queries:\n**plain words**", "plain words" + SEM_TEXTO),
    ("o bloco pula a linha que só tem asteriscos e a de um traço", "Image search queries:\n**\n- \nreal", "real" + SEM_TEXTO),
    ("o bloco acaba na linha em branco", "Image search queries:\n\nafter blank\nImage Search Query: single", "single" + SEM_TEXTO),
    ("o bloco acaba no próximo rótulo", "Image search queries:\nNotes: x\nGoogle Image Search: single", "single" + SEM_TEXTO),
    ("o bloco vazio cai para a linha única", "Image search queries:\nImage Search Query: single", "single" + SEM_TEXTO),
    ("só o primeiro título de bloco conta", "Image search queries:\n\nGoogle image search queries:\nsecond", ""),
    ("a linha única em negrito perde os asteriscos", "**Google Image Search:** door**", "door" + SEM_TEXTO),
    ("a linha única none é descartada", "Image Search Query: none", ""),
    ("a linha única n/a é descartada", "Image Search Query: n/a", ""),
    ("o título do bloco sem dois pontos não conta", "Image search queries\n- eye", ""),
    ("Image none entre aspas cai para a consulta", "Image: \"None\"\nImage Search Query: door", "door" + SEM_TEXTO),
    ("Image none entre colchetes cai para a consulta", "Image: [None.]\nImage Search Query: door", "door" + SEM_TEXTO),
    ("a consulta com ponto não dobra o ponto", "Image: None\nImage Search Query: door.", "door" + SEM_TEXTO),
    ("Image none entre parênteses cai para a consulta", "Image: (None)\nImage Search Query: door", "door" + SEM_TEXTO),
    ("none na lista de consultas é pulado", "Image: None\nGoogle Image Search Queries:\n1. None\n2. door", "door" + SEM_TEXTO),
    ("a cena com aspas dentro fica como veio", 'Image: A girl says "hi"', 'A girl says "hi"'),
]

LISTA = "Google Image Search Queries:\n1. kettle\n2. teapot"

JEITOS_DE_DIZER_SEM_IMAGEM = [
    "None", "**None**", "*None*", "`None`", "“None”", "None!", "None,", "None (abstract word)", "None - not useful", "None: abstract word",
    "None — abstract word", "None needed", "Not applicable", "null", "-", "—", "N/A (abstract)",
]

CENAS_QUE_PARECEM_SEM_IMAGEM = [
    "None of the friends laugh at the joke.",
    "Nonetheless, a girl smiles.",
    "A search box: a girl types on a phone.",
    "Close up: a red door",
]

TITULOS_DEPOIS_DA_IMAGEM_VAZIA = [
    "Google Image Search Queries:",
    "**Google Image Search Queries:**",
    "### Image Search Queries:",
    "Google Image Search Queries",
]


class PromptDeUmCartao(unittest.TestCase):
    def test_cada_jeito_de_dizer_que_nao_ha_imagem_cai_para_a_consulta(self):
        for valor in JEITOS_DE_DIZER_SEM_IMAGEM:
            with self.subTest(valor):
                self.assertEqual(extract_prompts.card_prompt(f"Image: {valor}\n{LISTA}"), "kettle" + SEM_TEXTO)

    def test_a_cena_que_so_parece_um_none_ou_um_titulo_fica_como_veio(self):
        for cena in CENAS_QUE_PARECEM_SEM_IMAGEM:
            with self.subTest(cena):
                self.assertEqual(extract_prompts.card_prompt(f"Image: {cena}\n{LISTA}"), cena)
                self.assertEqual(extract_prompts.card_prompt(f"Image:\n{cena}\n{LISTA}"), cena)

    def test_a_linha_image_vazia_nao_engole_o_titulo_da_secao_seguinte(self):
        for titulo in TITULOS_DEPOIS_DA_IMAGEM_VAZIA:
            with self.subTest(titulo):
                self.assertNotIn("Search", extract_prompts.card_prompt(f"Image:\n{titulo}\n1. kettle\n2. teapot"))
        self.assertEqual(extract_prompts.card_prompt(f"Image:\n\n{LISTA}"), "kettle" + SEM_TEXTO)
        self.assertEqual(extract_prompts.card_prompt("Image:\nImage Search Query: kettle"), "kettle" + SEM_TEXTO)
        self.assertEqual(extract_prompts.card_prompt(f"{LISTA}\n\nImage:\n\nAlignment:\n1 | дверь | door"), "kettle" + SEM_TEXTO)

    def test_cada_texto_de_cartao_gera_o_prompt_esperado(self):
        for nome, texto, esperado in CASOS_DE_PROMPT:
            with self.subTest(nome):
                self.assertEqual(extract_prompts.card_prompt(texto), esperado)


class PromptsDeUmEnvio(unittest.TestCase):
    def test_so_os_cartoes_do_envio_entram_no_arquivo_de_prompts(self):
        with tempfile.TemporaryDirectory() as pasta:
            saida = Path(pasta) / "Output"
            saida.mkdir()
            (saida / "Casa.txt").write_text("Image: a house", encoding="utf-8")
            (saida / "ANTIGO.txt").write_text("Image: old", encoding="utf-8")
            (saida / "gato.txt").write_text("Front: x", encoding="utf-8")
            (saida / "gato.md").write_text("Image: skip", encoding="utf-8")
            prompts = Path(pasta) / "prompts.txt"
            config = {"paths": {"output_dir": str(saida), "prompts_file": str(prompts)}}
            trabalhos = [SimpleNamespace(filename_stem="casa"), SimpleNamespace(filename_stem="GATO")]
            with mock.patch.object(extract_prompts, "get_card_jobs", return_value=trabalhos):
                total = extract_prompts.run(["entrada"], config)
            linhas = sorted(prompts.read_text(encoding="utf-8").split("\n"))
        self.assertEqual((total, linhas), (2, ["Casa:a house", "gato:"]))


if __name__ == "__main__":
    unittest.main()
