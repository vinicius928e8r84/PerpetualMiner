import http.client
import json
import os
import sys
import tempfile
import threading
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import configuracao, no_anki
from complemento.baralhos import ColecaoIndisponivel
from complemento.nota_a_gravar import NotaAGravar
from complemento.test_anki_de_mentira import AnkiComColecaoDeMentira
from complemento.test_colecao_em_memoria import frente_do_cartao
from ponte import segredo_do_canal
from ponte.atendente_da_ponte import FEITO, OLA, PROXIMO, SAIR
from ponte.embrulho import FalhaNoAnki, NaoSeEmbrulha, desembrulhar, embrulhar
from ponte.lado_do_anki import PonteNaoConfere, _Ligacao
from ponte.test_ponte_com_canal import PerfisDeMentira, arquivo_do_canal, esperar, ligar_o_anki, ponte_no_ar

INGLES = {"baralhos": [{"nome": "Inglês"}]}


def nota(guid="guid-1", frente="a"):
    return NotaAGravar("Inglês", "Básico", {"Frente": frente, "Verso": "b"}, ("pm",), guid, {"a.mp3": b"\x00\xff"}), frente_do_cartao(frente)


class CanalDaPonte(unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.pasta = pasta.name
        self.anki = AnkiComColecaoDeMentira(INGLES, ("Ana",), "Ana")
        self.addCleanup(self.anki.encerrar)

    def ponte(self):
        contexto = ponte_no_ar(self.pasta, PerfisDeMentira(("Ana",)), lambda *_: no_anki.ColecaoDoAnki(self.anki))
        ponte = contexto.__enter__()
        self.addCleanup(contexto.__exit__, None, None, None)
        return ponte

    def ligar(self, ponte):
        do_anki, lado = ligar_o_anki(self.anki, self.pasta)
        self.addCleanup(lado.parar)
        esperar(ponte.canal.ligado)
        return do_anki, lado

    def pedir(self, porta, caminho, cabecalhos):
        ligacao = http.client.HTTPConnection("127.0.0.1", porta, timeout=10)
        try:
            ligacao.request("POST", caminho, b"{}", {"Content-Type": "application/json", **cabecalhos})
            resposta = ligacao.getresponse()
            return resposta.status, json.loads(resposta.read() or b"{}")
        finally:
            ligacao.close()

    def test_sem_a_assinatura_do_canal_ninguem_recebe_nem_responde_um_pedido(self):
        ponte = self.ponte()
        for caminho in (PROXIMO, FEITO, SAIR):
            self.assertEqual(self.pedir(ponte.conexao.porta, caminho, {})[0], 401, caminho)

    def test_nenhuma_pagina_nem_a_propria_extensao_entra_pelo_canal(self):
        ponte = self.ponte()
        for origem in (configuracao.ORIGENS_ACEITAS[0], "https://exemplo.com", "null"):
            for caminho in (OLA, PROXIMO, FEITO):
                self.assertEqual(self.pedir(ponte.conexao.porta, caminho, {"Origin": origem})[0], 403, (origem, caminho))

    def test_o_segredo_do_canal_nao_abre_as_rotas_da_extensao(self):
        self.ponte()
        ligacao = _Ligacao(segredo_do_canal.ler(arquivo_do_canal(self.pasta)))
        with self.assertRaises(PonteNaoConfere):
            ligacao.pedir("/anki/stats/decks", {})

    def test_o_complemento_nao_conversa_com_quem_nao_sabe_o_segredo(self):
        self.ponte()
        acesso = segredo_do_canal.ler(arquivo_do_canal(self.pasta))
        with self.assertRaises(PonteNaoConfere):
            _Ligacao({**acesso, "segredo": b"outro"})

    @unittest.skipIf(os.name == "nt", "o Windows não tem o modo 0600")
    def test_so_o_dono_le_o_segredo_e_ele_continua_o_mesmo_quando_a_ponte_volta(self):
        self.ponte()
        arquivo = arquivo_do_canal(self.pasta)
        antes = segredo_do_canal.ler(arquivo)
        segredo_do_canal.preparar(os.path.dirname(arquivo), 1234)
        self.assertEqual(os.stat(arquivo).st_mode & 0o777, 0o600)
        self.assertEqual(segredo_do_canal.ler(arquivo), {**antes, "porta": 1234})

    def test_com_o_anki_fechado_gravar_diz_na_hora_que_ele_esta_fechado(self):
        with self.assertRaises(ColecaoIndisponivel) as erro:
            self.ponte().colecao.gravar_cartao(*nota())
        self.assertEqual(str(erro.exception), "anki_closed")

    def test_o_complemento_recusa_uma_acao_fora_da_lista(self):
        ponte = self.ponte()
        self.ligar(ponte)
        for acao in ("gravar_frase_escrita", "__init__", "_na_thread_principal"):
            with self.assertRaises(FalhaNoAnki):
                ponte.canal.pedir(acao, (), None)

    def test_quando_o_anki_sai_a_ponte_percebe_e_volta_a_ler_o_arquivo(self):
        ponte = self.ponte()
        _, lado = self.ligar(ponte)
        lado.parar()
        self.assertFalse(ponte.canal.ligado())
        self.assertEqual(ponte.colecao.nomes_dos_baralhos(), ["Inglês"])

    def test_quando_a_ponte_cai_e_volta_o_anki_se_liga_de_novo_e_o_cartao_nao_dobra(self):
        with ponte_no_ar(self.pasta, PerfisDeMentira(("Ana",)), lambda *_: None) as primeira:
            self.ligar(primeira)
            self.assertEqual(primeira.colecao.gravar_cartao(*nota()), "added")
        segunda = self.ponte()
        esperar(segunda.canal.ligado)
        self.assertEqual(segunda.colecao.gravar_cartao(*nota()), "added")
        self.assertEqual(len(segunda.colecao.cartoes_do_baralho("Inglês")), 1)

    def test_um_segundo_anki_nao_toma_o_lugar_do_primeiro(self):
        ponte = self.ponte()
        self.ligar(ponte)
        with self.assertRaises(PonteNaoConfere):
            _Ligacao(segredo_do_canal.ler(arquivo_do_canal(self.pasta))).pedir(PROXIMO, {"anki": "outro", "perfil": "Ana"})
        self.assertIn("Inglês", ponte.colecao.nomes_dos_baralhos())

    def test_a_troca_de_perfil_chega_na_hora(self):
        ponte = self.ponte()
        _, lado = self.ligar(ponte)
        self.assertEqual(ponte.colecao.perfil_aberto(), "Ana")
        self.anki.pm.name = "Beto"
        lado.perfil_mudou()
        self.assertEqual(ponte.colecao.perfil_aberto(), "Beto")

    def test_dois_pedidos_ao_mesmo_tempo_recebem_cada_um_a_sua_resposta(self):
        ponte = self.ponte()
        self.ligar(ponte)
        respostas = {}

        def gravar(numero):
            respostas[numero] = ponte.colecao.gravar_cartao(*nota("guid-%d" % numero, "frase %d" % (numero // 2)))

        threads = [threading.Thread(target=gravar, args=(numero,)) for numero in range(8)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join(20)
        self.assertEqual(sorted(respostas.values()), ["added"] * 4 + ["duplicate"] * 4)


class Embrulho(unittest.TestCase):
    def test_o_que_vai_e_volta_pelo_canal_continua_igual(self):
        for valor in (None, 1, "ç", [("a", 1)], {"x": {1, 2}}, {3: b"\x00\xff"}, ["lista", ["mapa"]], nota()[0]):
            with self.subTest(valor=valor):
                self.assertEqual(desembrulhar(json.loads(json.dumps(embrulhar(valor)))), valor)

    def test_o_que_o_canal_nao_conhece_e_recusado(self):
        with self.assertRaises(NaoSeEmbrulha):
            embrulhar(object())


if __name__ == "__main__":
    unittest.main()
