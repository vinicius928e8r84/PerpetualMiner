import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import tipo_de_nota
from complemento.cartao_simples import FraseComTermo, FrenteDoCartaoSimples
from complemento.motor import estilos, nota_do_cartao, send_to_anki
from complemento.nota_a_gravar import FrenteDoCartao, NotaAGravar
from complemento.test_cartao_simples import nota_de
from complemento.test_colecao_em_memoria import ColecaoEmMemoria

BARALHO = "Meu baralho"
IA, SIMPLES = "ia", "simples"
COM_SINAIS = (
    ("I love rock & roll", "rock & roll"),
    ("Call AT&T now", "now"),
    ("Profit > loss, always", "loss"),
    ("I <3 you so much", "much"),
    ("I <3 you so much", "<3"),
)


def nota_da_ia(minerada):
    texto = "Front: %s\n\nBack: %s – /x/\n\nDefinition: y" % (minerada.frase.replace(minerada.termo, "*%s*" % minerada.termo), minerada.termo)
    return nota_do_cartao.campos_da_nota(texto, minerada.lang, nivel="intermediario")


def frente_de(quem, nota, lang):
    frentes = (nota["campo_da_frente"],) + estilos.nomes_da_frente_de_antes()
    if quem == SIMPLES:
        return FrenteDoCartaoSimples(frentes, nota, lang)
    return FrenteDoCartao(frentes, nota["frente_normalizada"], lambda valor: send_to_anki.normalize_front(valor, lang))


class ColecaoDoTeste:
    def __init__(self):
        self.colecao = ColecaoEmMemoria({"baralhos": [{"nome": BARALHO}]})

    def gravar(self, quem, minerada):
        nota = nota_da_ia(minerada) if quem == IA else nota_de(minerada)
        tipo = tipo_de_nota.definicao(minerada.lang)
        tipo_de_nota.garantir(self.colecao, tipo)
        guid = "pm%d" % len(self.colecao.gravadas)
        return self.colecao.gravar_cartao(NotaAGravar(BARALHO, tipo["nome"], nota["campos"], (), guid), frente_de(quem, nota, minerada.lang))


def gravar_em_ordem(*cartoes):
    colecao = ColecaoDoTeste()
    return [colecao.gravar(quem, minerada) for quem, minerada in cartoes]


class AMesmaFraseComSinaisDaUmCartaoSo(unittest.TestCase):
    def test_o_cartao_da_ia_e_o_simples_da_mesma_frase_sao_o_mesmo_em_qualquer_ordem(self):
        for frase, termo in COM_SINAIS:
            minerada = FraseComTermo("en", frase, termo)
            for primeiro, segundo in ((IA, SIMPLES), (SIMPLES, IA), (SIMPLES, SIMPLES)):
                with self.subTest(frase=frase, termo=termo, primeiro=primeiro, segundo=segundo):
                    self.assertEqual(gravar_em_ordem((primeiro, minerada), (segundo, minerada)), ["added", "duplicate"])

    def test_a_frase_que_o_navegador_leria_como_html_tambem_nao_se_repete_entre_dois_simples(self):
        for frase in ("Type &lt; or &copy here", "Use the <b> tag here", "End it with </p> here"):
            minerada = FraseComTermo("en", frase, "here")
            with self.subTest(frase=frase):
                self.assertEqual(gravar_em_ordem((SIMPLES, minerada), (SIMPLES, minerada)), ["added", "duplicate"])


class AFraseComSinaisApareceComoFoiMinerada(unittest.TestCase):
    def test_so_a_frase_que_o_navegador_leria_como_html_e_protegida(self):
        for frase, na_nota in (
            ("AT&T > you", "AT&T > <b>you</b>"),
            ("Type &lt; for you", "Type &amp;lt; for <b>you</b>"),
            ("Type &copy for you", "Type &amp;copy for <b>you</b>"),
            ("Type &#60 for you", "Type &amp;#60 for <b>you</b>"),
            ("Use <i> for you", "Use &lt;i&gt; for <b>you</b>"),
            ("Use </i> for you", "Use &lt;/i&gt; for <b>you</b>"),
            ("Use <!-- for you", "Use &lt;!-- for <b>you</b>"),
        ):
            with self.subTest(frase=frase):
                self.assertEqual(nota_de(FraseComTermo("en", frase, "you"))["campos"]["Frase"], na_nota)

    def test_a_lacuna_da_frase_com_sinal_de_menor_continua_escondendo_so_o_termo(self):
        self.assertEqual(nota_de(FraseComTermo("en", "I <3 you", "you"))["campos"]["Frase com lacuna"], 'I &lt;3 <b class="lacuna">[…]</b>')


if __name__ == "__main__":
    unittest.main()
