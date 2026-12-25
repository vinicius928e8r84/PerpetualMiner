import json
import logging
import math
import os
import random
import re
import time
import unittest
from contextlib import contextmanager
from types import SimpleNamespace

from complemento import normalizacao, termos_da_linha
from complemento.ia_dos_cartoes import ErroDaIA
from complemento.modelo_dos_cartoes import PARADO, PLANO

SEMENTE = int(os.environ.get("PM_SEMENTE", "1"))
MULTIPLICADOR = float(os.environ.get("PM_CASOS", "1"))

PEDACOS = (
    "the", "put", "up", "with", "children", "Children's", "running", "leaves", "x", "a", "can't", "mother-in-law",
    "я", "не", "мальчик", "Ещё", "ёж", "из-за",
    "café", "café", "naïve", "мой", "́", "İ", "ß", "ﬁ", "ǅ", "Σ",
    "😀", "👨‍👩‍👧", "🇧🇷", "👍🏽", "\ud800", "\udc00", "𝔘",
    "שלום", "مرحبا", "‏", "‮", "‬", "中文", "ไทย", "３", "①", "Ⅻ", "½", "2024", "7",
    " ", " ", " ", " ", "  ", "\t", "\n", "\r\n", " ", "　", "​", "﻿", " ", "\x1c", "",
    ".", ",", "!", "?", "…", ":", ";", "-", " - ", "|", "'", "’", '"', "(", ")", "[", "]", "<", ">", "&", "_", "/", "\\", "$", "*", "{", "}",
    "<br>", "<br />", "<b>", "</b>", "<i>", '<img src="a.png">', "[sound:a.mp3]", "&nbsp;", "&lt;", "Definition:", "→", "/ˈæpəl/", "[Contexto: web]",
)
STATUS_DO_CARTAO = ("new", "learning", "young", "recent", "mature", "", None, "outro")


class Gerador(random.Random):
    def pedaco(self):
        if self.random() < 0.05:
            return chr(self.randrange(0x3000 if self.random() < 0.7 else 0x110000))
        return self.choice(PEDACOS)

    def texto(self, maximo=30):
        return self.choice(("", " ")).join(self.pedaco() for _ in range(self.randint(0, maximo)))

    def sem_marcacao(self, maximo=30):
        return self.texto(maximo).replace("<", "").replace("[", "")

    def cartao(self):
        return {"front": self.texto(10), "back": self.texto(12), "bucket": self.choice(STATUS_DO_CARTAO),
                "created": self.randint(0, 3), "noteId": self.randint(0, 99)}


def letras(texto, serve=str.isalpha):
    return "".join(letra for letra in texto if serve(letra))


def cirilicas(texto):
    return "".join(re.findall("[а-я]", texto.casefold().replace("ё", "е")))


class _IaDeMentira:
    def __init__(self, gerador):
        self.g = gerador
        self.mensagens = []
        self.quem = gerador.choice((PARADO, PLANO, "chave"))

    def para_os_termos(self, modelo):
        return SimpleNamespace(quem=self.quem, motivo="ai_limit")

    def ler_os_termos(self, pagador, sistema, mensagem):
        self.mensagens.append(mensagem)
        if self.g.random() < 0.2:
            raise ErroDaIA("ai_timeout")
        return resposta_da_ia(self.g, 3), {}

    def anotar_os_termos(self, *args):
        pass


def quase_sempre(g, certo, tortos):
    return g.choice(tortos) if g.random() < 0.05 else certo


def termo_da_ia(g, total):
    words = [quase_sempre(g, g.randrange(total), (-1, total, True, 1.5)) for _ in range(g.randint(1, 4))]
    return {"words": words, "type": quase_sempre(g, g.choice(termos_da_linha.TIPOS), ("verbo", None)), "common": g.random() < 0.5}


def valor_torto(g, fundo=0):
    escolhas = [None, True, False, -1, 0, 7, 1.5, g.texto(3), "palavra"]
    if fundo < 2:
        escolhas.append([valor_torto(g, fundo + 1) for _ in range(g.randint(0, 3))])
        escolhas.append({chave: valor_torto(g, fundo + 1) for chave in g.sample(("words", "type", "common", "terms"), g.randint(0, 4))})
    return g.choice(escolhas)


def resposta_da_ia(g, total):
    sorte = g.random()
    if sorte < 0.2:
        return g.texto(8)
    if sorte < 0.6:
        return json.dumps({"terms": [termo_da_ia(g, total) for _ in range(g.randint(0, 4))]})
    return json.dumps(g.choice((valor_torto(g), {"terms": [valor_torto(g), termo_da_ia(g, total)]})))


class PropriedadesDoTexto(unittest.TestCase):
    def setUp(self):
        self.feitos = 0

    def conferir_os_termos(self, termos, palavras, contexto):
        for termo in termos:
            self.assertTrue(all(type(posicao) is int and 0 <= posicao < len(palavras) for posicao in termo["posicoes"]), contexto)
            self.assertIn(termo["tipo"], termos_da_linha.TIPOS, contexto)
            self.assertIsInstance(termo["comum"], bool, contexto)

    def casos(self, quantos):
        for caso in range(math.ceil(quantos * MULTIPLICADOR)):
            with self.um_caso(caso) as gerador:
                yield gerador

    @contextmanager
    def um_caso(self, caso):
        yield Gerador("%d:%s:%d" % (SEMENTE, self._testMethodName, caso))

    def conferir(self, quantos, propriedade):
        for caso, g in enumerate(self.casos(quantos)):
            try:
                propriedade(g)
            except Exception as erro:
                raise AssertionError("caso %d com PM_SEMENTE=%d: %s: %s" % (caso, SEMENTE, type(erro).__name__, ascii(str(erro)))) from erro

    def test_campo_do_anki_sem_marcacao_nao_perde_texto(self):
        def propriedade(g):
            texto = g.sem_marcacao()
            self.assertEqual(normalizacao.strip_anki_field(texto), " ".join(texto.split()), ascii(texto))

        self.conferir(1500, propriedade)

    def test_campo_do_anki_sai_numa_linha_so(self):
        def propriedade(g):
            limpo = normalizacao.strip_anki_field(g.texto())
            self.assertEqual(limpo, " ".join(limpo.split()), ascii(limpo))

        self.conferir(1500, propriedade)

    def test_negrito_volta_inteiro(self):
        def propriedade(g):
            dentro = [g.sem_marcacao(6) for _ in range(g.randint(0, 3))]
            frente = " x ".join("<b>%s</b>" % texto for texto in dentro)
            esperados = [" ".join(texto.split()) for texto in dentro if texto.split()]
            self.assertEqual(normalizacao.extract_bold_texts(frente), esperados, ascii(frente))

        self.conferir(700, propriedade)

    def test_identidade_do_termo_e_estavel(self):
        def propriedade(g):
            texto = g.sem_marcacao()
            for idioma, do_russo in (("en", None), ("ru", None), ("ru", normalizacao.normalizar_frase_ru)):
                uma = normalizacao.normalize_term_identity(texto, idioma, do_russo)
                self.assertEqual(normalizacao.normalize_term_identity(uma, idioma, do_russo), uma, ascii((idioma, texto)))

        self.conferir(700, propriedade)

    def test_palavras_da_frente_guardam_todas_as_letras(self):
        def propriedade(g):
            texto = "".join(letra for letra in g.sem_marcacao() if not (letra.isdigit() or letra == "_"))
            limpo = normalizacao.strip_anki_field(texto).casefold()
            self.assertEqual(letras(normalizacao.literal_term_from_text(texto, "en")), letras(limpo), ascii(texto))
            self.assertEqual(cirilicas(normalizacao.literal_term_from_text(texto, "ru")), cirilicas(limpo), ascii(texto))
            for idioma in ("en", "ru"):
                self.assertEqual(normalizacao.literal_front_words(texto, idioma), set(normalizacao.literal_term_from_text(texto, idioma).split()))

        self.conferir(1000, propriedade)

    def test_palavras_normalizadas_so_tem_letra_hifen_e_apostrofo(self):
        def propriedade(g):
            texto = g.texto()
            self.assertRegex(normalizacao.normalize_target_item(texto, "en"), r"\A(?:[a-z'-]+(?: [a-z'-]+)*)?\Z")
            self.assertRegex(normalizacao.normalize_en_word(texto), r"\A[a-z'-]*\Z")
            for idioma in ("en", "ru"):
                normalizacao.extract_target_term(texto, g.texto(), idioma, normalizacao.normalizar_frase_ru)
                normalizacao.literal_target_terms(texto, g.texto(), idioma)

        self.conferir(1000, propriedade)

    def test_os_numeros_do_baralho_fecham(self):
        def propriedade(g):
            idioma = g.choice(("en", "ru"))
            cartoes = [g.cartao() for _ in range(g.randint(0, 6))]
            contagem = normalizacao.catalog_stats_from_cards(cartoes, idioma, normalizacao.normalizar_frase_ru)
            linhas = normalizacao.front_vocabulary_rows_from_cards(cartoes, idioma, normalizacao.normalizar_frase_ru)
            das_frentes = set().union(*(normalizacao.literal_front_words(cartao["front"], idioma) for cartao in cartoes), set())
            self.assertEqual({linha["word"] for linha in linhas if linha["type"] == "word"}, das_frentes)
            self.assertEqual(contagem["phraseVocabulary"], len(das_frentes))
            self.assertEqual(contagem["newPhraseVocabulary"], len(das_frentes))
            self.assertLessEqual(contagem["catalogedCards"], len(cartoes))
            self.assertLessEqual(contagem["targetTerms"], len(cartoes))
            for linha in linhas:
                self.assertEqual(linha["cards"], linha["new"] + linha["recent"] + linha["mature"])
                self.assertLessEqual(linha["cards"], len(cartoes))

        self.conferir(300, propriedade)

    def test_palavras_da_linha_guardam_todas_as_letras_na_ordem(self):
        def propriedade(g):
            linha = g.texto()
            palavras = termos_da_linha.palavras_da_linha(linha)
            fim = 0
            for palavra in palavras:
                fim = linha.index(palavra, fim) + len(palavra)
            self.assertEqual(letras("".join(palavras), str.isalnum), letras(linha, str.isalnum), ascii(linha))

        self.conferir(2000, propriedade)

    def test_a_resposta_da_ia_vira_termos_ou_e_recusada(self):
        def propriedade(g):
            palavras = [g.choice(("a", "up", "мы", "café")) for _ in range(g.randint(0, 5))]
            resposta = resposta_da_ia(g, len(palavras) or 1)
            try:
                termos = termos_da_linha.termos_da_resposta(resposta, palavras)
            except termos_da_linha.RespostaInvalida:
                return
            self.conferir_os_termos(termos, palavras, resposta)
            for termo in termos:
                self.assertEqual(termo["posicoes"], sorted(set(termo["posicoes"])), resposta)
                self.assertEqual(termo["texto"], " ".join(palavras[posicao] for posicao in termo["posicoes"]), resposta)
                self.assertEqual(termos.count(termo), 1, resposta)
            self.assertEqual(termos, sorted(termos, key=lambda termo: (termo["posicoes"], termo["tipo"])), resposta)

        self.conferir(1500, propriedade)

    def test_a_rota_dos_termos_responde_qualquer_pedido(self):
        vistos = []

        def propriedade(g):
            ia = _IaDeMentira(g)
            conexao = SimpleNamespace(ia=ia, logger=logging.getLogger("de-mentira"), fila=None)
            lang = g.choice(("en", "ru") if g.random() < 0.8 else ("xx", "", None, 3, ["en"]))
            texto = g.texto() if g.random() < 0.8 else g.choice((g.texto() * 40, None, 3, ["a"]))
            status, corpo = termos_da_linha.ler_os_termos(conexao, lang, texto)
            vistos.append(status)
            self.assertIn(status, (200, 400, 409, 502), ascii((lang, texto)))
            self.assertIsInstance(corpo, dict)
            if status == 400:
                self.assertEqual(ia.mensagens, [])
            if isinstance(texto, str) and len(texto) > 500:
                self.assertEqual(status, 400, ascii(texto))
            if ia.quem == PARADO:
                self.assertIn(status, (400, 409), ascii((lang, texto)))
                self.assertEqual(ia.mensagens, [])
            if status == 200:
                self.assertEqual(corpo["pagou"], "plano" if ia.quem == PLANO else "chave")
                self.conferir_os_termos(corpo["termos"], termos_da_linha.palavras_da_linha(" ".join(texto.split())), ascii((texto, corpo)))

        silencio = logging.getLogger("de-mentira")
        silencio.disabled = True
        original = termos_da_linha.pasta_do_mes
        termos_da_linha.pasta_do_mes = lambda fila, lang: None
        self.addCleanup(setattr, termos_da_linha, "pasta_do_mes", original)
        self.conferir(1000, propriedade)
        self.assertGreaterEqual(vistos.count(200), len(vistos) // 20, "poucos pedidos chegam a uma resposta com Termos")

    def test_nada_trava_com_100_mil_letras(self):
        sem_os_quadraticos_conhecidos = ("a", "A", "put it up ", "не мальчик ", "😀", "👨‍👩‍👧", "‮שלום مرحبا ", "é", "́", "!?.,-", "a-", "а-", "a'", "a_", "&nbsp;", "<br>")
        chamadas = {
            "strip_anki_field": normalizacao.strip_anki_field,
            "extract_bold_texts": normalizacao.extract_bold_texts,
            "normalizar_frase_ru": normalizacao.normalizar_frase_ru,
            "normalize_en_word": normalizacao.normalize_en_word,
            "palavras_da_linha": termos_da_linha.palavras_da_linha,
        }
        for idioma in ("en", "ru"):
            chamadas["literal_target_terms " + idioma] = lambda linha, idioma=idioma: normalizacao.literal_target_terms(linha, linha, idioma)
            chamadas["extract_target_term " + idioma] = lambda linha, idioma=idioma: normalizacao.extract_target_term(linha, linha, idioma, normalizacao.normalizar_frase_ru)
        for pedaco in sem_os_quadraticos_conhecidos:
            linha = pedaco * math.ceil(100000 / len(pedaco))
            for nome, chamada in chamadas.items():
                inicio = time.monotonic()
                chamada(linha)
                self.assertLess(time.monotonic() - inicio, 1.5, "%s com %s repetido" % (nome, ascii(pedaco)))


if __name__ == "__main__":
    unittest.main()
