import contextlib
import json
import os
import stat
import sys
import tempfile
import time
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import ID, INGLES, OUTRO_ID, EnvioNoTeste, chats, pedido
from complemento.test_envio_correcao import colecao_com_a_criacao

TERCEIRO_ID = "99999999-aaaa-4bbb-8ccc-dddddddddddd"
PRIMEIRO = pedido(ID, "give up : She gave up smoking")
SEGUNDO = pedido(OUTRO_ID, "keep running : They keep running")
TERCEIRO = pedido(TERCEIRO_ID, "give in : They gave in")
RECUSA = (500, {"error": "internal_error"})
CORROMPIDOS = {
    "cortado no meio": b'{"jobs": [{"jobId": "11111111-2222',
    "vazio": b"",
    "fora do UTF-8": b"\xff\xfe\x00{",
    "sem a lista de Envios": b"[]",
    "com a lista trocada por nada": b'{"jobs": null}',
}


def arquivo_da_fila(pasta):
    return os.path.join(pasta, "fila", "fila.json")


def ids_na_fila(pasta):
    with open(arquivo_da_fila(pasta), encoding="utf-8") as arquivo:
        return [item["jobId"] for item in json.load(arquivo)["jobs"]]


def copias_guardadas(pasta):
    fila = os.path.join(pasta, "fila")
    guardadas = []
    for nome in sorted(os.listdir(fila)):
        if ".corrompida-" in nome:
            with open(os.path.join(fila, nome), "rb") as arquivo:
                guardadas.append(arquivo.read())
    return guardadas


def corromper(caminho, conteudo):
    with open(caminho, "wb") as arquivo:
        arquivo.write(conteudo)


@contextlib.contextmanager
def sem_permissao(caminho, modo=0):
    antes = stat.S_IMODE(os.stat(caminho).st_mode)
    os.chmod(caminho, modo)
    try:
        yield
    finally:
        os.chmod(caminho, antes)


def esperar_no_log(conexao, trecho, limite=10):
    fim = time.monotonic() + limite
    while time.monotonic() < fim:
        if trecho in conexao.log():
            return
        time.sleep(0.02)
    raise AssertionError("o log não disse %r" % trecho)


def trancar_na_ultima_tentativa(conexao, tentativas=3):
    pedidos = []

    def antes_de_responder(metodo, _autorizacao):
        if metodo == "POST":
            pedidos.append(metodo)
        if len(pedidos) == tentativas:
            os.chmod(arquivo_da_fila(conexao.pasta), 0)

    conexao.openai.antes_de_responder = antes_de_responder


def dois_envios_parados(pasta):
    with EnvioNoTeste(pasta, trabalhando=False) as conexao:
        conexao.criar(PRIMEIRO)
        conexao.criar(SEGUNDO)


class NaPasta(unittest.TestCase):
    def setUp(self):
        guardada = tempfile.TemporaryDirectory()
        self.addCleanup(guardada.cleanup)
        self.pasta = guardada.name


@unittest.skipIf(os.name == "nt" or os.geteuid() == 0, "o root e o Windows leem o arquivo sem permissão")
class SemPermissaoDeLerAFila(NaPasta):
    def test_o_envio_novo_e_recusado_sem_gravar_nada_e_os_que_esperavam_terminam(self):
        colecao = ColecaoEmMemoria(INGLES)
        colecao.fechar()
        with EnvioNoTeste(self.pasta, colecao=colecao) as conexao:
            conexao.criar(PRIMEIRO)
            conexao.esperar(ID, lambda estado: estado["stage"] == "wait_anki")
            conexao.criar(SEGUNDO)
            with sem_permissao(arquivo_da_fila(self.pasta)):
                recusado = conexao.criar(TERCEIRO)
                gravados = [nome for nome in os.listdir(os.path.join(self.pasta, "fila")) if TERCEIRO_ID in nome]
            aceito = conexao.criar(TERCEIRO)
            colecao.abrir()
            fins = [conexao.esperar(job_id)["status"] for job_id in (TERCEIRO_ID, ID, OUTRO_ID)]
        self.assertEqual((recusado, gravados, aceito[0]), (RECUSA, [], 201))
        self.assertEqual((fins, ids_na_fila(self.pasta)), (["completed"] * 3, [ID, OUTRO_ID, TERCEIRO_ID]))
        self.assertEqual(copias_guardadas(self.pasta), [])

    def test_a_conexao_sobe_e_o_envio_interrompido_anda_quando_a_fila_volta(self):
        colecao = ColecaoEmMemoria(INGLES)
        colecao.fechar()
        with EnvioNoTeste(self.pasta, colecao=colecao) as conexao:
            conexao.criar(PRIMEIRO)
            conexao.esperar(ID, lambda estado: estado["stage"] == "wait_anki")
        colecao.abrir()
        with sem_permissao(arquivo_da_fila(self.pasta)):
            conexao = EnvioNoTeste(self.pasta, colecao=colecao)
            conexao.__enter__()
            self.addCleanup(conexao.__exit__, None, None, None)
            esperar_no_log(conexao, "não deu para ler o arquivo fila.json")
        self.assertEqual(conexao.esperar(ID)["status"], "completed")

    def test_o_envio_que_anda_espera_a_fila_voltar_e_nao_paga_de_novo(self):
        with EnvioNoTeste(self.pasta) as conexao:
            fila = arquivo_da_fila(self.pasta)
            conexao.openai.antes_de_responder = lambda *_: os.chmod(fila, 0)
            conexao.criar(pedido(ID, "give up : She gave up smoking", "keep running : They keep running"))
            esperar_no_log(conexao, "não deu para ler o arquivo fila.json")
            conexao.openai.antes_de_responder = lambda *_: None
            os.chmod(fila, 0o600)
            fim = conexao.esperar(ID)
            pagos = len(chats(conexao.openai))
        self.assertEqual((fim["status"], fim["lastError"], pagos), ("completed", None, 2))

    def enviar_com_a_fila_ilegivel_depois_do_cartao_que_falhou(self, corpo, colecao):
        with EnvioNoTeste(self.pasta, colecao=colecao) as conexao:
            conexao.openai.recusar_o_chat_de("give up", 429, "rate_limit_exceeded")
            trancar_na_ultima_tentativa(conexao)
            conexao.criar(corpo)
            esperar_no_log(conexao, "não deu para ler o arquivo fila.json")
            conexao.openai.antes_de_responder = lambda *_: None
            os.chmod(arquivo_da_fila(self.pasta), 0o600)
            fim = conexao.esperar(ID)
            return fim["status"], len(chats(conexao.openai)), len(conexao.openai.correcoes)

    def test_o_cartao_que_falhou_nao_e_pedido_de_novo_quando_a_fila_volta_antes_do_cartao_seguinte(self):
        corpo = pedido(ID, "give up : She gave up smoking", "keep running : They keep running")
        fim = self.enviar_com_a_fila_ilegivel_depois_do_cartao_que_falhou(corpo, ColecaoEmMemoria(INGLES))
        self.assertEqual(fim, ("partial", 4, 0))

    def test_o_cartao_que_falhou_nao_e_pedido_de_novo_quando_a_fila_volta_antes_da_correcao_da_criacao(self):
        fim = self.enviar_com_a_fila_ilegivel_depois_do_cartao_que_falhou(PRIMEIRO, colecao_com_a_criacao())
        self.assertEqual(fim, ("failed", 3, 1))

    def test_o_pedido_que_nao_da_para_ler_nao_some_quando_a_fila_corrompida_e_refeita(self):
        dois_envios_parados(self.pasta)
        corromper(arquivo_da_fila(self.pasta), b"{")
        with EnvioNoTeste(self.pasta, trabalhando=False) as conexao:
            with sem_permissao(os.path.join(self.pasta, "fila", ID + ".json")):
                recusado = conexao.criar(TERCEIRO)
                with open(arquivo_da_fila(self.pasta), "rb") as arquivo:
                    guardado = arquivo.read()
            aceito = conexao.criar(TERCEIRO)
        self.assertEqual((recusado, guardado, aceito[0]), (RECUSA, b"{", 201))
        self.assertEqual(sorted(ids_na_fila(self.pasta)), [ID, OUTRO_ID, TERCEIRO_ID])

    def test_a_fila_corrompida_que_nao_da_para_copiar_fica_como_esta_e_o_envio_e_recusado(self):
        dois_envios_parados(self.pasta)
        corromper(arquivo_da_fila(self.pasta), b"{")
        with EnvioNoTeste(self.pasta, trabalhando=False) as conexao:
            with sem_permissao(os.path.join(self.pasta, "fila"), 0o500):
                recusado = conexao.criar(TERCEIRO)
                with open(arquivo_da_fila(self.pasta), "rb") as arquivo:
                    guardado = arquivo.read()
            aceito = conexao.criar(TERCEIRO)
        self.assertEqual((recusado, guardado, aceito[0]), (RECUSA, b"{", 201))
        self.assertEqual(sorted(ids_na_fila(self.pasta)), [ID, OUTRO_ID, TERCEIRO_ID])


class AFilaQueNaoExiste(NaPasta):
    def test_e_uma_fila_vazia_e_aceita_o_envio_novo(self):
        with EnvioNoTeste(self.pasta) as conexao:
            antes = json.loads(conexao.pedir("POST", "/jobs/list", corpo={})[2])
            existia = os.path.exists(arquivo_da_fila(self.pasta))
            aceito = conexao.criar(PRIMEIRO)
            fim = conexao.esperar(ID)["status"]
        self.assertEqual((antes, existia, aceito[0], fim), ({"jobs": []}, False, 201, "completed"))
        self.assertEqual((ids_na_fila(self.pasta), copias_guardadas(self.pasta)), ([ID], []))


class AFilaCorrompida(NaPasta):
    def test_e_guardada_como_estava_e_nenhum_envio_some(self):
        for nome, conteudo in CORROMPIDOS.items():
            with self.subTest(nome), tempfile.TemporaryDirectory() as pasta:
                dois_envios_parados(pasta)
                corromper(arquivo_da_fila(pasta), conteudo)
                with EnvioNoTeste(pasta) as conexao:
                    aceito = conexao.criar(TERCEIRO)
                    fins = [conexao.esperar(job_id)["status"] for job_id in (TERCEIRO_ID, ID, OUTRO_ID)]
                self.assertEqual((aceito[0], fins), (201, ["completed"] * 3))
                self.assertEqual(sorted(ids_na_fila(pasta)), [ID, OUTRO_ID, TERCEIRO_ID])
                self.assertEqual(copias_guardadas(pasta), [conteudo])

    def test_o_envio_de_pedido_tambem_corrompido_fica_no_log_e_o_arquivo_dele_continua(self):
        dois_envios_parados(self.pasta)
        corromper(arquivo_da_fila(self.pasta), b"{")
        do_pedido = os.path.join(self.pasta, "fila", ID + ".json")
        corromper(do_pedido, b"{")
        with EnvioNoTeste(self.pasta, trabalhando=False) as conexao:
            conexao.pedir("POST", "/jobs/list", corpo={})
            log = conexao.log()
        self.assertEqual((ids_na_fila(self.pasta), os.path.getsize(do_pedido)), ([OUTRO_ID], 1))
        self.assertIn("Envio %s: o pedido também está corrompido" % ID, log)


if __name__ == "__main__":
    unittest.main()
