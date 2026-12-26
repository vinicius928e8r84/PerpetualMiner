import os
import sys
import tempfile
import types
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    from anki.collection import Collection
except ImportError:
    Collection = None

from complemento import no_anki, tipo_de_nota
from complemento.nota_a_gravar import NotaAGravar
from complemento.test_anki_de_mentira import AnkiComColecaoDeMentira, ThreadPrincipalDeMentira
from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import ID, OUTRO_ID, EnvioNoTeste, pedido

SO_O_DEFAULT = {"baralhos": [{"nome": "Default"}]}
BARALHO = "PerpetualMiner::Inglês"
TERCEIRO_ID = "99999999-aaaa-4bbb-8ccc-dddddddddddd"
TRES_ENVIOS = ((ID, "run : They keep running"), (OUTRO_ID, "give in : They gave in"), (TERCEIRO_ID, "look up : They look up"))
EDITADA = "I gave up&nbsp;suggar <i>last</i> year"
LIDA = "I gave up\xa0suggar last year"
CORRIGIDA = "I gave up sugar last year."


class AFraseEditadaNoAnki:
    def colecao_com(self, *notas):
        colecao = self.colecao_vazia()
        tipo_de_nota.preparar(colecao)
        for numero, escritos in enumerate(notas):
            campos = dict({"Frase": "She <b>gave up</b> %d" % numero, "Palavra": "gave up - /x/"}, **escritos)
            colecao.adicionar_nota(NotaAGravar(BARALHO, "PerpetualMiner Inglês", campos, [], "g-%d" % numero))
        return colecao

    def correcoes_pagas_em_tres_envios(self, colecao, correcao_de):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, colecao=colecao) as conexao:
            conexao.openai.correcao_de = correcao_de
            for job_id, linha in TRES_ENVIOS:
                conexao.criar(pedido(job_id, linha, baralho=BARALHO))
                self.assertEqual(conexao.esperar(job_id)["status"], "completed")
            return [escrita for _, escrita, _ in conexao.openai.correcoes]

    def test_a_frase_editada_no_anki_e_corrigida_e_paga_uma_vez_so_em_tres_envios(self):
        colecao = self.colecao_com({"Frase escrita": EDITADA})
        self.assertEqual(self.correcoes_pagas_em_tres_envios(colecao, lambda escrita: CORRIGIDA), [LIDA])
        campos = colecao.nota_gravada("g-0")["campos"]
        self.assertEqual((campos["Frase escrita"], campos["Escrito antes"], campos["Correção"]), (EDITADA, LIDA, CORRIGIDA))

    def test_vinte_frases_editadas_no_anki_nao_tomam_a_vez_da_frase_nova(self):
        editadas = ["I gave up&nbsp;sugar %d times" % numero for numero in range(20)]
        colecao = self.colecao_com(*[{"Frase escrita": escrita} for escrita in editadas + ["He give in"]])
        pagas = self.correcoes_pagas_em_tres_envios(colecao, lambda escrita: escrita + ".")
        self.assertEqual(pagas, [escrita.replace("&nbsp;", "\xa0") for escrita in editadas] + ["He give in"])

    def test_a_frase_editada_que_uma_versao_anterior_ja_corrigiu_nao_e_paga_de_novo(self):
        colecao = self.colecao_com({"Frase escrita": EDITADA, "Escrito antes": LIDA, "Correção": CORRIGIDA})
        self.assertEqual(self.correcoes_pagas_em_tres_envios(colecao, lambda escrita: "outra"), [])
        self.assertEqual(colecao.nota_gravada("g-0")["campos"]["Correção"], CORRIGIDA)

    def test_a_frase_ja_corrigida_e_depois_apagada_no_anki_nao_e_paga(self):
        apagadas = ("", "<br>")
        colecao = self.colecao_com(*[{"Frase escrita": apagada, "Escrito antes": LIDA, "Correção": CORRIGIDA} for apagada in apagadas])
        self.assertEqual(self.correcoes_pagas_em_tres_envios(colecao, lambda escrita: "outra"), [])

    def test_a_frase_que_ganhou_outras_palavras_no_anki_e_corrigida_de_novo(self):
        colecao = self.colecao_com({"Frase escrita": "I gave up&nbsp;<b>coffe</b>", "Escrito antes": LIDA, "Correção": CORRIGIDA})
        self.assertEqual(self.correcoes_pagas_em_tres_envios(colecao, lambda escrita: "I gave up coffee."), ["I gave up\xa0coffe"])


class NaColecaoEmMemoria(AFraseEditadaNoAnki, unittest.TestCase):
    def colecao_vazia(self):
        return ColecaoEmMemoria(SO_O_DEFAULT)


class NoAnkiDeMentira(AFraseEditadaNoAnki, unittest.TestCase):
    def colecao_vazia(self):
        anki = AnkiComColecaoDeMentira(SO_O_DEFAULT)
        self.addCleanup(anki.encerrar)
        return no_anki.ColecaoDoAnki(anki)


@unittest.skipIf(Collection is None, "a biblioteca `anki` não está instalada")
class NoAnkiDeVerdade(AFraseEditadaNoAnki, unittest.TestCase):
    def colecao_vazia(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        colecao = Collection(os.path.join(pasta.name, "colecao.anki2"))
        self.addCleanup(colecao.close)
        thread = ThreadPrincipalDeMentira()
        self.addCleanup(thread.encerrar)
        return no_anki.ColecaoDoAnki(types.SimpleNamespace(col=colecao, taskman=thread, pm=types.SimpleNamespace(name="Usuário 1", profiles=lambda: ["Usuário 1"])))


if __name__ == "__main__":
    unittest.main()
