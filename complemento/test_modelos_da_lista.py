import json
import os
import sys
import tempfile
import unittest
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import termos_da_linha
from complemento.modelo_dos_cartoes import lista_nossa
from complemento.test_envio import EnvioNoTeste
from complemento.test_modelo_dos_cartoes import cenario, enviar, estado, modelo_do_motor, modelos_pedidos, motor_config
from complemento.test_modelos_de_mentira import LISTA_NOSSA
from engine import image_guard


class AListaQueViajaComAExtensao(unittest.TestCase):
    def test_cada_modelo_diz_o_que_faz_e_o_dia_em_que_sai_e_nenhum_se_repete(self):
        with open(LISTA_NOSSA, encoding="utf-8") as arquivo:
            lista = json.load(arquivo)["modelos"]
        nomes = [modelo["modelo"] for modelo in lista]
        self.assertEqual(len(nomes), len(set(nomes)))
        for modelo in lista:
            self.assertEqual(sorted(modelo), ["foto", "modelo", "saida", "texto"], modelo)
            self.assertIsInstance(modelo["foto"], bool)
            self.assertIsInstance(modelo["texto"], bool)
            self.assertTrue(modelo["saida"] is None or date.fromisoformat(modelo["saida"]), modelo)
        self.assertIn(modelo_do_motor(), [m["modelo"] for m in lista if m["texto"] and m["foto"]])

    def test_o_que_o_motor_chama_sozinho_nao_tem_dia_para_sair_do_ar(self):
        saidas = {modelo["modelo"]: modelo["saida"] for modelo in lista_nossa()}
        chamados = {modelo_do_motor(), motor_config()["openai"]["image_judge_model"], image_guard._MODEL, termos_da_linha.MODELO_DA_CHAVE}
        self.assertEqual({modelo: saidas.get(modelo, "fora da lista") for modelo in chamados}, dict.fromkeys(chamados))

    def test_quem_guardou_um_modelo_antigo_o_mantem_ate_a_vespera_e_no_dia_passa_para_o_motor_sem_perder_o_envio(self):
        saidas = {modelo["modelo"]: modelo["saida"] for modelo in lista_nossa() if modelo["saida"]}
        conta = ["gpt-4o", "gpt-6-luna"]
        vistos = {}
        for hoje in ("2027-01-13", "2027-01-14"):
            guardou = cenario("Automático", escolha="gpt-4o", saidas=saidas, hoje=hoje, conta=conta)
            with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, modelo=guardou) as conexao:
                fim = enviar(conexao)
                visto = estado(conexao)[1]
                vistos[hoje] = (fim["status"], modelos_pedidos(conexao), visto["escolha"], visto["aviso"], visto["trocou"])
        self.assertEqual(vistos, {
            "2027-01-13": ("completed", ["gpt-4o"], "gpt-4o", {"modelo": "gpt-4o", "saida": "2027-01-14"}, None),
            "2027-01-14": ("completed", ["gpt-6-luna"], "automatico", None, {"de": "gpt-4o"}),
        })



if __name__ == "__main__":
    unittest.main()
