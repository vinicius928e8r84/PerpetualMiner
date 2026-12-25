import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ponte.colecao_fechada import ColecaoEmUso, ColecaoFechada
from ponte.copia_da_colecao import CopiaDaColecao
from ponte.respostas_da_leitura import respostas

ESPERA_DA_LEITURA_S = 20
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROGRAMA_DO_ANKI = os.path.join(os.path.dirname(sys.executable), "anki.exe") if os.name == "nt" else sys.executable


@unittest.skipUnless(os.environ.get("PM_EXIGE_ANKI") or importlib.util.find_spec("anki"), "precisa da biblioteca anki (o workflow da Ponte a instala)")
class ComOAnkiDeVerdade(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if PROGRAMA_DO_ANKI != sys.executable:
            shutil.copyfile(sys.executable, PROGRAMA_DO_ANKI)
            cls.addClassCleanup(os.remove, PROGRAMA_DO_ANKI)

    def setUp(self):
        self.pasta = tempfile.mkdtemp(prefix="pm-ponte-")
        self.addCleanup(shutil.rmtree, self.pasta, ignore_errors=True)
        self.caminho = os.path.join(self.pasta, "collection.anki2")
        self.do_anki = json.loads(self._rodar("criar"))
        self.fechada = ColecaoFechada(self.caminho, CopiaDaColecao(self.pasta))

    def _comando(self, acao):
        return [PROGRAMA_DO_ANKI, "-m", "ponte.anki_de_verdade", acao, self.caminho]

    def _rodar(self, acao):
        return subprocess.run(self._comando(acao), cwd=RAIZ, check=True, stdout=subprocess.PIPE, timeout=120).stdout

    def _segurar(self):
        anki = subprocess.Popen(self._comando("segurar"), cwd=RAIZ, stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        self.addCleanup(anki.stdout.close)
        self.addCleanup(anki.stdin.close)
        self.addCleanup(anki.wait)
        self.addCleanup(anki.kill)
        self.assertEqual(anki.stdout.readline().strip(), b"aberta")
        return anki

    def test_com_o_anki_fechado_a_resposta_e_a_mesma_que_ele_daria_aberto(self):
        self.assertEqual(self.do_anki["numeros"]["decks"][0]["cards"], 4)
        self.assertEqual(respostas(self.fechada), self.do_anki)

    def test_a_colecao_rebaixada_pelo_anki_da_a_mesma_resposta(self):
        self._rodar("rebaixar")
        self.assertEqual(respostas(self.fechada), self.do_anki)

    def test_com_o_anki_aberto_a_ponte_sabe_quem_e_e_nao_le(self):
        anki = self._segurar()
        with self.assertRaises(ColecaoEmUso) as erro:
            self.fechada.nomes_dos_baralhos()
        self.assertIn(anki.pid, erro.exception.pids)
        anki.communicate(b"")
        self.assertIn("Só no wal", self.fechada.nomes_dos_baralhos())

    def test_o_que_um_anki_morto_deixou_por_juntar_aparece_na_leitura(self):
        anki = self._segurar()
        anki.kill()
        anki.wait()
        self.assertGreater(os.path.getsize(self.caminho + "-wal"), 0)
        self.assertIn("Só no wal", self.fechada.nomes_dos_baralhos())

    def test_ler_sem_parar_nunca_impede_o_anki_de_abrir(self):
        self._lendo_sem_parar("rebaixar")

    def test_ler_sem_parar_nunca_impede_o_anki_de_restaurar_uma_copia(self):
        self._rodar("exportar")
        self._lendo_sem_parar("restaurar")
        self.assertEqual(respostas(self.fechada), self.do_anki)

    def _lendo_sem_parar(self, acao):
        parar, leu, fora_do_esperado = threading.Event(), threading.Event(), []

        def ler_sem_parar():
            while not parar.is_set():
                try:
                    self.fechada.nomes_dos_baralhos()
                    leu.set()
                except ColecaoEmUso:
                    pass
                except Exception as erro:
                    fora_do_esperado.append(repr(erro))

        leitor = threading.Thread(target=ler_sem_parar)
        leitor.start()
        try:
            for _ in range(5):
                self._rodar(acao)
                leu.clear()
                voltou_a_ler = leu.wait(ESPERA_DA_LEITURA_S)
                self.assertTrue(voltou_a_ler, fora_do_esperado)
        finally:
            parar.set()
            leitor.join()
        self.assertEqual([erro for erro in fora_do_esperado if "collection_changing" not in erro], [])


if __name__ == "__main__":
    unittest.main()
