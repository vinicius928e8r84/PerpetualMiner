import importlib.util
import os
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento.baralhos import ColecaoIndisponivel
from complemento.motor import send_to_anki
from complemento.nota_a_gravar import FrenteDoCartao, NotaAGravar
from ponte.colecao_fechada import ColecaoFechada
from ponte.copia_da_colecao import CopiaDaColecao
from ponte.test_ponte_com_canal import PerfisDeMentira, arquivo_do_canal, esperar, ponte_no_ar

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BARALHO = "PerpetualMiner::Inglês"
SOM = b"ID3\x00\xff"


def cartao(guid, frase):
    def normal(texto):
        return send_to_anki.normalize_front(texto, "en")

    campos = {"Frase": frase, "Áudio da frase": "[sound:frase.mp3]"}
    return NotaAGravar(BARALHO, "PerpetualMiner Inglês", campos, ("perpetual_miner",), guid, {"frase.mp3": SOM}), FrenteDoCartao(("Frase",), normal(frase), normal, "en")


precisa_do_anki = unittest.skipUnless(
    os.environ.get("PM_EXIGE_ANKI") or importlib.util.find_spec("anki"), "precisa da biblioteca anki (o workflow da Ponte a instala)")


class ComOAnkiDeVerdade(unittest.TestCase):
    def no_ar(self, perfis, leitor):
        return ponte_no_ar(self.pasta, perfis, leitor)

    def setUp(self):
        pasta = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(pasta.cleanup)
        self.pasta = pasta.name
        self.caminho = os.path.join(self.pasta, "collection.anki2")
        subprocess.run(self._comando("criar"), cwd=RAIZ, check=True, stdout=subprocess.DEVNULL, timeout=120)
        contexto = self.no_ar(PerfisDeMentira(("Teste",)), lambda *_: ColecaoFechada(self.caminho, CopiaDaColecao(self.pasta)))
        self.ponte = contexto.__enter__()
        self.addCleanup(contexto.__exit__, None, None, None)

    def _comando(self, acao):
        return [sys.executable, "-m", "ponte.anki_de_verdade", acao, self.caminho, arquivo_do_canal(self.pasta)]

    def ligar(self, acao="ligar"):
        anki = subprocess.Popen(self._comando(acao), cwd=RAIZ, stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        self.addCleanup(anki.stdout.close)
        self.addCleanup(anki.stdin.close)
        self.addCleanup(anki.wait)
        self.addCleanup(anki.kill)
        self.assertEqual(anki.stdout.readline().strip(), b"ligado")
        esperar(self.ponte.canal.ligado, 30)
        return anki

    def fechar(self, anki):
        anki.communicate(b"", timeout=30)
        self.assertEqual(anki.returncode, 0)
        esperar(lambda: not self.ponte.canal.ligado())


@precisa_do_anki
class GravarComOAnkiDeVerdade(ComOAnkiDeVerdade):
    def cartoes(self, frase):
        return [c for c in self.ponte.colecao.cartoes_do_baralho(BARALHO) if ("Frase", frase) in c["campos"]]

    def som_guardado(self):
        with open(os.path.join(self.pasta, "collection.media", "frase.mp3"), "rb") as arquivo:
            return arquivo.read()

    def test_a_ponte_grava_pelo_anki_e_le_o_mesmo_cartao_depois_que_ele_fecha(self):
        anki = self.ligar()
        self.assertEqual(self.ponte.colecao.gravar_cartao(*cartao("pmcanal1", "He ran out of time")), "added")
        self.assertEqual(self.ponte.colecao.gravar_cartao(*cartao("pmcanal2", "He ran out of time")), "duplicate")
        aberto = self.cartoes("He ran out of time")
        self.fechar(anki)
        self.assertEqual(self.cartoes("He ran out of time"), aberto)
        self.assertEqual(len(aberto), 1)
        self.assertEqual(self.som_guardado(), SOM)

    def gravar_com_uma_queda(self, queda):
        self.ligar(queda)
        with self.assertRaises(ColecaoIndisponivel):
            self.ponte.colecao.gravar_cartao(*cartao("pmcanal1", "He ran out of time"))
        esperar(lambda: not self.ponte.canal.ligado())
        depois_da_queda = len(self.cartoes("He ran out of time"))
        anki = self.ligar()
        self.assertEqual(self.ponte.colecao.gravar_cartao(*cartao("pmcanal1", "He ran out of time")), "added")
        self.fechar(anki)
        self.assertEqual(len(self.cartoes("He ran out of time")), 1)
        return depois_da_queda

    def test_se_o_anki_morre_antes_de_gravar_a_nova_tentativa_grava_uma_vez(self):
        self.assertEqual(self.gravar_com_uma_queda("morrer-antes-de-gravar"), 0)

    def test_se_o_anki_morre_depois_de_gravar_e_antes_de_responder_a_nova_tentativa_nao_dobra(self):
        self.assertEqual(self.gravar_com_uma_queda("morrer-depois-de-gravar"), 1)


if __name__ == "__main__":
    unittest.main()
