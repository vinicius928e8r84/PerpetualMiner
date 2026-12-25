import re
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import extract_prompts
import generate_images
import google_images
import image_guard
import image_judge
import image_pipeline
import nota_do_cartao
import send_to_anki

PROMPTS = Path(__file__).resolve().parent / "prompts"
PROMPTS_DE_CARTAO = sorted(PROMPTS.glob("en_*.txt")) + sorted(PROMPTS.glob("ru_*.txt"))
CONCRETO, ABSTRATO = "concrete", "abstract"
COM_IMAGEM_LITERAL, SEM_IMAGEM = "expression with literal image", "expression without image"
SEGUEM = (CONCRETO, ABSTRATO, COM_IMAGEM_LITERAL)
CONSULTAS = ["easy exam", "simple task", "thumbs up", "relaxed student", "classroom test", "slice of cake"]

INGLES = """Source Context: Livro - The Paper Boat - Chapter 2

Front: The exam was *a piece of cake*.

Back: a piece of cake – /ə piːs əv keɪk/

Definition: Something very easy to do.

Simple meaning: Very easy.

Gist: A student tells a friend how the exam went.

Image: A relaxed student hands in an exam early and smiles.
{classe}Google Image Search Queries:
{consultas}
"""

RUSSO = """Anki Card
Front
Экзамен был простым.

Back
Pronunciation: ekzamen byl prostym

Literal: Exam was simple.

Natural: The exam was easy.

Gist: A student tells a friend how the exam went.

{classe}Google Image Search Queries:
{consultas}

Image: A relaxed student hands in an exam early.

Alignment:
1 | Экзамен | Exam
2 | простым | simple
"""

CARTOES = {"en": INGLES, "ru": RUSSO}


def cartao(lang, classe=None, rotulo="Term class: "):
    consultas = "\n".join(f"{numero}. {consulta}" for numero, consulta in enumerate(CONSULTAS, 1))
    return CARTOES[lang].format(classe=f"{rotulo}{classe}\n" if classe else "", consultas=consultas)


class AClasseNosPrompts(unittest.TestCase):
    def test_todo_prompt_de_cartao_pede_uma_das_quatro_classes_logo_antes_das_consultas(self):
        self.assertEqual(len(PROMPTS_DE_CARTAO), 8)
        for arquivo in PROMPTS_DE_CARTAO:
            with self.subTest(prompt=arquivo.stem):
                linhas = [linha.strip() for linha in arquivo.read_text(encoding="utf-8").splitlines()]
                antes_das_consultas = linhas[linhas.index("Google Image Search Queries:") - 1]
                self.assertEqual(antes_das_consultas, f"Term class: [{CONCRETO} | {ABSTRATO} | {COM_IMAGEM_LITERAL} | {SEM_IMAGEM}]")

    def test_todo_prompt_de_cartao_explica_as_classes_e_liga_a_sexta_consulta_a_expressao_com_imagem_literal(self):
        for arquivo in PROMPTS_DE_CARTAO:
            with self.subTest(prompt=arquivo.stem):
                prompt = " ".join(arquivo.read_text(encoding="utf-8").split())
                for classe in (CONCRETO, ABSTRATO, COM_IMAGEM_LITERAL, SEM_IMAGEM):
                    self.assertRegex(prompt, rf'"{classe}" for ')
                self.assertIn(f'Query 6 is the literal image when the Term class is "{COM_IMAGEM_LITERAL}" ("a piece of cake" -> "slice of cake")', prompt)


class AClasseNoCaminhoDaImagem(unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.pasta = Path(pasta.name)
        self.guarda, self.buscas = [], []

    def guarda_que_recusa(self, palavra, *args, **kwargs):
        self.guarda.append(palavra)
        return False

    def busca_que_so_acha_o_bolo(self, consulta, **kwargs):
        self.buscas.append(consulta)
        return [{"url": "mentira://bolo", "query": consulta}] if consulta == "slice of cake" else []

    def pipeline(self, lang, origem):
        config = {"lang": lang, "openai": {"image_model": "gpt-image-1"}, "image_judge": {"enabled": origem == "1"}}
        return image_pipeline.build(config, self.pasta, origem, None, str(self.pasta / "log"))

    def gerar(self, lang, texto):
        self.guarda.clear()
        (self.pasta / "c1.txt").write_text(texto, encoding="utf-8")
        with mock.patch.object(image_guard, "should_generate_image", self.guarda_que_recusa), \
                mock.patch.object(generate_images, "generate_one", lambda *args, **kwargs: True):
            resultado = self.pipeline(lang, "2").generate_direct("c1", extract_prompts.card_prompt(texto), self.pasta / "c1.png")
        return resultado, len(self.guarda)

    def test_concreto_abstrato_e_expressao_com_imagem_literal_seguem_sem_perguntar_a_guarda_nos_dois_idiomas(self):
        for lang in CARTOES:
            for classe in SEGUEM:
                with self.subTest(lang=lang, classe=classe):
                    self.assertEqual(self.gerar(lang, cartao(lang, classe)), ("ok", 0))

    def test_a_classe_e_lida_com_negrito_colchetes_maiuscula_ou_ponto(self):
        for rotulo, classe in (("**Term class:** ", "concrete"), ("Term class: ", "[abstract]"), ("Term class: ", "Expression with literal image."), ("**Term class: ", "concrete**")):
            with self.subTest(rotulo=rotulo, classe=classe):
                self.assertEqual(self.gerar("en", cartao("en", classe, rotulo)), ("ok", 0))

    def test_expressao_sem_imagem_classe_desconhecida_e_cartao_sem_classe_seguem_o_caminho_de_hoje(self):
        for classe in (SEM_IMAGEM, "idiom", "concrete | abstract", None):
            with self.subTest(classe=classe):
                self.assertEqual(self.gerar("en", cartao("en", classe)), ("skipped", 1))
                self.assertEqual(self.gerar("ru", cartao("ru", classe)), ("ok", 0))

    def test_no_modo_foto_toda_classe_busca_as_seis_consultas_e_a_literal_e_uma_delas(self):
        nota_boa = {"best_index": 0, "best_score": 90, "candidates": []}
        for lang in CARTOES:
            for classe in (*SEGUEM, SEM_IMAGEM, None):
                with self.subTest(lang=lang, classe=classe):
                    self.buscas.clear()
                    texto = cartao(lang, classe)
                    (self.pasta / "c1.txt").write_text(texto, encoding="utf-8")
                    with mock.patch.object(google_images, "search_candidates", self.busca_que_so_acha_o_bolo), \
                            mock.patch.object(google_images, "download_candidate", lambda foto, destino: bool(destino.write_bytes(b"png"))), \
                            mock.patch.object(image_judge, "rank_candidates", lambda **kwargs: nota_boa):
                        pipeline = self.pipeline(lang, "1")
                        self.assertTrue(pipeline.real_first("c1", extract_prompts.card_prompt(texto), self.pasta / "c1.png"))
                    self.assertEqual((sorted(self.buscas), pipeline.img_sources), (sorted(CONSULTAS), {"c1": "real"}))


class AClasseNaoApareceForaDoTexto(unittest.TestCase):
    def test_o_cartao_com_classe_vira_a_mesma_nota_do_cartao_sem_classe(self):
        for lang in CARTOES:
            for rotulo in ("Term class: ", "**Term class:** "):
                with self.subTest(lang=lang, rotulo=rotulo):
                    com, sem = cartao(lang, CONCRETO, rotulo), cartao(lang)
                    self.assertEqual(send_to_anki.card_fields(com, lang), send_to_anki.card_fields(sem, lang))
                    self.assertEqual(nota_do_cartao.campos_da_nota(com, lang), nota_do_cartao.campos_da_nota(sem, lang))
                    self.assertFalse(re.search("term class", str(send_to_anki.card_fields(com, lang)), re.IGNORECASE))

    def test_o_juiz_das_fotos_recebe_o_mesmo_pedido_de_hoje(self):
        for lang in CARTOES:
            with self.subTest(lang=lang):
                pedidos = [image_judge.CardForTheJudge("easy exam", "frase", "", cartao(lang, classe)).part("real_only") for classe in (COM_IMAGEM_LITERAL, None)]
                self.assertEqual(*pedidos)


if __name__ == "__main__":
    unittest.main()
