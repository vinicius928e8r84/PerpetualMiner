import tempfile
import unicodedata
import unittest
from pathlib import Path

import estilos
import generate_audio
import generate_cards
import nota_do_cartao
import send_to_anki
from parser import get_card_jobs, normalize_ru_phrase, parse_line

LARANJA, ROXO, VERDE = "#ff8c42", "#a855f7", "#22c55e"
CARTAO = """Anki Card
Front
%s

Back
Pronunciation: fsio ichio

Literal: Tudo ainda vai

Natural: Ainda está tudo indo.

Gist: Alguém diz que nada parou.

Image: A road, no text.

Alignment:
%s
"""
INTERMEDIARIO = """Anki Card
Front
Еще зеленая елка.

Back
Word: зеленая

Definition: Having the colour of grass.

Other example: Зеленая трава.

Morphology:
зеленая | root:зелен | ending:ая
"""


def cor(tom, texto):
    return '<span style="color: %s;">%s</span>' % (tom, texto)


def escrito(linha, resposta, estilo_do=("ru", None), palavras=()):
    pedidos = []

    def pedir(sistema, mensagem, nome):
        pedidos.append(mensagem)
        return resposta

    with tempfile.TemporaryDirectory() as pasta:
        estilo = dict(estilos.estilo(*estilo_do))
        estilo["prompt"] = str(Path(__file__).resolve().parent / estilo["prompt"])
        config = {"lang": estilo_do[0], "estilo": estilo, "paths": {"output_dir": pasta}}
        entrada = parse_line(estilo["entrada"], linha)
        entrada.keywords = [*entrada.keywords, *palavras]
        trabalho = get_card_jobs(entrada)[-1]
        falha = generate_cards.escrever(trabalho, config, pedir, "1-0")
        assert falha is None, falha
        return (Path(pasta) / "1-0.txt").read_text(encoding="utf-8"), pedidos


def nota(texto, nivel=None):
    return nota_do_cartao.campos_da_nota(texto, "ru", nivel=nivel)


def frase_da(linha, resposta, nivel=None):
    return nota(escrito(linha, resposta, ("ru", nivel))[0], nivel)["campos"]["Frase"]


class AFrenteRussaECopiadaDaFrase(unittest.TestCase):
    def test_a_frente_fica_com_o_yo_da_frase_e_cada_trecho_do_alignment_sai_pintado(self):
        resposta = CARTAO % ("Все еще идет.", "1 | Все | Tudo\n2 | еще | ainda\n3 | идет | vai")
        self.assertEqual(
            frase_da("Всё ещё идёт.", resposta), "%s %s %s." % (cor(LARANJA, "Всё"), cor(ROXO, "ещё"), cor(VERDE, "идёт")))

    def test_o_modelo_recebe_a_frase_com_o_yo_e_e_chamado_uma_vez(self):
        _, pedidos = escrito("Всё ещё идёт. [Contexto: Série - Ep 1]", CARTAO % ("Всё ещё идёт.", "1 | Всё | Tudo"))
        self.assertEqual(pedidos, ["Всё ещё идёт.\n[Context: Série - Ep 1]"])

    def test_a_frente_e_a_frase_letra_por_letra(self):
        for frase in ("- Ещё раз!", "Он сказал: «Всё»", "Счёт\\1 \\g<0>", "Она здесь…"):
            with self.subTest(frase=frase):
                texto, _ = escrito(frase, CARTAO % ("Другая фраза", "1 | нет | não"))
                self.assertEqual(nota(texto)["campos"]["Frase"], frase)
                self.assertEqual(generate_audio.phrase_from_card_text(texto), frase)

    def test_so_a_frente_e_o_lado_esquerdo_do_alignment_mudam_no_texto(self):
        resposta = CARTAO % ("Все еще идет.", "1 | Все | Tudo\n2 | еще | ainda еще")
        texto, _ = escrito("Всё ещё идёт.", resposta)
        esperado = CARTAO % ("Все еще идет.", "1 | Всё | Tudo\n2 | ещё | ainda еще")
        esperado = esperado.replace("Front\nВсе еще идет.", "Front: Всё ещё идёт.").replace("Anki Card\n", "", 1)
        self.assertEqual(texto.split("## Anki Card\n\n")[1].strip().replace("Anki Card\n", "", 1), esperado.strip())

    def test_o_trecho_que_nao_esta_na_frase_fica_como_veio(self):
        texto, _ = escrito("Всё ещё идёт.", CARTAO % ("Все еще идет.", "1 | дождь | chuva\n2 | еще | ainda"))
        self.assertIn("1 | дождь | chuva\n2 | ещё | ainda", texto)

    def test_o_trecho_procura_a_palavra_inteira_e_a_letra_igual_antes_da_parecida(self):
        casos = [
            ("Все знают всё", "все", "всё"),
            ("Все знают всё", "Все", "Все"),
            ("Всегда всё хорошо", "все", "всё"),
            ("Ещё раз", "еще", "Ещё"),
            ("Идёмте", "идем", "идем"),
        ]
        for frase, trecho, esperado in casos:
            with self.subTest(frase=frase, trecho=trecho):
                texto, _ = escrito(frase, CARTAO % (frase, "1 | %s | x" % trecho))
                self.assertIn("1 | %s | x" % esperado, texto)

    def test_cada_trecho_escrito_com_e_pinta_a_sua_palavra_na_ordem(self):
        casos = [
            ("Мы все всё знаем", ("Мы", "все", "все", "знаем"), ("Мы", "все", "всё", "знаем")),
            ("Мы всё все знаем", ("Мы", "все", "все", "знаем"), ("Мы", "всё", "все", "знаем")),
            ("Все видят всё", ("Все", "видят", "все"), ("Все", "видят", "всё")),
            ("Мы всё все знаем", ("Мы", "все", "всё", "знаем"), ("Мы", "все", "всё", "знаем")),
            ("Ещё мы всё ещё ждём", ("Еще", "мы", "все еще", "ждем"), ("Ещё", "мы", "всё ещё", "ждём")),
            ("Ещё все ждут", ("ещё", "все", "ждут"), ("Ещё", "все", "ждут")),
            ("Мы ждём ещё", ("еще", "ждем", "Мы"), ("ещё", "ждём", "Мы")),
        ]
        for frase, trechos, palavras in casos:
            with self.subTest(frase=frase, trechos=trechos):
                alinhamento = "\n".join("%d | %s | x" % (i, trecho) for i, trecho in enumerate(trechos, 1))
                campo = frase_da(frase, CARTAO % (frase, alinhamento))
                pintadas = [cor(send_to_anki._COLOR_PALETTE[i % len(send_to_anki._COLOR_PALETTE)], palavra) for i, palavra in enumerate(palavras)]
                self.assertEqual([pintada for pintada in pintadas if pintada not in campo], [])
                self.assertEqual(nota_do_cartao._TAG_RE.sub("", campo), frase)

    def test_o_trecho_sem_o_acento_tonico_pinta_a_palavra_acentuada_inteira(self):
        frase = "Замо\u0301к ещё закры\u0301т"
        campo = frase_da(frase, CARTAO % (frase, "1 | замок | x\n2 | еще | y\n3 | закрыт | z"))
        self.assertEqual(campo, "%s %s %s" % (cor(LARANJA, "Замо\u0301к"), cor(ROXO, "ещё"), cor(VERDE, "закры\u0301т")))

    def test_o_acento_tonico_nao_separa_a_palavra_em_duas(self):
        frase = "Замо\u0301к"
        for trecho in ("замо", "к"):
            with self.subTest(trecho=trecho):
                self.assertIn("1 | %s | x" % trecho, escrito(frase, CARTAO % (frase, "1 | %s | x" % trecho))[0])

    def test_o_yo_escrito_em_dois_sinais_vira_um_so_e_a_cor_nao_corta_a_letra(self):
        em_dois = unicodedata.normalize("NFD", "Всё ещё идёт.")
        resposta = CARTAO % ("Все еще идет.", "1 | Все | Tudo\n2 | еще | ainda\n3 | идет | vai")
        self.assertEqual(frase_da(em_dois, resposta), frase_da("Всё ещё идёт.", resposta))
        self.assertEqual(normalize_ru_phrase(em_dois), "Все еще идет.")
        self.assertEqual(parse_line("frase", em_dois).file_stem, parse_line("frase", "Все еще идет.").file_stem)

    def test_a_frase_enviada_antes_com_e_continua_igual_na_busca_de_duplicatas(self):
        agora = nota(escrito("Всё ещё идёт.", CARTAO % ("Все еще идет.", "1 | Все | Tudo"))[0])
        self.assertEqual(agora["frente_normalizada"], normalize_ru_phrase("Все еще идет."))
        nomes = {parse_line("frase", linha).file_stem for linha in ("Всё ещё идёт.", "Все еще идет.")}
        self.assertEqual(len(nomes), 1)

    def test_o_cartao_sem_front_ou_sem_back_fica_como_veio(self):
        for resposta in ("Literal: Tudo ainda vai, sem a frase escrita em lugar nenhum\n", "Front\nВсе еще идет.\nLiteral: Tudo ainda vai\n"):
            with self.subTest(resposta=resposta):
                self.assertEqual(escrito("Всё ещё идёт.", resposta)[0], "## Anki Card\n\n" + resposta.strip())

    def test_a_palavra_escrita_com_e_segue_destacada_na_frente_e_no_outro_exemplo(self):
        campos = nota(escrito("Ещё зелёная ёлка.", INTERMEDIARIO, ("ru", "intermediario"))[0], "intermediario")["campos"]
        self.assertIn(cor(VERDE, "зелён") + cor("#ef4444", "ая"), campos["Frase"])
        self.assertIn(cor(VERDE, "Зелен") + cor("#ef4444", "ая"), campos["Outro exemplo"])
        self.assertEqual(campos["Palavra"], "зеленая")
        self.assertIn("[…]", campos["Frase com lacuna"])

    def test_sem_a_morfologia_a_palavra_escrita_com_e_segue_destacada(self):
        sem = INTERMEDIARIO.split("Morphology:")[0]
        self.assertIn("font-weight: bold;\">зелёная</span>", frase_da("Ещё зелёная ёлка.", sem, "intermediario"))

    def test_a_frase_inventada_para_a_palavra_secundaria_e_a_que_o_modelo_escreveu(self):
        texto, _ = escrito("Всё ещё идёт.", CARTAO % ("Дождь идёт.", "1 | Дождь | Chuva"), palavras=["дождь"])
        self.assertIn("Front\nДождь идёт.\n", texto)

    def test_a_frente_do_ingles_e_a_que_o_modelo_escreveu(self):
        resposta = "Front: She *gave up* smoking!\n\nBack: gave up - /x/\n\nAlignment:\n1 | GAVE UP | desistiu\n"
        self.assertEqual(escrito("gave up : She gave up smoking.", resposta, ("en", None))[0], "## Anki Card\n\n" + resposta.strip())


if __name__ == "__main__":
    unittest.main()
