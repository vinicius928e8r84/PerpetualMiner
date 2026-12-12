import http.client
import json
import os
import socket
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import configuracao, inicio, janela, no_anki, outras_copias, registro
from complemento.test_anki_de_mentira import AnkiDeMentira
from complemento.test_janela import QtDeMentira, a_janela
from complemento.test_envio import EnvioNoTeste
from complemento.test_pareamento_de_mentira import travar_o_item_de_login_do_computador

MANIFESTO = {"package": "1108882947", "name": "PerpetualMiner", "mod": 0, "min_point_version": 50}
ORIGEM = configuracao.ORIGENS_ACEITAS[0]


def setUpModule():
    travar_o_item_de_login_do_computador()


def com_duas_pastas(raiz):
    pastas = {}
    for nome in ("1108882947", "perpetualminer"):
        pastas[nome] = os.path.join(raiz, "addons21", nome)
        os.makedirs(pastas[nome])
        with open(os.path.join(pastas[nome], "manifest.json"), "w", encoding="utf-8") as arquivo:
            json.dump(MANIFESTO, arquivo)
    return pastas


def saude(porta):
    pedido = http.client.HTTPConnection("127.0.0.1", porta, timeout=5)
    try:
        pedido.request("GET", "/health", headers={"Origin": ORIGEM})
        resposta = pedido.getresponse()
        return json.loads(resposta.read())
    finally:
        pedido.close()


def carregar(pasta_da_copia, qt, porta=0):
    return no_anki.ao_carregar(
        AnkiDeMentira(), pasta_da_copia, inicio.Arredores(porta=porta, abridor=None), no_anki.GanchosDoAnki(ao_sincronizar=lambda c: None, qt=qt))


class AJanelaAvisaDeOutraCopia(unittest.TestCase):
    def test_sem_outra_copia_nao_ha_aviso_nenhum(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, trabalhando=False) as conexao:
            a = a_janela(conexao)
            self.assertEqual((a.estado().aviso, a.passo()[1]), (None, []))

    def test_com_outra_copia_a_janela_diz_as_duas_pastas_e_que_nada_foi_apagado(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, trabalhando=False) as conexao:
            a = janela.Janela(conexao.conexao, lambda: "Usuário 1", configuracao.VERSAO, conexao.logger).com_copias(outras_copias.Copias("1108882947", ("perpetualminer",)))
            aviso = a.estado().aviso
        self.assertIn("1108882947", aviso)
        self.assertIn("perpetualminer", aviso)
        self.assertIn("Ferramentas › Extensões", aviso)
        self.assertIn("não apagou nada", aviso)

    def test_o_tooltip_do_aviso_sai_uma_vez_so_no_primeiro_passo(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, trabalhando=False) as conexao:
            a = janela.Janela(conexao.conexao, lambda: "Usuário 1", configuracao.VERSAO, conexao.logger).com_copias(outras_copias.Copias("1108882947", ("perpetualminer",)))
            primeiro, segundo = a.passo()[1], a.passo()[1]
        self.assertEqual((len(primeiro), primeiro[0] == a.estado().aviso, segundo), (1, True, []))

    def test_o_aviso_chega_ao_tique_que_mostra_os_tooltips_do_anki(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, trabalhando=False) as conexao:
            a = janela.Janela(conexao.conexao, lambda: "Usuário 1", configuracao.VERSAO, conexao.logger).com_copias(outras_copias.Copias("1108882947", ("perpetualminer",)))
            qt = QtDeMentira()
            janela.ligar(object(), a, qt, "1108882947")
            qt.tique()
        self.assertEqual(qt.avisos, [a.estado().aviso])

    def test_a_conexao_que_nao_subiu_tambem_avisa_porque_a_outra_copia_pode_ter_ficado_com_a_porta(self):
        copias = outras_copias.Copias("1108882947", ("perpetualminer",))
        self.assertIn("perpetualminer", janela.Janela(None, lambda: None, configuracao.VERSAO, registro.silencioso()).com_copias(copias).estado().aviso)


class OComplementoAoCarregarNoAnki(unittest.TestCase):
    def test_com_as_duas_pastas_a_saude_conta_a_outra_o_registro_avisa_a_janela_mostra_e_nada_e_apagado(self):
        qt = QtDeMentira()
        with tempfile.TemporaryDirectory() as raiz:
            pastas = com_duas_pastas(raiz)
            conexao = carregar(pastas["1108882947"], qt)
            try:
                corpo = saude(conexao.porta)
                qt.itens[0].clicar()
                qt.tique()
                with open(os.path.join(pastas["1108882947"], "user_files", "logs", "complemento.log"), encoding="utf-8") as lido:
                    registro_do_complemento = lido.read()
            finally:
                conexao.parar()
            sobrou = sorted(os.listdir(pastas["perpetualminer"]))
        self.assertEqual(corpo["outrasCopias"], 1)
        self.assertIn("perpetualminer", qt.janelas[0].aviso)
        self.assertEqual(qt.avisos, [qt.janelas[0].aviso])
        self.assertIn("outra pasta do PerpetualMiner", registro_do_complemento)
        self.assertEqual(sobrou, ["manifest.json"])

    def test_com_uma_pasta_so_a_saude_nao_fala_de_outra_copia_e_nao_ha_aviso(self):
        qt = QtDeMentira()
        with tempfile.TemporaryDirectory() as raiz:
            pastas = com_duas_pastas(raiz)
            os.remove(os.path.join(pastas["perpetualminer"], "manifest.json"))
            conexao = carregar(pastas["1108882947"], qt)
            try:
                corpo = saude(conexao.porta)
                qt.itens[0].clicar()
                qt.tique()
            finally:
                conexao.parar()
        self.assertEqual((corpo, qt.janelas[0].aviso, qt.avisos), ({"ok": True, "versao": configuracao.VERSAO, "perfil": None}, None, []))

    def test_um_manifesto_vizinho_ilegivel_nao_tira_a_conexao_nem_o_menu(self):
        qt = QtDeMentira()
        with tempfile.TemporaryDirectory() as raiz:
            pastas = com_duas_pastas(raiz)
            with open(os.path.join(pastas["perpetualminer"], "manifest.json"), "w", encoding="utf-8") as arquivo:
                arquivo.write("[" * 1000 + "]" * 1000)
            conexao = carregar(pastas["1108882947"], qt)
            try:
                corpo = saude(conexao.porta)
            finally:
                conexao.parar()
        self.assertEqual((corpo["ok"], len(qt.itens)), (True, 1))

    def test_com_a_porta_ocupada_pela_outra_copia_a_janela_desligada_ainda_avisa(self):
        qt = QtDeMentira()
        with tempfile.TemporaryDirectory() as raiz:
            pastas = com_duas_pastas(raiz)
            dono = socket.socket()
            dono.bind(("127.0.0.1", 0))
            dono.listen(1)
            try:
                conexao = carregar(pastas["1108882947"], qt, porta=dono.getsockname()[1])
            finally:
                dono.close()
            qt.itens[0].clicar()
        self.assertIsNone(conexao)
        self.assertIn("perpetualminer", qt.janelas[0].aviso)


if __name__ == "__main__":
    unittest.main()
