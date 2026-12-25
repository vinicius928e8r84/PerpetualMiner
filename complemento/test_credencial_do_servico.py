import json
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento.chaves import Cofre
from complemento.credencial_do_servico import CredencialDoServico

SEGREDO = "credencial-inventada-000"


class ACredencialDoServico(unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.pasta = pasta.name
        self.credencial = CredencialDoServico(self.pasta)
        self.arquivo = os.path.join(self.pasta, "servico.json")

    def test_a_guardada_e_lida_igual_por_quem_abre_a_pasta_depois(self):
        for opaca in (SEGREDO, " a.b-c_d/e+f== ", "{\"x\": 1}"):
            self.credencial.guardar(opaca)
            self.assertEqual(CredencialDoServico(self.pasta).ler(), opaca)

    @unittest.skipIf(os.name == "nt", "o Windows não tem as permissões do POSIX")
    def test_so_o_dono_do_computador_le_o_arquivo(self):
        self.credencial.guardar(SEGREDO)
        self.assertEqual(os.stat(self.arquivo).st_mode & 0o777, 0o600)

    def test_guardar_outra_troca_a_de_antes_e_nao_deixa_sobra(self):
        self.credencial.guardar(SEGREDO)
        self.credencial.guardar("credencial-inventada-111")
        self.assertEqual((self.credencial.ler(), os.listdir(self.pasta)), ("credencial-inventada-111", ["servico.json"]))

    def test_apagar_tira_do_disco_ate_a_gravacao_que_parou_no_meio_e_pode_repetir(self):
        self.credencial.guardar(SEGREDO)
        with open(self.arquivo + ".novo", "w", encoding="utf-8") as sobra:
            sobra.write(SEGREDO)
        self.credencial.apagar()
        self.credencial.apagar()
        self.assertEqual((self.credencial.ler(), os.listdir(self.pasta)), (None, []))

    def test_a_que_nao_da_para_apagar_nao_passa_por_apagada(self):
        self.credencial.guardar(SEGREDO)
        with mock.patch("complemento.credencial_do_servico.os.remove", side_effect=PermissionError()):
            with self.assertRaises(PermissionError):
                self.credencial.apagar()

    def test_sem_arquivo_ou_com_um_que_nao_da_para_ler_nao_ha_credencial(self):
        self.assertIsNone(self.credencial.ler())
        for conteudo in ("", "{", "[]", "{}", "null", json.dumps({"credencial": 7}), json.dumps({"credencial": ""})):
            with self.subTest(conteudo):
                with open(self.arquivo, "w", encoding="utf-8") as arquivo:
                    arquivo.write(conteudo)
                self.assertIsNone(self.credencial.ler())

    def test_o_que_nao_e_um_texto_e_recusado_sem_aparecer_no_erro_nem_trocar_a_guardada(self):
        self.credencial.guardar(SEGREDO)
        for valor in (None, "", 7, {"segredo": "outra-inventada"}):
            with self.assertRaises(ValueError) as recusado:
                self.credencial.guardar(valor)
            self.assertEqual(str(recusado.exception), "credencial_invalida")
        self.assertEqual(self.credencial.ler(), SEGREDO)

    def test_a_chave_da_openai_nao_muda_quando_a_do_servico_e_guardada_e_apagada(self):
        cofre = Cofre(self.pasta)
        cofre.guardar("openai", "chave-inventada")
        self.credencial.guardar(SEGREDO)
        self.assertEqual(cofre.ler("openai"), "chave-inventada")
        self.credencial.apagar()
        self.assertEqual(cofre.ler("openai"), "chave-inventada")

    def test_o_objeto_nao_mostra_a_credencial(self):
        self.credencial.guardar(SEGREDO)
        self.assertNotIn(SEGREDO, repr(self.credencial) + repr(vars(self.credencial)))


if __name__ == "__main__":
    unittest.main()
