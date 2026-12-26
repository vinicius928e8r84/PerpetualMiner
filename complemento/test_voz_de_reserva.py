import io
import json
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import voz_da_openai
from complemento.test_envio import CHAVE, ID, EnvioNoTeste, chats, pedido
from complemento.test_envio_audio import FRASE, RUSSO, sons, so_o_audio
from complemento.test_fala_de_mentira import CUSTO_DA_FALA_DE_MENTIRA, audio_da_openai
from complemento.test_voz_de_mentira import audio_de_mentira

CARTAO = "1760000000000-0"


def com_reserva(reserva):
    corpo = pedido(ID, FRASE)
    if reserva is not None:
        corpo["tts"]["reserva"] = reserva
    return corpo


def audios_da_nota(conexao):
    nota = conexao.conexao.colecao.gravadas[0]
    da_frase, da_palavra = sons(nota["campos"])
    audios = so_o_audio(nota["midia"])
    return audios[da_frase[0]], audios[da_palavra[0]]


class QuandoOGoogleFalha(unittest.TestCase):
    def test_o_400_do_google_na_palavra_cai_para_a_voz_da_openai_pela_chave_e_o_cartao_entra_com_os_dois_audios(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.voz.recusar("com", 400)
            conexao.criar(pedido(ID, FRASE))
            estado = conexao.esperar(ID)
            da_frase, da_palavra = audios_da_nota(conexao)
            falas = list(conexao.openai.falas)
        self.assertEqual((estado["status"], estado["cards"][CARTAO]["status"]), ("completed", "added"))
        self.assertEqual(da_frase, audio_de_mentira("co.uk", "en", "She gave up smoking"))
        self.assertEqual(da_palavra, audio_da_openai("alloy", "gave up"))
        self.assertEqual([(autorizacao, corpo["model"], corpo["input"]) for autorizacao, corpo in falas], [("Bearer " + CHAVE, "gpt-audio-1.5", "gave up")])

    def test_o_pedido_da_fala_manda_ler_palavra_por_palavra_e_nao_guardar_o_texto_na_openai(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.voz.recusar("com", 400)
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID)
            (_, corpo), = conexao.openai.falas
        self.assertIs(corpo["store"], False)
        self.assertIn("word for word", corpo["instrucao"])

    def test_a_voz_da_frase_recusada_tambem_cai_para_a_reserva_e_o_google_segue_falando_a_palavra(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.voz.recusar("co.uk", 400)
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID)
            da_frase, da_palavra = audios_da_nota(conexao)
        self.assertEqual((da_frase, da_palavra), (audio_da_openai("alloy", "She gave up smoking"), audio_de_mentira("com", "en", "gave up")))

    def test_a_frase_russa_cai_para_a_reserva_com_o_texto_em_russo(self):
        corpo = pedido(ID, "Я не мальчик! [Context: Série - Episódio 1]", lang="ru", baralho="Русский")
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, colecao=RUSSO) as conexao:
            conexao.voz.recusar("*", 400)
            conexao.criar(corpo)
            conexao.esperar(ID)
            falas = [corpo_da_fala["input"] for _, corpo_da_fala in conexao.openai.falas]
        self.assertEqual(sorted(falas), ["Я не", "Я не мальчик!"])

    def test_o_google_fora_do_ar_esgota_as_esperas_e_so_entao_a_reserva_fala(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.voz.recusar("com", 503)
            conexao.criar(pedido(ID, FRASE))
            estado = conexao.esperar(ID)
            da_palavra = audios_da_nota(conexao)[1]
            pedidos_ao_google = [p for p in conexao.voz.pedidos if p[0] == "com"]
        self.assertEqual(estado["status"], "completed")
        self.assertEqual(len(pedidos_ao_google), 3)
        self.assertEqual(da_palavra, audio_da_openai("alloy", "gave up"))

    def test_a_resposta_sem_audio_do_google_tambem_cai_para_a_reserva(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.voz.sem_audio()
            conexao.criar(pedido(ID, FRASE))
            estado = conexao.esperar(ID)
            falas = len(conexao.openai.falas)
        self.assertEqual((estado["status"], falas), ("completed", 2))

    def test_a_resposta_do_google_cortada_no_meio_cai_para_a_reserva_sem_derrubar_o_envio(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.voz.cortada = True
            conexao.criar(com_reserva(["openai"]))
            estado = conexao.esperar(ID)
        self.assertEqual((estado["status"], estado["lastError"]), ("completed", None))

    def test_o_google_que_responde_nao_chama_a_reserva(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID)
            falas = list(conexao.openai.falas)
        self.assertEqual(falas, [])


class SemReservaQueSirva(unittest.TestCase):
    def falha_do_google_com(self, corpo, **conexao_no_teste):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, **conexao_no_teste) as conexao:
            conexao.voz.recusar("com", 400)
            conexao.criar(corpo)
            estado = conexao.esperar(ID)
            return estado, list(conexao.openai.falas), list(conexao.conexao.colecao.gravadas)

    def test_sem_a_chave_so_com_o_login_do_chatgpt_a_voz_da_openai_nao_e_pedida_porque_o_plano_nao_cobre_voz(self):
        estado, falas, notas = self.falha_do_google_com(pedido(ID, FRASE), chave=None, chatgpt="conectada")
        self.assertEqual((estado["lastError"], falas, notas), ("tts_rejected", [], []))

    def test_o_pedido_sem_reserva_deixa_a_falha_do_google_valer_e_nao_gasta_a_chave(self):
        estado, falas, notas = self.falha_do_google_com(com_reserva([]))
        self.assertEqual((estado["status"], estado["lastError"], falas, notas), ("failed", "tts_rejected", [], []))

    def test_a_reserva_que_a_conexao_nao_conhece_e_pulada_e_a_seguinte_da_lista_fala(self):
        estado, falas, _ = self.falha_do_google_com(com_reserva(["outro-provedor", "openai"]))
        self.assertEqual((estado["status"], len(falas)), ("completed", 1))

    def test_so_com_reservas_que_a_conexao_nao_conhece_a_openai_nao_e_pedida_e_vale_a_falha_do_google(self):
        estado, falas, notas = self.falha_do_google_com(com_reserva(["outro-provedor", "elevenlabs"]))
        self.assertEqual((estado["status"], estado["lastError"], falas, notas), ("failed", "tts_rejected", [], []))

    def test_a_openai_que_recusa_a_chave_deixa_o_cartao_falho_com_o_codigo_do_google_e_a_chave_nao_vai_ao_log(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.voz.recusar("com", 400)
            conexao.openai.recusa_da_fala = (401, "invalid_api_key")
            conexao.criar(pedido(ID, FRASE))
            estado = conexao.esperar(ID)
            log = conexao.log()
        self.assertEqual((estado["status"], estado["cards"][CARTAO]["error"]), ("failed", "tts_rejected"))
        for segredo in (CHAVE, "gave up"):
            self.assertNotIn(segredo, log)

    def test_com_a_reserva_falha_o_tentar_de_novo_nao_paga_o_texto_de_novo(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.voz.recusar("com", 400)
            conexao.openai.recusa_da_fala = (429, "insufficient_quota")
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID)
            conexao.openai.recusa_da_fala = None
            conexao.pedir("POST", "/jobs/retry", corpo={"jobId": ID})
            estado = conexao.esperar(ID)
            texto_pago = len(chats(conexao.openai))
        self.assertEqual((estado["status"], texto_pago), ("completed", 1))


class OQueOPedidoDizDaReserva(unittest.TestCase):
    def criar(self, reserva):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            return conexao.criar(com_reserva(reserva))

    def test_a_reserva_que_nao_e_uma_lista_de_nomes_e_recusada_sem_criar_o_envio(self):
        for reserva in ("openai", {"openai": True}, [1], ["openai", None], ["com espaço"], ["a"] * 9):
            with self.subTest(reserva=reserva):
                self.assertEqual(self.criar(reserva), (400, {"error": "invalid_request"}))

    def test_a_lista_vazia_e_a_lista_com_a_openai_sao_pedidos_validos(self):
        for reserva in ([], ["openai"], None):
            with self.subTest(reserva=reserva):
                self.assertEqual(self.criar(reserva), (201, {"jobId": ID, "status": "queued"}))


class OCustoDaVozDeReserva(unittest.TestCase):
    def test_a_voz_da_openai_que_falou_entra_nos_custos_do_envio_e_a_do_google_nao(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.voz.recusar("com", 400)
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID)
            linhas = json.loads(conexao.pedir("POST", "/analytics/jobs", corpo={"lang": "all"})[2])["jobs"]
        custos = linhas[0]["costs"]
        self.assertEqual(custos["otherUsd"], round(CUSTO_DA_FALA_DE_MENTIRA, 6))
        self.assertEqual(custos["totalUsd"], round(sum(valor for chave, valor in custos.items() if chave != "totalUsd"), 6))

    def custo_da_voz(self, preparar):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.voz.recusar("com", 400)
            preparar(conexao.openai)
            conexao.criar(pedido(ID, FRASE))
            estado = conexao.esperar(ID)
            linhas = json.loads(conexao.pedir("POST", "/analytics/jobs", corpo={"lang": "all"})[2])["jobs"]
        return estado, linhas[0]["costs"]["otherUsd"]

    def test_sem_o_usage_na_resposta_a_voz_entra_pela_estimativa_por_letra(self):
        estado, custo = self.custo_da_voz(lambda openai: setattr(openai, "uso_da_fala", lambda: None))
        self.assertEqual((estado["status"], custo), ("completed", round(len("gave up") * 0.1 / 1000, 6)))

    def test_a_voz_que_disse_outra_coisa_nao_entra_no_cartao_mas_o_que_ela_custou_e_anotado(self):
        estado, custo = self.custo_da_voz(lambda openai: setattr(openai, "dito_pela_voz", lambda _texto: "Sure! It means to stop trying."))
        self.assertEqual((estado["status"], estado["lastError"], custo), ("failed", "tts_rejected", round(CUSTO_DA_FALA_DE_MENTIRA, 6)))

    def test_a_voz_que_trocou_uma_palavra_nao_entra_no_cartao(self):
        estado, _ = self.custo_da_voz(lambda openai: setattr(openai, "dito_pela_voz", lambda _texto: "give up"))
        self.assertEqual((estado["status"], estado["lastError"]), ("failed", "tts_rejected"))

    def test_a_fala_que_passa_do_prazo_e_anotada_pela_estimativa_porque_a_openai_pode_cobrar(self):
        with mock.patch.object(voz_da_openai, "TEMPO_DA_FALA_DO_CARTAO", 0.2):
            estado, custo = self.custo_da_voz(lambda openai: setattr(openai, "demora_da_fala", 1))
        self.assertEqual((estado["status"], estado["lastError"], custo), ("failed", "tts_rejected", round(len("gave up") * 0.1 / 1000, 6)))

    def test_a_fala_cortada_no_meio_derruba_so_a_voz_e_entra_nos_custos_pela_estimativa(self):
        for jeito in ("com_tamanho", "em_pedacos"):
            with self.subTest(jeito):
                corta_a_fala = lambda _caminho, corpo: jeito if (corpo or {}).get("model") == voz_da_openai.MODELO else None
                estado, custo = self.custo_da_voz(lambda openai: setattr(openai, "corte", corta_a_fala))
                self.assertEqual((estado["status"], estado["lastError"], custo), ("failed", "tts_rejected", round(len("gave up") * 0.1 / 1000, 6)))

    def test_a_conexao_que_cai_no_meio_da_fala_leva_a_estimativa_porque_a_openai_pode_cobrar(self):
        class Derrubada(io.BytesIO):
            def read(self, *_):
                raise ConnectionResetError

        with mock.patch.object(voz_da_openai.urllib.request, "urlopen", lambda *_, **__: Derrubada()):
            with self.assertRaises(voz_da_openai.FalaTalvezCobrada) as recusa:
                voz_da_openai.pedir_a_fala("http://openai.test", CHAVE, "gave up", 1)
        self.assertAlmostEqual(recusa.exception.dolares, len("gave up") * 0.1 / 1000)

    def test_a_openai_que_recusa_o_pedido_nao_entra_nos_custos(self):
        _, custo = self.custo_da_voz(lambda openai: setattr(openai, "recusa_da_fala", (503, "x")))
        self.assertEqual(custo, 0)

    def test_a_fala_do_cartao_espera_mais_do_que_a_amostra(self):
        with mock.patch.object(voz_da_openai, "TEMPO_DA_AMOSTRA", 0.2):
            estado, _ = self.custo_da_voz(lambda openai: setattr(openai, "demora_da_fala", 1))
        self.assertEqual(estado["status"], "completed")

    def test_o_envio_cujo_google_falou_tudo_nao_tem_custo_de_voz(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID)
            linhas = json.loads(conexao.pedir("POST", "/analytics/jobs", corpo={"lang": "all"})[2])["jobs"]
        self.assertEqual(linhas[0]["costs"]["otherUsd"], 0)


if __name__ == "__main__":
    unittest.main()
