import os
import sys
import tempfile
import time
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import envio, gravacao_de_json, test_envio, test_envio_audio, test_envio_imagem, test_envio_retomada, test_limite_do_plano, test_teto_do_mes
from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import ID, INGLES, OUTRO_ID, EnvioNoTeste, apagar_as_frases, pedido
from complemento.test_envio_fronteiras import Morte, esperar_ate, ler_estado, palavra_da_nota
from ponte import envio_da_ponte
from ponte.envio_da_ponte import TrabalhoDaPonte

FRASES = ("give up : She gave up smoking", "late : Better late than never")
FOTOS = {"give up": ["foto-a"], "late": ["foto-b"]}


class NaPonte(EnvioNoTeste):
    trabalho = TrabalhoDaPonte


A_PONTE_ADIANTA_COM_O_ANKI_FECHADO = {
    "test_ao_abrir_o_anki_o_envio_continua_sozinho_sem_pagar_de_novo_um_cartao_pronto",
    "test_tentar_de_novo_depois_da_retomada_refaz_so_o_cartao_que_falhou",
}


def _casos_do(modulo):
    classes = [valor for valor in vars(modulo).values() if isinstance(valor, type) and valor.__module__ == modulo.__name__]
    return [classe for classe in classes if issubclass(classe, unittest.TestCase)]


def load_tests(carregador, testes, _padrao):
    for modulo in (test_envio, test_envio_audio, test_envio_imagem, test_envio_retomada, test_limite_do_plano, test_teto_do_mes):
        for classe in _casos_do(modulo):
            testes.addTests(carregador.loadTestsFromTestCase(type(classe.__name__ + "NaPonte", (classe,), {"run": _rodar_na_ponte})))
    return testes


def _rodar_na_ponte(teste, resultado=None):
    if teste._testMethodName in A_PONTE_ADIANTA_COM_O_ANKI_FECHADO:
        resultado.addSkip(teste, "a ordem da Ponte está em ponte/test_dinheiro_do_envio.py")
        return resultado
    with mock.patch.object(EnvioNoTeste, "trabalho", TrabalhoDaPonte):
        return unittest.TestCase.run(teste, resultado)


def cartoes(conexao):
    return list(conexao.estado(ID)["cards"].values())


def todos_prontos(estado):
    return estado["stage"] == "wait_anki" and all(cartao.get("ready") for cartao in estado["cards"].values())


def gastos(conexao):
    return len(conexao.openai.chats), len(conexao.voz.pedidos), len(conexao.openverse.baixados), len(conexao.openai.juizes)


def esperar_os_prontos(conexao, *frases):
    conexao.openverse.fotos = FOTOS
    conexao.criar(pedido(ID, *(frases or FRASES)))
    return conexao.esperar(ID, todos_prontos)


def pagos(pasta):
    nomes = os.listdir(os.path.join(pasta, "estado", ID)) if os.path.isdir(os.path.join(pasta, "estado", ID)) else []
    return sorted(nome.rsplit(".", 1)[1] for nome in nomes)


class PreparaComOAnkiFechado(unittest.TestCase):
    def setUp(self):
        self.colecao = ColecaoEmMemoria(INGLES)
        self.colecao.fechar()

    def test_com_o_anki_fechado_texto_audio_e_imagem_de_todos_ficam_em_disco(self):
        with tempfile.TemporaryDirectory() as pasta, NaPonte(pasta, colecao=self.colecao) as conexao:
            estado = esperar_os_prontos(conexao)
            guardados = pagos(pasta)
        self.assertEqual([(c["status"], c["ready"]) for c in estado["cards"].values()], [("text", True)] * 2)
        self.assertEqual(guardados, ["mp3"] * 4 + ["png"] * 2 + ["txt"] * 2)
        self.assertEqual(self.colecao.gravadas, [])

    def test_a_ponte_que_cai_com_tudo_pronto_grava_ao_voltar_sem_pedir_nada_a_ninguem(self):
        with tempfile.TemporaryDirectory() as pasta:
            with NaPonte(pasta, colecao=self.colecao) as conexao:
                esperar_os_prontos(conexao)
            self.colecao.abrir()
            with NaPonte(pasta, colecao=self.colecao) as conexao:
                conexao.pedir("POST", "/jobs/list", corpo={})
                estado = conexao.esperar(ID)
                self.assertEqual(gastos(conexao), (0, 0, 0, 0))
            self.assertEqual(pagos(pasta), [])
        self.assertEqual(estado["status"], "completed")
        self.assertEqual([len(nota["midia"]) for nota in self.colecao.gravadas], [3, 3])

    def test_o_cartao_so_fica_guardado_depois_que_o_anki_confirma(self):
        with tempfile.TemporaryDirectory() as pasta, NaPonte(pasta, colecao=self.colecao) as conexao:
            esperar_os_prontos(conexao, FRASES[0])
            vistos = []
            gravar = self.colecao.gravar_cartao

            def gravar_e_olhar(*argumentos):
                vistos.append((conexao.estado(ID)["stage"], cartoes(conexao)[0]["status"]))
                return gravar(*argumentos)

            self.colecao.gravar_cartao = gravar_e_olhar
            self.colecao.abrir()
            conexao.esperar(ID)
            self.assertEqual(cartoes(conexao)[0]["status"], "added")
        self.assertEqual(vistos, [("send_to_anki", "text")])

    def test_apagar_tudo_leva_o_audio_e_a_imagem_junto_com_o_texto(self):
        with tempfile.TemporaryDirectory() as pasta, NaPonte(pasta, colecao=self.colecao) as conexao:
            esperar_os_prontos(conexao)
            apagar_as_frases(conexao)
            self.assertEqual(pagos(pasta), [])
            self.colecao.abrir()
            conexao.criar(pedido(OUTRO_ID, FRASES[0]))
            conexao.esperar(OUTRO_ID)
        self.assertEqual([palavra_da_nota(nota) for nota in self.colecao.gravadas], ["give up"])

    def test_o_audio_que_chega_depois_do_apagar_tudo_nao_vai_para_o_disco(self):
        with tempfile.TemporaryDirectory() as pasta, NaPonte(pasta, colecao=self.colecao) as conexao:
            conexao.voz.antes_de_responder = lambda: apagar_as_frases(conexao)
            conexao.criar(pedido(ID, FRASES[0]))
            conexao.esperar(ID)
            time.sleep(0.2)
            self.assertEqual(pagos(pasta), [])

    def test_nenhum_cartao_pronto_termina_o_envio_sem_esperar_o_anki(self):
        with tempfile.TemporaryDirectory() as pasta, NaPonte(pasta, colecao=self.colecao, voz_responde="recusada") as conexao:
            conexao.criar(test_envio_audio.sem_reserva())
            estado = conexao.esperar(ID)
        self.assertEqual((estado["status"], [c["status"] for c in estado["cards"].values()]), ("failed", ["failed"]))


class OTipoDeNotaQueNaoServe(unittest.TestCase):
    def test_com_o_anki_fechado_os_cartoes_ficam_prontos_e_a_nova_tentativa_nao_paga_de_novo(self):
        colecao = ColecaoEmMemoria(dict(INGLES, tiposDeNota={"PerpetualMiner Inglês": ["Frase", "Meu campo"]}))
        colecao.fechar()
        with tempfile.TemporaryDirectory() as pasta, NaPonte(pasta, colecao=colecao) as conexao:
            esperar_os_prontos(conexao)
            antes = gastos(conexao)
            colecao.abrir()
            parou = conexao.esperar(ID)
            conexao.conexao.colecao = conexao.conexao._trabalhador.trabalho.colecao = certa = ColecaoEmMemoria(INGLES)
            conexao.pedir("POST", "/jobs/retry", corpo={"jobId": ID})
            estado = conexao.esperar(ID)
            self.assertEqual(gastos(conexao), antes)
        self.assertEqual((parou["status"], parou["lastError"], estado["status"]), ("failed", "note_type_missing", "completed"))
        self.assertEqual(len(certa.gravadas), 2)


class AMorteEmCadaPasso(unittest.TestCase):
    def rodar(self, morrer_em):
        colecao, passos = ColecaoEmMemoria(INGLES), []

        def passar():
            if len(passos) == morrer_em:
                raise Morte()
            passos.append(None)

        def antes(funcao):
            def faz(*argumentos):
                passar()
                return funcao(*argumentos)
            return faz

        def depois(funcao):
            def faz(*argumentos):
                resultado = funcao(*argumentos)
                passar()
                return resultado
            return faz

        gravar = ColecaoEmMemoria.gravar_cartao
        with tempfile.TemporaryDirectory() as pasta:
            with mock.patch.object(envio_da_ponte, "gravar_bytes", depois(gravacao_de_json.gravar_bytes)), \
                    mock.patch.object(envio.Fila, "mudar", antes(envio.Fila.mudar)), \
                    mock.patch.object(ColecaoEmMemoria, "gravar_cartao", depois(gravar)), \
                    NaPonte(pasta, colecao=colecao) as conexao:
                conexao.openverse.fotos = FOTOS
                conexao.criar(pedido(ID, *FRASES))
                esperar_ate(lambda: len(passos) == morrer_em or ler_estado(pasta).get("status") in envio.FIM)
                time.sleep(0.1)
            antes_da_morte = gastos(conexao)
            with NaPonte(pasta, colecao=colecao) as conexao:
                conexao.openverse.fotos = FOTOS
                conexao.criar(pedido(ID, *FRASES))
                estado = conexao.esperar(ID)
                gasto = tuple(a + b for a, b in zip(antes_da_morte, gastos(conexao)))
            restos = pagos(pasta)
        return {"passos": len(passos), "status": estado["status"], "gasto": gasto, "restos": restos,
                "notas": sorted((palavra_da_nota(nota), len(nota["midia"])) for nota in colecao.gravadas)}

    def test_morta_em_cada_passo_ela_termina_ao_voltar_sem_pagar_de_novo_e_sem_dobrar_o_cartao(self):
        inteiro = self.rodar(None)
        self.assertEqual((inteiro["status"], inteiro["restos"], inteiro["notas"]), ("completed", [], [("give up", 3), ("late", 3)]))
        self.assertGreater(inteiro["passos"], 15)
        for passo in range(inteiro["passos"]):
            with self.subTest(passo=passo):
                self.assertEqual(self.rodar(passo), dict(inteiro, passos=passo))


if __name__ == "__main__":
    unittest.main()
