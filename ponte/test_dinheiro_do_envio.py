import os
import sys
import tempfile
import time
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento.baralhos import ColecaoIndisponivel, PerfilSumiu
from complemento.envio import Fila
from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import ID, INGLES, chats, pedido
from complemento.test_envio_retomada import TRES_FRASES, AnkiQueFechaDepoisDeNotasGravadas, palavras_pedidas
from ponte import envio_da_ponte
from ponte.colecao_da_ponte import ColecaoDaPonte
from ponte.envio_da_ponte import TrabalhoDaPonte
from ponte.test_envio_na_ponte import FRASES, NaPonte, cartoes, esperar_os_prontos, gastos, pagos

SEM_GASTO = (0, 0, 0, 0)


def situacoes(estado):
    return sorted(cartao["status"] for cartao in estado["cards"].values())


def anki_fechado():
    colecao = ColecaoEmMemoria(INGLES)
    colecao.fechar()
    return colecao


class OPagoEntraMesmoQuandoOSeguinteTrava(unittest.TestCase):
    def rodar_com(self, nome, falso):
        colecao = ColecaoEmMemoria(INGLES)
        with tempfile.TemporaryDirectory() as pasta, mock.patch.object(*nome, falso), NaPonte(pasta, colecao=colecao) as conexao:
            conexao.criar(pedido(ID, *TRES_FRASES))
            return conexao.esperar(ID), len(colecao.gravadas)

    def test_um_erro_inesperado_no_terceiro_cartao_deixa_os_dois_primeiros_no_anki(self):
        montar, feitos = TrabalhoDaPonte._deixar_pronto, []

        def quebra_no_terceiro(trabalho, envio, cartao_id):
            feitos.append(cartao_id)
            if len(feitos) == 3:
                raise RuntimeError("inesperado")
            return montar(trabalho, envio, cartao_id)

        estado, notas = self.rodar_com((TrabalhoDaPonte, "_deixar_pronto"), quebra_no_terceiro)
        self.assertEqual((estado["status"], notas), ("partial", 2))

    def test_o_disco_cheio_no_ultimo_cartao_deixa_os_outros_no_anki(self):
        gravar, vistos = envio_da_ponte.gravar_bytes, []

        def disco_cheio(caminho, dados):
            cartao = os.path.basename(caminho).split(".")[0]
            vistos.append(cartao)
            if len(set(vistos)) == 3:
                raise OSError(28, "No space left on device")
            return gravar(caminho, dados)

        estado, notas = self.rodar_com((envio_da_ponte, "gravar_bytes"), disco_cheio)
        self.assertEqual((estado["status"], notas), ("partial", 2))


class OQueJaEstaNoAnkiNaoSePagaDeNovo(unittest.TestCase):
    def test_o_envio_refeito_numa_pasta_nova_nao_pede_nada_a_ninguem(self):
        colecao = ColecaoEmMemoria(INGLES)
        for esperado in (False, True):
            with tempfile.TemporaryDirectory() as pasta, NaPonte(pasta, colecao=colecao) as conexao:
                conexao.criar(pedido(ID, *TRES_FRASES))
                estado = conexao.esperar(ID)
                self.assertEqual(gastos(conexao) == SEM_GASTO, esperado)
            self.assertEqual((estado["status"], len(colecao.gravadas)), ("completed", 3))

    def test_a_nota_que_apareceu_enquanto_o_anki_estava_fechado_nao_e_mandada_de_novo(self):
        colecao = anki_fechado()
        with tempfile.TemporaryDirectory() as pasta, NaPonte(pasta, colecao=colecao) as conexao:
            esperar_os_prontos(conexao, FRASES[0])
            colecao._guids.add(envio_da_ponte.guid_do_cartao(ID, next(iter(conexao.estado(ID)["cards"]))))
            colecao.gravar_cartao = mock.Mock()
            colecao.abrir()
            estado = conexao.esperar(ID)
        self.assertEqual((estado["status"], situacoes(estado)), ("completed", ["added"]))
        colecao.gravar_cartao.assert_not_called()


class SemPerfilCertoNadaSeGasta(unittest.TestCase):
    def test_com_dois_perfis_e_nenhum_marcado_o_envio_espera_a_escolha(self):
        colecao = ColecaoEmMemoria(INGLES, perfis=("Ana", "Beto"), aberta=False)
        self.assertEqual(self.gasto_na_espera(colecao), SEM_GASTO)

    def test_com_o_perfil_marcado_sumido_o_envio_avisa_antes_de_gastar(self):
        colecao = ColecaoEmMemoria(INGLES, perfis=("Ana",), aberta=False)
        colecao.conferir_o_perfil = mock.Mock(side_effect=PerfilSumiu("Beto"))
        self.assertEqual(self.gasto_na_espera(colecao, "profile_missing"), SEM_GASTO)

    def gasto_na_espera(self, colecao, motivo=None):
        with tempfile.TemporaryDirectory() as pasta, NaPonte(pasta, colecao=colecao) as conexao:
            conexao.criar(pedido(ID, *FRASES))
            conexao.esperar(ID, lambda estado: estado["stage"] == "wait_anki")
            time.sleep(0.2)
            self.assertEqual((conexao.estado(ID).get("waiting") or {}).get("reason"), motivo)
            return gastos(conexao)


class OPerfilDaPonte(unittest.TestCase):
    def conferir(self, perfis, marcado, aberto):
        canal = mock.Mock(**{"perfil.return_value": aberto})
        colecao = ColecaoDaPonte(mock.Mock(**{"nomes.return_value": list(perfis)}), None, canal)
        colecao.fixar_o_perfil(mock.Mock(**{"marcado.return_value": marcado}))
        colecao.conferir_o_perfil()

    def test_serve_o_perfil_unico_o_marcado_ou_o_que_esta_aberto(self):
        for caso in ((("Ana",), None, None), (("Ana", "Beto"), "Beto", None), (("Ana", "Beto"), None, "Ana")):
            with self.subTest(caso):
                self.conferir(*caso)

    def test_nao_serve_a_falta_de_escolha_nem_o_marcado_que_sumiu(self):
        for caso, codigo in (((("Ana", "Beto"), None, None), "anki_profile_not_chosen"), ((("Ana",), "Beto", "Ana"), "anki_profile_missing")):
            with self.subTest(codigo), self.assertRaises(ColecaoIndisponivel) as erro:
                self.conferir(*caso)
            self.assertEqual(str(erro.exception), codigo)


class ARetomadaDaPonte(unittest.TestCase):
    def test_o_anki_que_fecha_no_meio_nao_para_o_preparo_e_ao_abrir_nada_se_paga_de_novo(self):
        colecao = AnkiQueFechaDepoisDeNotasGravadas(INGLES, notas=1)
        with tempfile.TemporaryDirectory() as pasta:
            with NaPonte(pasta, colecao=colecao) as conexao:
                conexao.criar(pedido(ID, *TRES_FRASES))
                parado = conexao.esperar(ID, lambda estado: estado["stage"] == "wait_anki")
                self.assertEqual(palavras_pedidas(conexao.openai), ["give up", "keep running", "better late"])
            colecao.notas_ate_fechar = 99
            colecao.abrir()
            with NaPonte(pasta, colecao=colecao) as conexao:
                final = conexao.esperar(ID)
                self.assertEqual(gastos(conexao), SEM_GASTO)
        self.assertEqual((parado["status"], situacoes(parado)), ("running", ["added", "text", "text"]))
        self.assertEqual((final["status"], len(colecao.gravadas)), ("completed", 3))

    def test_tentar_de_novo_refaz_so_o_cartao_que_falhou(self):
        colecao = ColecaoEmMemoria(INGLES)
        with tempfile.TemporaryDirectory() as pasta, NaPonte(pasta, colecao=colecao) as conexao:
            conexao.openai.recusar_o_chat_de("keep running", 429, "rate_limit_exceeded")
            conexao.criar(pedido(ID, *TRES_FRASES))
            parcial = conexao.esperar(ID)
            antes = len(chats(conexao.openai))
            conexao.openai.recusar_o_chat_de("keep running", None, None)
            conexao.pedir("POST", "/jobs/retry", corpo={"jobId": ID})
            final = conexao.esperar(ID, lambda estado: estado["status"] == "completed")
            refeitos = palavras_pedidas(conexao.openai)[antes:]
        self.assertEqual((parcial["status"], refeitos), ("partial", ["keep running"]))
        self.assertEqual((final["status"], len(colecao.gravadas)), ("completed", 3))

    def test_o_cartao_pronto_nao_se_monta_de_novo_enquanto_o_anki_nao_abre(self):
        colecao = anki_fechado()
        with tempfile.TemporaryDirectory() as pasta:
            with NaPonte(pasta, colecao=colecao) as conexao:
                esperar_os_prontos(conexao)
            with mock.patch.object(TrabalhoDaPonte, "_montar_a_nota") as montar, NaPonte(pasta, colecao=colecao) as conexao:
                conexao.pedir("POST", "/jobs/list", corpo={})
                time.sleep(0.3)
                self.assertEqual(conexao.estado(ID)["stage"], "wait_anki")
        montar.assert_not_called()

    def test_o_cartao_pronto_que_perdeu_o_texto_e_refeito_e_ate_la_deixa_de_estar_pronto(self):
        colecao, vistos = anki_fechado(), []
        with tempfile.TemporaryDirectory() as pasta:
            with NaPonte(pasta, colecao=colecao) as conexao:
                esperar_os_prontos(conexao, FRASES[0])
            textos = os.path.join(pasta, "estado", ID)
            for nome in [nome for nome in os.listdir(textos) if nome.endswith(".txt")]:
                os.remove(os.path.join(textos, nome))
            with NaPonte(pasta, colecao=colecao) as conexao:
                conexao.openai.antes_de_responder = lambda *_: vistos.append(cartoes(conexao)[0].get("ready"))
                conexao.pedir("POST", "/jobs/list", corpo={})
                colecao.abrir()
                estado = conexao.esperar(ID)
            self.assertEqual(pagos(pasta), [])
        self.assertEqual((estado["status"], len(colecao.gravadas), vistos[:1]), ("completed", 1, [False]))

    def test_ao_guardar_a_etapa_na_tela_nao_volta_para_o_audio_nem_para_a_imagem(self):
        colecao, etapas = anki_fechado(), []
        mudar = Fila.mudar

        def olhar(fila, job_id, mudanca):
            estado = mudar(fila, job_id, mudanca)
            etapas.append(estado["stage"])
            return estado

        with tempfile.TemporaryDirectory() as pasta, NaPonte(pasta, colecao=colecao) as conexao:
            esperar_os_prontos(conexao)
            with mock.patch.object(Fila, "mudar", olhar):
                colecao.abrir()
                conexao.esperar(ID)
        self.assertLessEqual(set(etapas), {"wait_anki", "send_to_anki", "done", "completed"})


if __name__ == "__main__":
    unittest.main()
