import io
import unittest
from unittest import mock

import openai_http
import provedores
from test_openai_http import CHAVE, Cortada, OpenAIDeMentira, PlanoDeMentira, cred, do_plano, resposta_do_chat


def imagem_pronta(b64="AAAA"):
    return 200, {"data": [{"b64_json": b64}], "usage": {"input_tokens": 12, "input_tokens_details": {"text_tokens": 12, "image_tokens": 0}, "output_tokens": 1756}}


class RespostaCortada(unittest.TestCase):
    def setUp(self):
        sem_espera = mock.patch.object(openai_http.time, "sleep")
        self.esperas = sem_espera.start()
        self.addCleanup(sem_espera.stop)

    def test_a_imagem_cuja_resposta_chega_cortada_e_pedida_de_novo_e_a_segunda_resposta_vale(self):
        status, pronta = imagem_pronta()
        with OpenAIDeMentira([(200, Cortada(pronta)), (status, pronta)]) as openai:
            item, uso = openai_http.imagem(cred(openai.base, CHAVE, "gpt-image-2.5-flare"), "uma maçã", "1024x1024")
        self.assertEqual((item, uso), ({"b64_json": "AAAA"}, {"entrada_de_texto": 12, "entrada_de_imagem": 0, "saida": 1756}))
        self.assertEqual([pedido["caminho"] for pedido in openai.pedidos], ["/v1/images/generations"] * 2)
        self.assertEqual(self.esperas.call_count, 1)

    def test_a_imagem_cortada_nas_tres_tentativas_vira_openai_fora_do_ar_e_nao_um_erro_de_http_cru(self):
        _, pronta = imagem_pronta()
        with OpenAIDeMentira([(200, Cortada(pronta))] * 3) as openai:
            with self.assertRaises(openai_http.ErroDaOpenAI) as recusa:
                openai_http.imagem(cred(openai.base, CHAVE, "gpt-image-2.5-flare"), "uma maçã", "1024x1024")
        self.assertEqual(recusa.exception.codigo, openai_http.FORA_DO_AR)
        self.assertEqual(len(openai.pedidos), 3)

    def test_a_conexao_que_cai_no_meio_da_resposta_conta_como_cortada_porque_a_openai_pode_cobrar(self):
        class Derrubada(io.BytesIO):
            def read(self, *_):
                raise ConnectionResetError

        cortes = []
        anota = lambda recusa: cortes.append(type(recusa)) or True
        with mock.patch.object(openai_http.urllib.request, "urlopen", lambda *_, **__: Derrubada()):
            with self.assertRaises(openai_http.ErroDaOpenAI):
                openai_http.imagem(cred("http://openai.test", CHAVE, "gpt-image-2.5-flare"), "uma maçã", "1024x1024", anota)
        self.assertEqual(cortes, [openai_http.RespostaCortadaDaOpenAI] * 3)

    def test_o_texto_cortado_e_pedido_de_novo_quando_a_paciencia_deixa(self):
        with OpenAIDeMentira([(200, Cortada(resposta_do_chat("oi")[1])), resposta_do_chat("oi")]) as openai:
            texto, _ = openai_http.completar(cred(openai.base, CHAVE, "gpt-4o"), openai_http.PerguntaDoChat([]), openai_http.Paciencia(5, 1))
        self.assertEqual((texto, len(openai.pedidos)), ("oi", 2))


class UsoComCache(unittest.TestCase):
    def test_o_texto_pela_chave_leva_os_tokens_de_entrada_que_vieram_do_cache(self):
        bruto = {"choices": [{"message": {"content": "oi"}}], "usage": {"prompt_tokens": 1000, "completion_tokens": 200, "prompt_tokens_details": {"cached_tokens": 640}}}
        with OpenAIDeMentira([(200, bruto)]) as openai:
            _, uso = provedores.texto(dict(cred(openai.base, CHAVE, "gpt-4o"), provedor=provedores.OPENAI), "s", "m")
        self.assertEqual(uso, {"entrada": 1000, "saida": 200, "em_cache": 640})

    def test_o_texto_pelo_plano_leva_os_tokens_de_entrada_que_vieram_do_cache(self):
        evento = [{"type": "response.completed", "response": {"usage": {"input_tokens": 900, "output_tokens": 30, "input_tokens_details": {"cached_tokens": 512}}}}]
        with PlanoDeMentira(evento) as plano:
            _, uso = provedores.texto(dict(do_plano(plano), provedor=provedores.OPENAI, via="plano"), "s", "m")
        self.assertEqual(uso, {"entrada": 900, "saida": 30, "em_cache": 512})
