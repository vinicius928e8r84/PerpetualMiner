import importlib
import subprocess
import sys
import types
import unittest
from pathlib import Path

MOTOR = Path(__file__).parent
COMO_PACOTE = "motor_do_teste_do_prompt"


def como_o_complemento_carrega():
    if COMO_PACOTE not in sys.modules:
        pacote = types.ModuleType(COMO_PACOTE)
        pacote.__path__ = [str(MOTOR)]
        sys.modules[COMO_PACOTE] = pacote
    return importlib.import_module(COMO_PACOTE + ".extract_prompts")


extract_prompts = como_o_complemento_carrega()
SEM_TEXTO = ". " + extract_prompts.NO_WRITTEN_TEXT


def lista(*linhas):
    return "\n".join(("Google Image Search Queries:",) + linhas)


class ComoOCartaoVemEscrito(unittest.TestCase):
    def assertPrompts(self, casos):
        for texto, esperado in casos:
            with self.subTest(texto):
                self.assertEqual(extract_prompts.card_prompt(texto), esperado)

    def test_a_cena_sai_sem_o_negrito_e_sem_os_espacos_que_sobram(self):
        self.assertPrompts([
            ("**Image: a house** ", "a house"),
            ("Image: a house **", "a house"),
        ])

    def test_o_x_que_termina_a_cena_ou_a_consulta_fica(self):
        self.assertPrompts([
            ("Image: a treasure map with a red X", "a treasure map with a red X"),
            (lista("1. iPhone X"), "iPhone X" + SEM_TEXTO),
        ])

    def test_o_image_e_o_search_query_valem_em_minusculas(self):
        self.assertPrompts([
            ("image: a house", "a house"),
            ("image search query: kettle", "kettle" + SEM_TEXTO),
        ])

    def test_o_titulo_da_lista_vale_com_espaco_ou_negrito_em_volta(self):
        for titulo in ("**Google Image Search Queries:** ", "  ** Image Search Queries: **", "Image Search Queries :"):
            with self.subTest(titulo):
                self.assertEqual(extract_prompts.card_prompt(f"{titulo}\n1. kettle"), "kettle" + SEM_TEXTO)

    def test_a_frase_que_so_comeca_como_o_titulo_nao_abre_a_lista(self):
        self.assertPrompts([("Image search queries: see the notes\n1. kettle", "")])

    def test_a_consulta_sai_sem_o_marcador_da_lista_e_sem_o_ponto_solto(self):
        self.assertPrompts([
            (lista("** 1. kettle **"), "kettle" + SEM_TEXTO),
            (lista("10. kettle"), "kettle" + SEM_TEXTO),
            (lista("A) kettle"), "kettle" + SEM_TEXTO),
            (lista("kettle ."), "kettle" + SEM_TEXTO),
        ])

    def test_a_lista_acaba_no_rotulo_seguinte_ou_na_linha_em_branco(self):
        self.assertPrompts([
            (lista("1. none", "Example sentence: The kettle boils."), ""),
            (lista("1. none", "   Alignment:", "kettle"), ""),
            (lista("1. none", "   ", "kettle"), ""),
        ])


class SemCenaNenhuma(unittest.TestCase):
    def test_o_none_seguido_de_explicacao_cai_para_a_consulta(self):
        for valor in ("none, abstract word", "none; abstract word", "none. Abstract word", "none! abstract word",
                      "none [abstract word]", "none – abstract word"):
            with self.subTest(valor):
                self.assertEqual(extract_prompts.card_prompt(f"Image: {valor}\n{lista('1. kettle')}"), "kettle" + SEM_TEXTO)

    def test_o_none_embrulhado_em_pontuacao_ou_aspas_cai_para_a_consulta(self):
        for sinal in " \"'[]().*`“”‘’!,;:-–—":
            valor = f'"{sinal}none{sinal}"'
            with self.subTest(valor):
                self.assertEqual(extract_prompts.card_prompt(f"Image: {valor}\n{lista('1. kettle')}"), "kettle" + SEM_TEXTO)

    def test_a_cena_que_comeca_por_image_searches_e_cena(self):
        cena = "Image searches flash across a wall of screens."
        self.assertEqual(extract_prompts.card_prompt(f"Image: {cena}"), cena)

    def test_o_titulo_sublinhado_depois_da_image_vazia_nao_vira_a_cena(self):
        self.assertEqual(extract_prompts.card_prompt("Image:\n__Image Search Queries__"), "")


class NoComplemento(unittest.TestCase):
    def test_o_motor_carregado_como_pacote_acha_os_vizinhos_sem_a_pasta_dele_no_caminho(self):
        codigo = (
            "import sys, types\n"
            "pacote = types.ModuleType('motor')\n"
            "pacote.__path__ = [sys.argv[1]]\n"
            "sys.modules['motor'] = pacote\n"
            "from motor import extract_prompts\n"
            "print(extract_prompts.card_prompt('Image: a house'))"
        )
        feito = subprocess.run([sys.executable, "-I", "-B", "-c", codigo, str(MOTOR)], capture_output=True, text=True)
        self.assertEqual((feito.stdout, feito.stderr), ("a house\n", ""))


if __name__ == "__main__":
    unittest.main()
