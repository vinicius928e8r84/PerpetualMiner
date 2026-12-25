import io
import logging
import traceback
import unittest
from unittest import mock

import provedores
import servico_http
from test_servico_de_mentira import Crua, ServicoDeMentira, pronto, recusa

SEGREDO = "credencial-inventada-000"
CARTAO = "1b4e28ba-2fa1-5d2e-883f-0016d3cca427"
DADOS = {"cartao": CARTAO, "frase": "She gave up smoking", "termo": "gave up", "contexto": None, "idioma": "en", "nivel": "iniciante", "explicacao": "pt"}
VOLTA = "2026-01-02T03:00:00.000Z"

RECUSAS_DO_CONTRATO = (
    (400, "pedido_invalido", "service_request_rejected"),
    (401, "sem_credencial", "service_credential_rejected"),
    (409, "cartao_em_andamento", "service_card_in_progress"),
    (409, "cartao_de_outro_pedido", "service_card_mismatch"),
    (429, "pedidos_do_cartao_acabaram", "service_card_requests_exhausted"),
    (429, "dia_da_pessoa_acabou", "service_person_day_limit"),
    (429, "tentativas_do_dia_acabaram", "service_person_attempts_limit"),
    (503, "servico_cheio", "service_full"),
    (503, "fornecedor_fora", "service_provider_down"),
    (503, "texto_nao_saiu", "service_no_text"),
    (503, "desligado", "service_off"),
)


def cred(base, segredo=SEGREDO):
    return {"provedor": "servico", "segredo": segredo, "base": base}


class PeloServico(unittest.TestCase):
    def setUp(self):
        registrado = mock.patch.dict(provedores.ADAPTADORES, {"servico": servico_http})
        registrado.start()
        self.addCleanup(registrado.stop)

    def pedir(self, servico, segredo=SEGREDO, **opcoes):
        return provedores.texto(cred(servico.base, segredo), servico_http.TEXTO_DO_CARTAO, DADOS, **opcoes)

    def recusado(self, *respostas, **opcoes):
        with ServicoDeMentira(*respostas) as servico:
            with self.assertRaises(provedores.ErroDoProvedor) as recusado:
                self.pedir(servico, **opcoes)
        return recusado.exception, servico.pedidos


class OPedido(PeloServico):
    def test_leva_a_credencial_no_cabecalho_e_so_os_campos_do_contrato_sem_o_contexto_vazio(self):
        with ServicoDeMentira(pronto("o texto", 3)) as servico:
            self.assertEqual(self.pedir(servico), ("o texto", {"restam": 3}))
        self.assertEqual(servico.pedidos, [{
            "metodo": "POST", "caminho": "/cartoes/texto", "autorizacao": "Bearer " + SEGREDO,
            "corpo": {"cartao": CARTAO, "frase": "She gave up smoking", "termo": "gave up", "idioma": "en", "nivel": "iniciante", "explicacao": "pt"}}])

    def test_repetir_o_mesmo_cartao_manda_o_mesmo_pedido_com_o_mesmo_identificador(self):
        with ServicoDeMentira(recusa(503, "fornecedor_fora"), pronto()) as servico:
            with self.assertRaises(provedores.ErroDoProvedor):
                self.pedir(servico)
            self.pedir(servico)
        primeiro, segundo = servico.pedidos
        self.assertEqual(primeiro, segundo)
        self.assertEqual(segundo["corpo"]["cartao"], CARTAO)

    def test_um_papel_que_o_servico_nao_faz_e_a_imagem_sao_recusados_sem_pedido(self):
        with ServicoDeMentira() as servico:
            for pedir in (
                lambda: provedores.texto(cred(servico.base), "You write Anki flashcards", "gave up : She gave up"),
                lambda: provedores.imagem(cred(servico.base), "a cat", "1024x1024"),
            ):
                with self.assertRaises(provedores.ErroDoProvedor) as recusado:
                    pedir()
                self.assertEqual(recusado.exception.codigo, "service_request_rejected")
        self.assertEqual(servico.pedidos, [])

    def test_sem_endereco_o_servico_esta_desligado(self):
        with self.assertRaises(provedores.ErroDoProvedor) as recusado:
            provedores.texto(cred(None), servico_http.TEXTO_DO_CARTAO, DADOS)
        self.assertEqual(recusado.exception.codigo, "service_off")

    def test_sem_credencial_ou_com_uma_que_nao_cabe_no_cabecalho_nao_ha_pedido(self):
        casos = ((None, "service_no_credential"), ("", "service_no_credential"),
                 (SEGREDO + "\r\nX-Outro: 1", "service_credential_rejected"), (SEGREDO + "ж", "service_credential_rejected"))
        for segredo, codigo in casos:
            with self.subTest(codigo=codigo):
                erro, pedidos = self.recusado(segredo=segredo)
                self.assertEqual((erro.codigo, pedidos), (codigo, []))


class ARecusa(PeloServico):
    def test_cada_recusa_do_contrato_vira_o_seu_codigo_depois_de_um_pedido_so(self):
        for status, erro_do_servico, codigo in RECUSAS_DO_CONTRATO:
            with self.subTest(erro_do_servico):
                erro, pedidos = self.recusado(recusa(status, erro_do_servico))
                self.assertEqual((erro.codigo, erro.status, len(pedidos)), (codigo, status, 1))

    def test_a_hora_de_voltar_vem_com_a_recusa(self):
        erro, _ = self.recusado(recusa(429, "dia_da_pessoa_acabou", voltaEm=VOLTA) + ({"Retry-After": "3600"},))
        self.assertEqual(erro.volta, (VOLTA, 3600))

    def test_sem_hora_ou_com_uma_que_nao_da_para_ler_a_volta_fica_vazia(self):
        for resposta in (recusa(503, "servico_cheio"), recusa(503, "servico_cheio", voltaEm="logo") + ({"Retry-After": "amanha"},)):
            with self.subTest(resposta):
                erro, _ = self.recusado(resposta)
                self.assertEqual(erro.volta, (None, None))

    def test_o_campo_recusado_vem_so_quando_e_um_campo_do_contrato(self):
        for campo, esperado in (("frase", "frase"), ("corpo", None), (SEGREDO, None), (["frase"], None)):
            with self.subTest(campo):
                erro, _ = self.recusado(recusa(400, "pedido_invalido", campo=campo))
                self.assertEqual(erro.campo, esperado)

    def test_a_recusa_que_o_contrato_nao_tem_e_pedido_recusado_ou_servico_fora_do_ar(self):
        casos = ((404, "service_request_rejected"), (418, "service_request_rejected"), (500, "service_unreachable"), (502, "service_unreachable"))
        for status, codigo in casos:
            for corpo in (Crua(b"<html>"), {"erro": "interno"}, {"erro": ["x"]}, []):
                with self.subTest(status=status, corpo=corpo):
                    erro, _ = self.recusado((status, corpo))
                    self.assertEqual(erro.codigo, codigo)


class SemResposta(PeloServico):
    def test_o_tempo_esgotado_nao_se_confunde_com_o_servico_fora_do_ar(self):
        erro, pedidos = self.recusado("calado", tempo=0.2)
        self.assertEqual((erro.codigo, erro.status, len(pedidos)), ("service_timeout", None, 1))

    def test_a_resposta_que_para_no_meio_tambem_e_tempo_esgotado(self):
        def calar(_leitor, _tamanho):
            raise servico_http.socket.timeout("timed out")

        with ServicoDeMentira(pronto()) as servico, mock.patch("http.client.HTTPResponse.read", calar):
            with self.assertRaises(provedores.ErroDoProvedor) as recusado:
                self.pedir(servico)
        self.assertEqual(recusado.exception.codigo, "service_timeout")

    def test_ninguem_na_porta_e_o_servico_fora_do_ar(self):
        with ServicoDeMentira() as servico:
            pass
        with self.assertRaises(provedores.ErroDoProvedor) as recusado:
            self.pedir(servico)
        self.assertEqual(recusado.exception.codigo, "service_unreachable")

    def test_uma_resposta_200_sem_texto_que_sirva_nao_vira_cartao(self):
        inteira = b'{"texto": "oi", "restam": 1}'
        for corpo in (Crua(inteira[:12], len(inteira)), Crua(b"oi"), [], {"restam": 1}, {"texto": "  "}, {"texto": 7}):
            with self.subTest(corpo):
                erro, _ = self.recusado((200, corpo))
                self.assertEqual(erro.codigo, "service_unreachable")

    def test_o_redirecionamento_nao_leva_a_credencial_a_outro_endereco(self):
        with ServicoDeMentira(pronto()) as outro:
            for status in (301, 302, 303, 307, 308):
                with self.subTest(status):
                    erro, _ = self.recusado((status, {}, {"Location": outro.base + "/cartoes/texto"}))
                    self.assertEqual(erro.codigo, "service_unreachable")
        self.assertEqual(outro.pedidos, [])


class ACredencialNaoVaza(PeloServico):
    def test_nem_no_erro_nem_no_log_mesmo_quando_o_servico_a_repete_na_resposta(self):
        respostas = [recusa(status, erro, campo=SEGREDO, voltaEm=SEGREDO, mensagem=SEGREDO) for status, erro, _ in RECUSAS_DO_CONTRATO]
        respostas += [(401, {"erro": SEGREDO}), (500, Crua(SEGREDO.encode())), (302, {}, {"Location": "http://%s.invalid/" % SEGREDO}), "calado"]
        saida = io.StringIO()
        ouvinte, raiz = logging.StreamHandler(saida), logging.getLogger()
        nivel = raiz.level
        raiz.addHandler(ouvinte)
        raiz.setLevel(logging.DEBUG)
        self.addCleanup(raiz.setLevel, nivel)
        self.addCleanup(raiz.removeHandler, ouvinte)
        for resposta, segredo in [(resposta, SEGREDO) for resposta in respostas] + [(None, SEGREDO + "\n"), (None, SEGREDO + "ж")]:
            with self.subTest(resposta=str(resposta)[:40]):
                erro, _ = self.recusado(resposta, segredo=segredo, tempo=0.3)
                logging.getLogger("perpetualminer.motor").error("falhou: %s %r", erro, erro, exc_info=erro)
                contado = "".join(traceback.format_exception(type(erro), erro, erro.__traceback__))
                self.assertNotIn(SEGREDO, contado + repr(vars(erro)))
                self.assertIsNone(erro.__context__)
        self.assertIn("falhou: service_credential_rejected", saida.getvalue())
        self.assertNotIn(SEGREDO, saida.getvalue())


if __name__ == "__main__":
    unittest.main()
