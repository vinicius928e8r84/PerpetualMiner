import os
import re
import socket
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import cartao_simples, tipo_de_nota, voz
from complemento.audio_do_cartao import VozDoGoogle
from complemento.cartao_simples import FraseComTermo
from complemento.motor import config_loader, estilos, nota_do_cartao
from complemento.motor_do_cartao import EsperasDaOpenai
from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import ID, EnvioNoTeste, pedido
from complemento.test_openai_de_mentira import OpenAIDeMentira
from complemento.test_renderizador_de_mentira import renderizar
from complemento.test_voz_de_mentira import VozDeMentira, audio_de_mentira

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INGLES = FraseComTermo("en", "She gave up smoking", "gave up", "Série - The Office - S01E01")
RUSSO = FraseComTermo("ru", "Я не мальчик!", "мальчик")
SO_DA_IA = ("pronuncia", "literal", "natural", "cena", "imagem", "definicao", "outro_exemplo", "dica", "significado_simples", "gatilho", "silaba_forte",
            "morfologia", "explicacao_das_cores", "mesma_raiz", "raiz")
AUDIOS = nota_do_cartao.AlemDoTexto(audio_da_frase="pm1_phrase.mp3", audio_da_palavra="pm1_word.mp3")
SEM_ESPERA = (0, 0)
BLOCO_VAZIO = re.compile(r"<(div|b|span)\b(?![^>]*\bhidden\b)[^>]*>(?:\s|<br\s*/?>)*</\1>")
ESCONDIDO_ATE_A_PESSOA_ESCREVER = re.compile(r'<div class="escreveu"[^>]*\bhidden>.*?</div></div>', re.DOTALL)
QUEM_CARREGA_O_CARTAO_SIMPLES = """
import importlib, os, sys
sys.path.insert(0, sys.argv[1])
fora = ("test_", "cartao_simples", "empacotar", "versao_no_merge", "__init__")
nomes = [nome[:-3] for nome in sorted(os.listdir(os.path.join(sys.argv[1], "complemento"))) if nome.endswith(".py") and not nome.startswith(fora)]
for nome in nomes:
    importlib.import_module("complemento." + nome)
print(len(nomes), "complemento.envio" in sys.modules, "complemento.cartao_simples" in sys.modules)
"""


def montar(minerada, servidor, config=None, frente=tipo_de_nota.FRENTE_PADRAO):
    ligado = cartao_simples.cartao_simples(VozDoGoogle(servidor.base, EsperasDaOpenai(threading.Event(), SEM_ESPERA)), ligado=True)
    return ligado.montar(minerada, "pm1", config or config_loader.base_config(), frente)


def nota_de(minerada, frente=tipo_de_nota.FRENTE_PADRAO):
    with VozDeMentira() as servidor:
        return montar(minerada, servidor, frente=frente)[0]


def lados_do_cartao(minerada, frente):
    modelo = tipo_de_nota.definicao(minerada.lang, frente=frente)["modelos"][0]
    return renderizar(modelo["frente"], modelo["verso"], nota_de(minerada, frente)["campos"])


def na_tela(minerada, frente):
    return [ESCONDIDO_ATE_A_PESSOA_ESCREVER.sub("", lado) for lado in lados_do_cartao(minerada, frente)]


def frentes_com_bloco_vazio(minerada):
    return [frente for frente in tipo_de_nota.FRENTES if any(BLOCO_VAZIO.search(lado) for lado in na_tela(minerada, frente))]


class ANotaTemOMesmoFormatoDaDeHoje(unittest.TestCase):
    def test_em_ingles_sao_os_campos_que_a_nota_de_hoje_teria_so_com_a_frase_o_termo_e_o_audio(self):
        texto = "Source Context: Série - The Office - S01E01\n\nFront: She *gave up* smoking\n\nBack: gave up"
        self.assertEqual(nota_de(INGLES), nota_do_cartao.campos_da_nota(texto, "en", nivel="intermediario", alem_do_texto=AUDIOS))

    def test_em_russo_sao_os_campos_que_a_nota_de_hoje_teria_com_o_termo_marcado_na_frase(self):
        texto = "Front\nЯ не *мальчик*!\n\nBack\nWord: мальчик"
        alem_do_texto = nota_do_cartao.AlemDoTexto("мальчик", AUDIOS.audio_da_frase, AUDIOS.audio_da_palavra)
        self.assertEqual(nota_de(RUSSO), nota_do_cartao.campos_da_nota(texto, "ru", nivel="iniciante", alem_do_texto=alem_do_texto))

    def test_todo_campo_que_a_ia_escreve_fica_fora_da_nota(self):
        for minerada in (INGLES, RUSSO):
            campos = nota_de(minerada)["campos"]
            nomes = estilos.idioma(minerada.lang)["campos"]
            with self.subTest(lang=minerada.lang):
                self.assertEqual([chave for chave in SO_DA_IA if nomes.get(chave) in campos], [])
                self.assertEqual([nome for nome, valor in campos.items() if not valor.strip()], [])

    def test_o_anki_aceita_a_nota_no_tipo_de_nota_de_cada_idioma(self):
        for minerada in (INGLES, RUSSO):
            with self.subTest(lang=minerada.lang):
                self.assertLessEqual(set(nota_de(minerada)["campos"]), set(tipo_de_nota.definicao(minerada.lang)["campos"]))


class OTermoFicaMarcadoNaFrase(unittest.TestCase):
    def _frase_e_lacuna(self, lang, frase, termo):
        campos = nota_de(FraseComTermo(lang, frase, termo))["campos"]
        return campos["Frase"], campos.get("Frase com lacuna")

    def test_o_termo_repetido_e_marcado_todas_as_vezes_e_a_lacuna_nao_entrega_a_resposta(self):
        frase, lacuna = self._frase_e_lacuna("en", "Run, she said, and I run", "run")
        self.assertEqual(frase, "<b>Run</b>, she said, and I <b>run</b>")
        self.assertEqual(lacuna, '<b class="lacuna">[…]</b>, she said, and I <b class="lacuna">[…]</b>')

    def test_o_termo_de_varias_palavras_e_achado_mesmo_com_espacos_e_quebra_de_linha(self):
        frase, _ = self._frase_e_lacuna("en", "Don't take it\nfor  granted, ok?", "take it for granted")
        self.assertEqual(frase, "Don't <b>take it for granted</b>, ok?")

    def test_o_termo_dentro_de_outra_palavra_nao_e_marcado(self):
        self.assertEqual(self._frase_e_lacuna("en", "Start the art class", "art"),
                         ("Start the <b>art</b> class", 'Start the <b class="lacuna">[…]</b> class'))
        self.assertEqual(self._frase_e_lacuna("ru", "Несколько дней не было", "не")[0], "Несколько дней <b>не</b> было")

    def test_o_termo_que_a_frase_nao_traz_escrito_igual_deixa_a_frase_sem_marca_e_sem_lacuna(self):
        self.assertEqual(self._frase_e_lacuna("en", "They restarted it", "start"), ("They restarted it", None))

    def test_o_termo_russo_com_e_ou_yo_e_o_mesmo(self):
        self.assertEqual(self._frase_e_lacuna("ru", "Дай еще чаю", "ещё")[0], "Дай <b>еще</b> чаю")
        self.assertEqual(self._frase_e_lacuna("ru", "Дай ещё чаю", "еще")[0], "Дай <b>ещё</b> чаю")

    def test_aspas_e_html_da_frase_aparecem_como_texto(self):
        nota = nota_de(FraseComTermo("en", 'Use "<b>bold</b>" & <script>x</script> *now*', "<b>bold</b>"))
        self.assertEqual(nota["campos"]["Frase"], 'Use "<b>&lt;b&gt;bold&lt;/b&gt;</b>" &amp; &lt;script&gt;x&lt;/script&gt; *now*')
        self.assertEqual(nota["campos"]["Palavra"], "&lt;b&gt;bold&lt;/b&gt;")
        self.assertEqual(nota["campos"]["Frase com lacuna"], 'Use "<b class="lacuna">[…]</b>" &amp; &lt;script&gt;x&lt;/script&gt; *now*')

    def test_o_termo_com_letras_de_expressao_regular_e_procurado_como_texto(self):
        self.assertEqual(self._frase_e_lacuna("en", "I code in C++ (a lot)", "C++")[0], "I code in <b>C++</b> (a lot)")


class AVozGratuita(unittest.TestCase):
    def test_a_palavra_e_a_frase_sao_ditas_com_o_sotaque_da_configuracao_e_os_arquivos_sao_os_da_nota(self):
        config = config_loader.base_config()
        config["tts"]["profiles"]["en"]["phrase"]["tld"] = "ca"
        with VozDeMentira() as servidor:
            nota, arquivos = montar(INGLES, servidor, config)
        self.assertEqual(arquivos, {"pm1_word.mp3": audio_de_mentira("com", "en", "gave up"), "pm1_phrase.mp3": audio_de_mentira("ca", "en", "She gave up smoking")})
        self.assertEqual((nota["campos"]["Áudio da palavra"], nota["campos"]["Áudio da frase"]), ("[sound:pm1_word.mp3]", "[sound:pm1_phrase.mp3]"))

    def test_a_frase_russa_e_dita_em_russo(self):
        with VozDeMentira() as servidor:
            montar(RUSSO, servidor)
            pedidos = servidor.pedidos
        self.assertEqual(pedidos, [("ru", "ru", "мальчик"), ("ru", "ru", "Я не мальчик!")])

    def test_a_voz_diz_o_html_e_as_aspas_como_a_pessoa_minerou(self):
        with VozDeMentira() as servidor:
            montar(FraseComTermo("en", 'Say "a < b" now', "now"), servidor)
            pedidos = servidor.pedidos
        self.assertEqual([texto for _, _, texto in pedidos], ["now", 'Say "a < b" now'])

    def test_a_voz_que_falha_da_o_codigo_da_falha_e_nenhuma_nota(self):
        for sotaque, status, codigo in (("com", 400, voz.RECUSADA), ("co.uk", 400, voz.RECUSADA), ("*", 503, voz.FORA_DO_AR)):
            with self.subTest(sotaque=sotaque, status=status), VozDeMentira() as servidor:
                servidor.recusar(sotaque, status)
                with self.assertRaises(voz.ErroDaVoz) as falha:
                    montar(INGLES, servidor)
                self.assertEqual(falha.exception.codigo, codigo)

    def test_a_voz_sem_audio_e_o_termo_vazio_tambem_nao_dao_nota(self):
        with VozDeMentira() as servidor:
            with self.assertRaises(voz.ErroDaVoz) as sem_termo:
                montar(FraseComTermo("en", "She gave up", " "), servidor)
            servidor.sem_audio()
            with self.assertRaises(voz.ErroDaVoz) as sem_audio:
                montar(INGLES, servidor)
        self.assertEqual((sem_termo.exception.codigo, sem_audio.exception.codigo), (voz.SEM_AUDIO, voz.SEM_AUDIO))

    def test_a_falha_passageira_da_voz_e_tentada_de_novo(self):
        with VozDeMentira() as servidor:
            servidor.recusar("com", 503, vezes=1)
            _, arquivos = montar(INGLES, servidor)
        self.assertEqual(sorted(arquivos), ["pm1_phrase.mp3", "pm1_word.mp3"])


class NenhumaIAEChamada(unittest.TestCase):
    def test_so_a_voz_gratuita_recebe_conexao_mesmo_quando_ela_falha(self):
        ligar, destinos = socket.create_connection, []

        def anotar(endereco, *args, **kwargs):
            destinos.append(endereco)
            return ligar(endereco, *args, **kwargs)

        with OpenAIDeMentira() as openai, VozDeMentira() as servidor, mock.patch("socket.create_connection", anotar):
            montar(INGLES, servidor)
            montar(RUSSO, servidor)
            servidor.recusar("*", 400)
            with self.assertRaises(voz.ErroDaVoz):
                montar(INGLES, servidor)
            da_voz = int(re.search(r":(\d+)/", servidor.base).group(1))
            pedidos_a_ia = openai.pedidos + openai.chats + openai.imagens + openai.falas
        self.assertEqual({porta for _, porta in destinos}, {da_voz})
        self.assertEqual(len(destinos), 5)
        self.assertEqual(pedidos_a_ia, [])


class OCartaoNaTela(unittest.TestCase):
    def test_nenhuma_frente_mostra_um_bloco_vazio(self):
        self.assertEqual(frentes_com_bloco_vazio(INGLES), [])
        self.assertEqual(frentes_com_bloco_vazio(RUSSO), [])

    def test_a_producao_pergunta_com_a_lacuna_e_sem_lacuna_com_o_termo(self):
        for minerada, pergunta in (
            (INGLES, 'She <b class="lacuna">[…]</b> smoking'),
            (RUSSO, 'Я не <b class="lacuna">[…]</b>!'),
            (FraseComTermo("en", "They restarted R&D", "start R&D"), "start R&amp;D"),
        ):
            with self.subTest(termo=minerada.termo):
                self.assertIn('<div class="frase">%s</div>' % pergunta, lados_do_cartao(minerada, "producao")[0])

    def test_so_na_producao_a_pergunta_ocupa_o_campo_da_definicao(self):
        com = [frente for frente in tipo_de_nota.FRENTES if "Definição" in nota_de(INGLES, frente)["campos"]]
        self.assertEqual(com, ["producao"])

    def test_nenhum_titulo_de_campo_da_ia_aparece(self):
        for minerada in (INGLES, RUSSO):
            titulos = [titulo for frente in tipo_de_nota.FRENTES for lado in na_tela(minerada, frente) for titulo in re.findall(r'class="rotulo">([^<]*)<', lado)]
            self.assertEqual(titulos, ["Exemplo"], minerada.lang)

    def test_em_ingles_o_verso_da_frente_padrao_mostra_a_frase_e_o_termo_com_os_dois_audios(self):
        frente, verso = lados_do_cartao(INGLES, tipo_de_nota.FRENTE_PADRAO)
        self.assertEqual(frente, '<div class="frase">She <b>gave up</b> smoking</div>\n[anki:play:q:0]')
        self.assertIn('<div class="palavra">gave up [anki:play:a:0]</div>', verso)

    def test_em_russo_o_verso_da_frente_padrao_repete_a_frente_com_o_termo_marcado(self):
        frente, verso = lados_do_cartao(RUSSO, tipo_de_nota.FRENTE_PADRAO)
        self.assertIn("Я не <b>мальчик</b>!", frente)
        self.assertEqual(verso.strip(), frente + "\n<hr id=answer>")


class Desligado(unittest.TestCase):
    def test_nasce_desligado_e_desligado_nao_ha_o_que_chamar(self):
        with VozDeMentira() as servidor:
            simples = cartao_simples.cartao_simples(VozDoGoogle(servidor.base, EsperasDaOpenai(threading.Event(), SEM_ESPERA)))
            pedidos = servidor.pedidos
        self.assertIs(cartao_simples.CARTAO_SIMPLES_LIGADO, False)
        self.assertIsNone(simples)
        self.assertEqual(pedidos, [])

    def test_nenhum_modulo_da_conexao_carrega_o_cartao_simples(self):
        saida = subprocess.run([sys.executable, "-c", QUEM_CARREGA_O_CARTAO_SIMPLES, RAIZ], stdout=subprocess.PIPE, check=True, timeout=60)
        quantos, carregou_o_envio, carregou_o_simples = saida.stdout.decode("ascii").split()
        self.assertGreater(int(quantos), 50)
        self.assertEqual((carregou_o_envio, carregou_o_simples), ("True", "False"))

    def _envio(self, lang, linha):
        colecao = ColecaoEmMemoria({"baralhos": [{"nome": "Meu baralho"}]})
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, colecao=colecao) as conexao:
            conexao.criar(pedido(ID, linha, lang=lang, baralho="Meu baralho"))
            estado = conexao.esperar(ID)
            return {"status": estado["status"], "cards": estado["cards"], "notas": colecao.gravadas, "voz": conexao.voz.pedidos, "textos": len(conexao.openai.chats)}

    def test_o_envio_da_o_mesmo_cartao_com_e_sem_o_cartao_simples_no_complemento(self):
        for lang, linha in (("en", "gave up : She gave up smoking [Context: Série - The Office - S01E01]"), ("ru", "мальчик : Я не мальчик!")):
            with self.subTest(lang=lang):
                com = self._envio(lang, linha)
                with mock.patch.dict(sys.modules, {"complemento.cartao_simples": None}):
                    sem = self._envio(lang, linha)
                self.assertEqual(com, sem)
                self.assertEqual((com["status"], com["textos"], len(com["notas"])), ("completed", 1, 1))
                self.assertIn("Tradução natural", com["notas"][0]["campos"])


if __name__ == "__main__":
    unittest.main()
