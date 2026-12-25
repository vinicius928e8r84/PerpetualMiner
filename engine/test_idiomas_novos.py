import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile
from contextlib import contextmanager
from pathlib import Path
from unittest import mock

import estilos
import generate_cards
import nota_do_cartao
from extract_prompts import image_scene
from image_queries import _extract_multiline_image_queries
from parser import get_card_jobs, parse_line
from send_to_anki import _COLOR_PALETTE, _extract_alignments

RAIZ = Path(__file__).resolve().parent
sys.path.append(str(RAIZ.parent))

from complemento import empacotar

NOVOS = json.loads((RAIZ / "estilos_dos_idiomas_novos.json").read_text(encoding="utf-8"))
NOME_NO_PROMPT = {
    "es": "Spanish", "pt": "Portuguese", "fr": "French", "de": "German", "it": "Italian",
    "ja": "Japanese", "zh": "Chinese (Mandarin)", "ko": "Korean",
}
LINGUA_MATERNA = {"en": "English", "pt": "Brazilian Portuguese"}
LINGUA_DOS_PEDACOS = {"en": "English", "pt": "Portuguese"}
PRONUNCIA_PROPRIA = {"ja": "Hepburn romaji", "zh": "pinyin with tone marks", "ko": "Revised Romanization"}
CONSULTAS_PEDIDAS = [
    "Main visible object or action, in English words",
    "Common synonym of query 1, in English words",
    "Concrete symbol of the meaning, in English words",
    "Person's action or facial expression, in English words",
    "Broader everyday scene, in English words",
    "Literal image of the expression, or another common wording, in English words",
]
REGRAS_DE_TODOS = (
    "Write one card for the whole phrase.",
    "The phrase exactly as provided, in the original script. Never include the [Context: ...] line.",
    "The first chunk of a pair is copied verbatim from the Front, in the original script.",
    "Each chunk is one continuous piece of its line.",
    "Do not smooth it out.",
    "nothing before or after, no code fences",
    "Write exactly six English queries",
)
ONDE_O_IDIOMA_E_DITO = ("learner of %s whose", "one %s phrase,", "stays in %s.", "grammar of %s even")
DO_INGLES_AO_PORTUGUES = (
    ("native language is English.", "native language is Brazilian Portuguese."),
    ("Gist are in English. No Portuguese allowed in any explanation line.", "Gist are in Brazilian Portuguese. Never write an explanation line in English."),
    ("line are also in English.", "line are in English."),
    ("the phrase in English word by word", "the phrase in Portuguese word by word"),
    ("how an English speaker would", "how a Brazilian would"),
    ("one short sentence in English about", "one short sentence in Portuguese about"),
    ("a different English sentence", "a different Portuguese sentence"),
    ('("anything-at-all", not "nothing",', '("qualquer-coisa", not "nada",'),
    ("the English words that gloss", "the Portuguese words that gloss"),
    ("The English chunk of each pair", "The Portuguese chunk of each pair"),
    ("map to several English words", "map to several Portuguese words"),
    ("[word-by-word English,", "[word-by-word Portuguese,"),
    ("[natural English]", "[natural Portuguese]"),
    ("[one short English sentence]", "[one short Portuguese sentence]"),
    ("1 | [chunk of the phrase] | [Literal English chunk]", "1 | [chunk of the phrase] | [Literal Portuguese chunk]"),
    ("2 | [chunk of the phrase] | [Literal English chunk]", "2 | [chunk of the phrase] | [Literal Portuguese chunk]"),
    ("Pronunciation: ya nee MAHL-cheek", "Pronunciation: ia ni MAL-tchik"),
    ("Literal: I not boy!", "Literal: Eu não menino!"),
    ("Natural: I'm not a boy!", "Natural: Eu não sou um menino!"),
    ("Gist: Someone corrects a person who took them for a boy.", "Gist: Alguém corrige quem achou que era um menino."),
    ("1 | Я | I 2 | не | not 3 | мальчик | boy", "1 | Я | Eu 2 | не | não 3 | мальчик | menino"),
    ("The explanation lines are in English.", "The explanation lines are in Brazilian Portuguese."),
    ("with the English chunks copied", "with the Portuguese chunks copied"),
)


def variantes():
    for lang, idioma in NOVOS.items():
        for explicacao, variante in idioma["niveis"]["iniciante"]["explicacoes"].items():
            yield lang, explicacao, variante


def texto_do_prompt(variante):
    return (RAIZ / variante["prompt"]).read_text(encoding="utf-8")


def trocar_uma_vez(texto, de, para):
    if texto.count(de) != 1:
        raise AssertionError("%r aparece %d vezes na instrução" % (de, texto.count(de)))
    return texto.replace(de, para)


def regras_comuns(lang, variante):
    regras = " ".join(texto_do_prompt(variante).split())
    for parte_do_idioma in (r"- Pronunciation: .+?(?= - Literal: )", r"NOTES ON .+?(?=ALIGNMENT \()"):
        regras, cortes = re.subn(parte_do_idioma, "", regras)
        if cortes != 1:
            raise AssertionError("%r aparece %d vezes na instrução" % (parte_do_idioma, cortes))
    for trecho in ONDE_O_IDIOMA_E_DITO:
        regras = trocar_uma_vez(regras, trecho % NOME_NO_PROMPT[lang], trecho % "IDIOMA")
    return regras


def em_portugues(regras):
    for ingles, portugues in DO_INGLES_AO_PORTUGUES:
        regras = trocar_uma_vez(regras, ingles, portugues)
    return regras


@contextmanager
def com_os_pedidos(pedidos):
    with mock.patch.object(estilos, "_PADRAO", estilos._PADRAO):
        estilos.carregar(pedidos)
        yield


def com_os_novos(explicacao):
    return com_os_pedidos({lang: explicacao for lang, idioma in NOVOS.items() if explicacao in idioma["niveis"]["iniciante"]["explicacoes"]})


def o_que_o_motor_da(langs):
    return {
        lang: (estilos.idioma(lang), [(estilos.estilo(lang, nivel), estilos.exemplo(lang, nivel)) for nivel in estilos.niveis(lang)])
        for lang in langs
    }


def cartao_escrito(lang, frase, resposta):
    pedidos = []

    def pedir(sistema, mensagem, nome):
        pedidos.append((sistema, mensagem))
        return "Anki Card\n" + resposta

    with tempfile.TemporaryDirectory() as pasta:
        estilo = estilos.estilo(lang)
        estilo["prompt"] = str(RAIZ / estilo["prompt"])
        trabalho = get_card_jobs(parse_line(estilo["entrada"], frase))[0]
        falha = generate_cards.escrever(trabalho, {"lang": lang, "estilo": estilo, "paths": {"output_dir": pasta}}, pedir, "1-0")
        if falha:
            raise AssertionError(falha)
        return (Path(pasta) / "1-0.txt").read_text(encoding="utf-8"), pedidos


def pintados(campo):
    return re.findall(r'<span style="color: (#\w+);">(.*?)</span>', campo)


class AsInstrucoesDosIdiomasNovos(unittest.TestCase):
    def test_os_oito_idiomas_tem_o_iniciante_em_ingles_e_em_portugues_e_o_portugues_so_em_ingles(self):
        self.assertEqual(list(NOVOS), list(NOME_NO_PROMPT))
        for lang, idioma in NOVOS.items():
            with self.subTest(lang=lang):
                self.assertEqual(list(idioma["niveis"]), ["iniciante"])
                self.assertEqual(list(idioma["niveis"]["iniciante"]["explicacoes"]), ["en"] if lang == "pt" else ["en", "pt"])

    def test_os_idiomas_novos_ainda_nao_sao_oferecidos_pelo_motor(self):
        self.assertEqual(set(estilos.idiomas()) & set(NOVOS), set())

    def test_cada_variante_tem_o_seu_arquivo_e_nenhum_arquivo_sobra(self):
        esperados = {"%s_iniciante_%s.txt" % (lang, explicacao) for lang, explicacao, _ in variantes()}
        self.assertEqual({Path(variante["prompt"]).name for _, _, variante in variantes()}, esperados)
        self.assertEqual({arquivo.name for arquivo in (RAIZ / "prompts").glob("*_iniciante_*.txt")}, esperados)
        for lang, explicacao, variante in variantes():
            self.assertEqual(Path(variante["prompt"]).name, "%s_iniciante_%s.txt" % (lang, explicacao))

    def test_cada_instrucao_diz_o_idioma_da_frase_e_a_lingua_da_explicacao_do_seu_arquivo(self):
        for lang, explicacao, variante in variantes():
            with self.subTest(lang=lang, explicacao=explicacao):
                prompt = " ".join(texto_do_prompt(variante).split())
                nome, materna = NOME_NO_PROMPT[lang], LINGUA_MATERNA[explicacao]
                self.assertIn("BEGINNER learner of %s whose native language is %s." % (nome, materna), prompt)
                self.assertIn("Only the phrase stays in %s." % nome, prompt)
                self.assertIn("Pronunciation, Literal, Natural and Gist are in %s." % materna, prompt)
                self.assertIn("The explanation lines are in %s." % materna, prompt)
                self.assertIn("NOTES ON %s" % nome.upper(), prompt)
                self.assertRegex(prompt, "No Portuguese allowed" if explicacao == "en" else "Never write an explanation line in English")
                self.assertEqual("Brazilian Portuguese" in prompt, explicacao == "pt")
                self.assertNotRegex(prompt, r"\{\w+\}")

    def test_cada_instrucao_leva_as_regras_da_frase_inteira_e_so_os_rotulos_que_o_estilo_mostra(self):
        for lang, explicacao, variante in variantes():
            with self.subTest(lang=lang, explicacao=explicacao):
                prompt = " ".join(texto_do_prompt(variante).split())
                for regra in REGRAS_DE_TODOS:
                    self.assertIn(regra, prompt)
                pedidas = {parte for parte in estilos.DADOS["rotulos"] if "%s: [" % estilos.rotulo(parte) in prompt}
                self.assertEqual(pedidas, {parte for parte in NOVOS[lang]["ordem_do_verso"] if estilos.rotulo(parte)})

    def test_as_regras_comuns_das_quinze_instrucoes_sao_iguais(self):
        em_ingles = regras_comuns("es", NOVOS["es"]["niveis"]["iniciante"]["explicacoes"]["en"])
        esperadas = {"en": em_ingles, "pt": em_portugues(em_ingles)}
        self.assertEqual(len(list(variantes())), 15)
        for lang, explicacao, variante in variantes():
            with self.subTest(lang=lang, explicacao=explicacao):
                self.assertEqual(regras_comuns(lang, variante).split(" - "), esperadas[explicacao].split(" - "))

    def test_o_alinhamento_copia_os_pedacos_da_linha_literal_na_lingua_da_explicacao(self):
        for lang, explicacao, variante in variantes():
            with self.subTest(lang=lang, explicacao=explicacao):
                prompt, lingua = " ".join(texto_do_prompt(variante).split()), LINGUA_DOS_PEDACOS[explicacao]
                self.assertIn("The %s chunk of each pair MUST be copied verbatim from the Literal line" % lingua, prompt)
                self.assertIn("Alignment: 1 | [chunk of the phrase] | [Literal %s chunk]" % lingua, prompt)

    def test_a_pronuncia_segue_a_escrita_propria_do_japones_do_chines_e_do_coreano_e_nos_outros_a_da_lingua_da_pessoa(self):
        for lang, explicacao, variante in variantes():
            with self.subTest(lang=lang, explicacao=explicacao):
                regra = re.search(r"- Pronunciation: (.+?) - Literal:", " ".join(texto_do_prompt(variante).split())).group(1)
                leitor = "an English speaker" if explicacao == "en" else "a Brazilian"
                self.assertTrue(regra.startswith(PRONUNCIA_PROPRIA.get(lang, "a respelling")), regra)
                self.assertEqual(leitor in regra, lang not in PRONUNCIA_PROPRIA)

    def test_as_buscas_de_imagem_sao_seis_curtas_e_em_ingles_como_o_motor_as_le(self):
        for lang, explicacao, variante in variantes():
            with self.subTest(lang=lang, explicacao=explicacao):
                pedido, exemplo = texto_do_prompt(variante).split("Example of the format")
                self.assertEqual(_extract_multiline_image_queries(pedido), CONSULTAS_PEDIDAS)
                buscas = _extract_multiline_image_queries(exemplo)
                self.assertEqual(len(buscas), 6)
                self.assertTrue(all(1 <= len(busca.split()) <= 3 for busca in buscas), buscas)
                self.assertIn("no text in the image", image_scene(exemplo))


class AsEntradasDosIdiomasNovos(unittest.TestCase):
    def test_cada_idioma_novo_parte_da_frase_inteira_com_tipo_de_nota_e_baralho_proprios(self):
        for lang, idioma in NOVOS.items():
            with self.subTest(lang=lang):
                self.assertEqual(idioma["entrada"], "frase")
                self.assertEqual(idioma["tipo_de_nota"], "PerpetualMiner " + idioma["nome"])
                self.assertEqual(idioma["baralho"], "PerpetualMiner::" + idioma["nome"])
        self.assertEqual(len({idioma["nome"] for idioma in NOVOS.values()}), len(NOVOS))

    def test_os_campos_nascem_completos_como_os_do_russo_sem_os_da_morfologia(self):
        da_morfologia = {"silaba_forte", "morfologia", "explicacao_das_cores", "mesma_raiz", "raiz"}
        for lang, idioma in NOVOS.items():
            with self.subTest(lang=lang):
                self.assertEqual(idioma["campos"], [campo for campo in estilos.DADOS["idiomas"]["ru"]["campos"] if campo not in da_morfologia])

    def test_o_iniciante_mostra_as_mesmas_partes_do_iniciante_do_russo(self):
        russo = estilos.estilo("ru")
        for lang, idioma in NOVOS.items():
            with self.subTest(lang=lang):
                nivel = idioma["niveis"]["iniciante"]
                self.assertEqual((nivel["verso"], nivel["guarda"], nivel["cores"]), (russo["verso"], russo["guarda"], russo["cores"]))

    def test_o_exemplo_passa_pelo_motor_e_vira_nota_com_cada_pedaco_da_mesma_cor_na_frase_e_na_literal(self):
        for lang, explicacao, variante in variantes():
            with self.subTest(lang=lang, explicacao=explicacao), com_os_novos(explicacao):
                exemplo = estilos.exemplo(lang)
                frase = variante["exemplo"]["texto"][1]
                texto, pedidos = cartao_escrito(lang, frase, exemplo["texto"])
                self.assertEqual(pedidos, [(texto_do_prompt(variante).strip(), frase)])
                extras = nota_do_cartao.AlemDoTexto(palavra=exemplo["palavra"], audio_da_frase="a.mp3", audio_da_palavra="b.mp3", imagem="c.jpg")
                campos = nota_do_cartao.campos_da_nota(texto, lang, alem_do_texto=extras)["campos"]

                pares = _extract_alignments(texto)
                self.assertGreaterEqual(len(pares), 2)
                self.assertEqual(pintados(campos["Frase"]), list(zip(_COLOR_PALETTE, [pedaco for pedaco, _ in pares])))
                self.assertEqual(pintados(campos["Tradução literal"]), list(zip(_COLOR_PALETTE, [pedaco for _, pedaco in pares])))
                self.assertEqual(re.sub(r"<[^>]+>", "", campos["Frase"]), frase)
                self.assertIn("[…]", campos["Frase com lacuna"])
                nomes = estilos.idioma(lang)["campos"]
                escritas = NOVOS[lang]["ordem_do_verso"] + ["frase", "palavra", "audio_da_frase", "audio_da_palavra", "lacuna", "dica"]
                self.assertEqual(set(campos), {nomes[parte] for parte in escritas})

    def test_o_exemplo_em_ingles_e_o_em_portugues_sao_da_mesma_frase_com_outra_explicacao(self):
        for lang, idioma in NOVOS.items():
            textos = [variante["exemplo"]["texto"] for variante in idioma["niveis"]["iniciante"]["explicacoes"].values()]
            if len(textos) < 2:
                continue
            with self.subTest(lang=lang):
                self.assertEqual(textos[0][1], textos[1][1])
                for rotulo in ("Literal: ", "Natural: ", "Gist: "):
                    ingles, portugues = ([linha for linha in texto if linha.startswith(rotulo)] for texto in textos)
                    self.assertNotEqual(ingles, portugues)


class OsIdiomasNovosSoQuandoPedidos(unittest.TestCase):
    def test_sem_pedido_o_motor_so_tem_ingles_e_russo_e_nem_le_o_arquivo_dos_novos(self):
        with tempfile.TemporaryDirectory() as pasta:
            for nome in ("estilos.py", "estilos.json"):
                shutil.copy(str(RAIZ / nome), pasta)
            programa = "import estilos; estilos.carregar({}); print(estilos.idiomas())"
            saiu = subprocess.run([sys.executable, "-c", programa], cwd=pasta, capture_output=True, text=True)
        self.assertEqual((saiu.stdout.strip(), saiu.stderr), ("('en', 'ru')", ""))

    def test_so_o_idioma_pedido_entra_na_lingua_pedida_e_sai_quando_deixa_de_ser_pedido(self):
        for lang, explicacao, variante in variantes():
            with self.subTest(lang=lang, explicacao=explicacao), com_os_pedidos({lang: explicacao}):
                self.assertEqual(estilos.idiomas(), ("en", "ru", lang))
                self.assertEqual(estilos.niveis(lang), ("iniciante",))
                estilo = estilos.estilo(lang)
                self.assertEqual((estilo["explicacao"], estilo["prompt"]), (explicacao, variante["prompt"]))
                self.assertNotIn("explicacoes", estilo)
                estilos.carregar({})
                self.assertEqual(estilos.idiomas(), ("en", "ru"))

    def test_ingles_e_russo_ficam_iguais_com_os_oito_novos_carregados(self):
        antes = o_que_o_motor_da(("en", "ru"))
        for explicacao in ("en", "pt"):
            with self.subTest(explicacao=explicacao), com_os_novos(explicacao):
                self.assertGreater(len(estilos.idiomas()), 2)
                self.assertEqual(o_que_o_motor_da(("en", "ru")), antes)

    def test_um_pedido_que_nao_existe_falha_e_nao_troca_o_que_estava_carregado(self):
        with com_os_pedidos({"es": "en"}):
            for pedido in ({"fr": "pt", "xx": "en"}, {"pt": "pt"}, {"en": "pt"}):
                with self.subTest(pedido=pedido), self.assertRaises(KeyError):
                    estilos.carregar(pedido)
                self.assertEqual(estilos.idiomas(), ("en", "ru", "es"))


class OPacoteDaConexao(unittest.TestCase):
    def test_o_pacote_leva_os_dados_e_as_quinze_instrucoes_e_so_as_usa_quando_pedidas(self):
        programa = "\n".join((
            "import json, os, sys",
            "from conexao.motor import PASTA, estilos",
            "saida = [estilos.idiomas()]",
            "for lang, explicacao in json.loads(sys.argv[1]):",
            "    estilos.carregar({lang: explicacao})",
            "    with open(os.path.join(PASTA, estilos.estilo(lang)['prompt']), encoding='utf-8') as arquivo:",
            "        saida.append([lang, arquivo.read()])",
            "print(json.dumps(saida))",
        ))
        pedidos = [(lang, explicacao) for lang, explicacao, _ in variantes()]
        with tempfile.TemporaryDirectory() as pasta:
            with zipfile.ZipFile(empacotar.empacotar(str(Path(pasta) / "conexao.ankiaddon"), mod=1)) as pacote:
                pacote.extractall(str(Path(pasta) / "conexao"))
            saiu = subprocess.run([sys.executable, "-c", programa, json.dumps(pedidos)], cwd=pasta, capture_output=True, text=True)
        self.assertEqual(saiu.stderr, "")
        self.assertEqual(json.loads(saiu.stdout), [["en", "ru"]] + [[lang, texto_do_prompt(variante)] for lang, _, variante in variantes()])


if __name__ == "__main__":
    unittest.main()
