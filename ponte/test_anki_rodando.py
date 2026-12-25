import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ponte import anki_rodando, quem_usa_a_colecao


class AnkiRodando(unittest.TestCase):
    def test_reconhece_o_programa_instalado_o_do_lancador_e_so_eles(self):
        casos = {
            r"%LOCALAPPDATA%\Programs\Anki\anki.exe": True,
            r"%LOCALAPPDATA%\AnkiProgramFiles\.venv\Scripts\pythonw.exe": True,
            "Anki.exe": True,
            r"D:\Anki\bloco.exe": False,
            r"C:\Python314\python.exe": False,
        }
        for programa, esperado in casos.items():
            with self.subTest(programa):
                self.assertEqual(anki_rodando.e_o_anki(programa), esperado)

    def test_com_um_anki_rodando_a_colecao_esta_em_uso_mesmo_que_ele_ainda_nao_a_tenha_aberto(self):
        with mock.patch.object(anki_rodando, "pids", return_value=[4321]):
            self.assertEqual(quem_usa_a_colecao._no_windows("collection.anki2"), [4321])

    def test_sem_conseguir_ver_os_programas_a_resposta_e_nao_deu_para_saber(self):
        with mock.patch.object(anki_rodando, "pids", side_effect=OSError("negado")), self.assertRaises(quem_usa_a_colecao.NaoDeuParaSaber):
            quem_usa_a_colecao._no_windows("collection.anki2")

    @unittest.skipUnless(os.name == "nt", "só o Windows tem esta lista de programas")
    def test_a_lista_do_windows_traz_o_programa_deste_processo(self):
        self.assertIn((os.getpid(), os.path.basename(sys.executable).lower()), [(pid, os.path.basename(programa).lower()) for pid, programa in anki_rodando._programas()])


if __name__ == "__main__":
    unittest.main()
