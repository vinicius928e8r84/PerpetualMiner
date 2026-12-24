import json
import os
import sys
import tempfile
import time
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import ID, INGLES, EnvioNoTeste, pedido
from complemento.test_envio_imagem import FOTOS, FRASE, imagens, juiz_que_prefere, so_a_imagem
from complemento.test_envio_retomada import esperar_ate
from complemento.test_imagens_de_mentira import png_de

SEM_FOTOS = {"reason": "photo_quota"}
DUAS_FRASES = (FRASE, "keep running : They keep running")
ROTA = "/jobs/gerar-imagens"


def em_espera(estado):
    return estado.get("waiting") == SEM_FOTOS


class EnvioSemFotos(EnvioNoTeste):
    def __init__(self, pasta, aceitas=0, volta_em=3600, **argumentos):
        super().__init__(pasta, **argumentos)
        self.openverse.buscas_aceitas, self.openverse.volta_em = aceitas, volta_em

    def parar_na_cota(self, *frases):
        self.criar(pedido(ID, *(frases or (FRASE,))))
        return self.esperar(ID, em_espera)

    def pagar_as_imagens(self, job_id=ID):
        status, _, resposta = self.pedir("POST", ROTA, corpo={"jobId": job_id})
        return status, json.loads(resposta)

    def notas(self):
        return self.conexao.colecao.gravadas


class ColecaoQueAnota(ColecaoEmMemoria):
    def __init__(self, conteudo):
        super().__init__(conteudo)
        self.ao_gravar, self.anotados = lambda: None, []

    def gravar_cartao(self, nota, frente):
        self.anotados.append(self.ao_gravar())
        return super().gravar_cartao(nota, frente)


class ACotaDasFotosAcabou(unittest.TestCase):
    def test_na_primeira_consulta_o_envio_espera_e_diz_o_motivo_sem_pagar_por_nenhuma_imagem(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioSemFotos(pasta) as conexao:
            esperando = conexao.parar_na_cota()
            buscas = len(conexao.openverse.buscas)
            time.sleep(0.2)
            depois, geradas, notas = len(conexao.openverse.buscas), len(conexao.openai.imagens), len(conexao.notas())
        self.assertEqual((esperando["status"], esperando["lastError"], geradas, notas), ("running", None, 0, 0))
        self.assertEqual(depois, buscas)

    def test_no_meio_do_cartao_a_foto_boa_que_ja_veio_entra_e_o_cartao_seguinte_espera_sem_buscar(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioSemFotos(pasta, aceitas=1) as conexao:
            conexao.openverse.fotos = {consulta: FOTOS["gave up"] for consulta in ("gave up", "gave up photo", "A gave up, no text")}
            conexao.openai.juiz = juiz_que_prefere(1)
            esperando = conexao.parar_na_cota(*DUAS_FRASES)
            buscas, geradas, notas = list(conexao.openverse.buscas), len(conexao.openai.imagens), conexao.notas()
        self.assertEqual([c["status"] for c in esperando["cards"].values()], ["added", "text"])
        self.assertEqual((geradas, list(so_a_imagem(notas[0]["midia"]).values())), (0, [png_de("foto-b")]))
        self.assertFalse([busca for busca in buscas if "keep running" in busca])

    def test_quando_a_cota_volta_o_envio_continua_sozinho_com_a_foto_gratis(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioSemFotos(pasta, volta_em=1) as conexao:
            conexao.openverse.fotos = FOTOS
            conexao.openai.juiz = juiz_que_prefere(1)
            conexao.parar_na_cota()
            conexao.openverse.buscas_aceitas = None
            fim = conexao.esperar(ID)
            notas, geradas = conexao.notas(), len(conexao.openai.imagens)
        self.assertEqual((fim["status"], "waiting" in fim, geradas), ("completed", False, 0))
        self.assertEqual(list(so_a_imagem(notas[0]["midia"]).values()), [png_de("foto-b")])

    def test_o_aviso_sai_assim_que_a_espera_acaba_antes_de_o_cartao_ser_gravado(self):
        colecao = ColecaoQueAnota(INGLES)
        with tempfile.TemporaryDirectory() as pasta, EnvioSemFotos(pasta, espera_das_fotos=300, colecao=colecao) as conexao:
            colecao.ao_gravar = lambda: conexao.estado(ID).get("waiting")
            conexao.parar_na_cota()
            conexao.pagar_as_imagens()
            conexao.esperar(ID)
        self.assertEqual(colecao.anotados, [None])

    def test_a_miniatura_recusada_por_limite_tambem_e_a_cota_e_o_envio_espera_sem_pagar(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioSemFotos(pasta, aceitas=None, espera_das_fotos=300) as conexao:
            conexao.openverse.fotos, conexao.openverse.so_a_miniatura_e_recusada = FOTOS, True
            conexao.criar(pedido(ID, FRASE))
            parou = conexao.esperar(ID, lambda estado: em_espera(estado) or estado["status"] == "completed")
            geradas, notas = len(conexao.openai.imagens), len(conexao.notas())
        self.assertEqual((parou.get("waiting"), geradas, notas), (SEM_FOTOS, 0, 0))

    def test_reabrir_o_anki_antes_da_hora_dada_nao_busca_de_novo(self):
        with tempfile.TemporaryDirectory() as pasta:
            with EnvioSemFotos(pasta, espera_das_fotos=300) as conexao:
                conexao.parar_na_cota()
            with EnvioSemFotos(pasta, espera_das_fotos=300) as conexao:
                conexao.esperar(ID, em_espera)
                buscas, geradas = list(conexao.openverse.buscas), len(conexao.openai.imagens)
        self.assertEqual((buscas, geradas), ([], 0))

    def test_reabrir_o_anki_com_a_hora_guardada_ilegivel_ou_impossivel_busca_como_na_primeira_vez(self):
        for guardado in ("{", "[]", '{"volta": "amanha"}', '{"volta": NaN}', '{"volta": 1' + "0" * 400 + "}", '{"volta": 99999999999}'):
            with self.subTest(guardado=guardado), tempfile.TemporaryDirectory() as pasta:
                with open(os.path.join(pasta, "cota-das-fotos.json"), "w", encoding="utf-8") as arquivo:
                    arquivo.write(guardado)
                with EnvioSemFotos(pasta, aceitas=None) as conexao:
                    conexao.openverse.fotos, conexao.openai.juiz = FOTOS, juiz_que_prefere(1)
                    conexao.criar(pedido(ID, FRASE))
                    fim, notas = conexao.esperar(ID), conexao.notas()
                self.assertEqual((fim["status"], list(so_a_imagem(notas[0]["midia"]).values())), ("completed", [png_de("foto-b")]))

    def test_sem_conseguir_guardar_a_hora_da_volta_o_envio_espera_do_mesmo_jeito(self):
        with tempfile.TemporaryDirectory() as pasta:
            os.mkdir(os.path.join(pasta, "cota-das-fotos.json"))
            with EnvioSemFotos(pasta, espera_das_fotos=300) as conexao:
                conexao.criar(pedido(ID, FRASE))
                parou = conexao.esperar(ID, lambda estado: em_espera(estado) or estado["status"] not in ("queued", "running"))
                geradas = len(conexao.openai.imagens)
        self.assertEqual((parou.get("waiting"), geradas), (SEM_FOTOS, 0))

    def test_sem_chave_da_openai_nada_seria_pago_e_o_cartao_sai_sem_foto_sem_esperar(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioSemFotos(pasta, chave=None, chatgpt="conectada") as conexao:
            conexao.criar(pedido(ID, FRASE))
            fim = conexao.esperar(ID)
            notas = conexao.notas()
        self.assertEqual((fim["status"], imagens(notas[0]["campos"])), ("completed", []))

    def test_apagar_tudo_com_o_envio_esperando_as_fotos_para_o_envio(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioSemFotos(pasta, espera_das_fotos=300) as conexao:
            conexao.parar_na_cota()
            conexao.pedir("POST", "/jobs/apagar-frases", corpo={})
            fim = conexao.esperar(ID)
            notas, geradas = len(conexao.notas()), len(conexao.openai.imagens)
        self.assertEqual((fim["lastError"], "waiting" in fim, notas, geradas), ("frases_apagadas", False, 0, 0))

    def test_apagar_a_chave_enquanto_espera_solta_o_envio_que_segue_sem_foto(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioSemFotos(pasta) as conexao:
            conexao.parar_na_cota()
            cofre = conexao.conexao.cofre
            self.assertTrue(cofre.apagar("openai", versao=cofre.documento("openai").get("versao", 0)))
            fim = conexao.esperar(ID)
            geradas = len(conexao.openai.imagens)
        self.assertEqual((fim["status"], geradas), ("completed", 0))


class GerarImagensPagas(unittest.TestCase):
    def test_a_escolha_gera_as_imagens_na_hora_e_vale_para_todos_os_cartoes_daquele_envio(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioSemFotos(pasta, espera_das_fotos=300) as conexao:
            conexao.parar_na_cota(*DUAS_FRASES)
            resposta = conexao.pagar_as_imagens()
            fim = conexao.esperar(ID)
            geradas = len(conexao.openai.imagens)
        self.assertEqual(resposta, (200, {"jobId": ID, "status": "running"}))
        self.assertEqual((fim["status"], fim["payingImages"], "waiting" in fim, geradas), ("completed", True, False, 2))

    def test_a_escolha_de_um_envio_nao_vale_para_o_seguinte(self):
        outro = "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d"
        with tempfile.TemporaryDirectory() as pasta, EnvioSemFotos(pasta) as conexao:
            conexao.parar_na_cota()
            conexao.pagar_as_imagens()
            conexao.esperar(ID)
            conexao.criar(pedido(outro, DUAS_FRASES[1]))
            esperando = conexao.esperar(outro, em_espera)
            geradas = len(conexao.openai.imagens)
        self.assertEqual((esperando["status"], geradas), ("running", 1))

    def test_tentar_de_novo_depois_do_fim_pede_outro_clique_antes_de_pagar(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioSemFotos(pasta, espera_das_fotos=300) as conexao:
            conexao.openai.recusar_o_chat_de("keep running", 429, "rate_limit_exceeded")
            conexao.parar_na_cota(*DUAS_FRASES)
            conexao.pagar_as_imagens()
            em_parte = conexao.esperar(ID)
            conexao.openai.recusar_o_chat_de("keep running", None, None)
            conexao.pedir("POST", "/jobs/retry", corpo={"jobId": ID})
            parou = conexao.esperar(ID, lambda estado: em_espera(estado) or estado["status"] == "completed")
            antes = len(conexao.openai.imagens)
            conexao.pagar_as_imagens()
            fim, depois = conexao.esperar(ID), len(conexao.openai.imagens)
        self.assertEqual((em_parte["status"], parou.get("waiting"), antes), ("partial", SEM_FOTOS, 1))
        self.assertEqual((fim["status"], depois), ("completed", 2))

    def test_a_escolha_e_recusada_quando_o_envio_ja_terminou(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID)
            status, _, resposta = conexao.pedir("POST", ROTA, corpo={"jobId": ID})
        self.assertEqual((status, json.loads(resposta)), (409, {"error": "job_finished"}))

    def test_a_escolha_continua_valendo_se_a_conexao_cai_no_meio(self):
        with tempfile.TemporaryDirectory() as pasta:
            with EnvioSemFotos(pasta, espera_das_fotos=300) as conexao:
                conexao.parar_na_cota(*DUAS_FRASES)
                conexao.openai.recusa_da_imagem = (503, "server_error")
                conexao.pagar_as_imagens()
                esperar_ate(lambda: conexao.estado(ID).get("payingImages"))
            with EnvioSemFotos(pasta) as conexao:
                fim = conexao.esperar(ID)
        self.assertEqual((fim["status"], fim["payingImages"]), ("completed", True))


if __name__ == "__main__":
    unittest.main()
