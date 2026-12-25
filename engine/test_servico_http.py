import io
import logging
import os
import traceback
import unittest
from unittest import mock

import provedores
import servico_http
from test_servico_de_mentira import Crua, ServicoComContrato, ServicoDeMentira, pronto, recusa

SEGREDO = "credencial-inventada-000"
CARTAO = "1b4e28ba-2fa1-5d2e-883f-0016d3cca427"
DADOS = {"cartao": CARTAO, "frase": "She gave up smoking", "termo": "gave up", "contexto": None, "idioma": "en", "nivel": "iniciante", "explicacao": "pt"}
VOLTA = "2026-01-02T03:00:00.000Z"

RECUSAS_DO_CONTRATO = (
    (400, "pedido_invalido", "service_request_rejected"),
    (401, "sem_credencial", "service_credential_rejected"),
    (409, "cartao_em_andamento", "service_card_in_progress"),
    (409, "cartao_sem_texto", "service_card_without_text"),
    (409, "cartao_de_outro_pedido", "service_card_mismatch"),
    (429, "pedidos_do_cartao_acabaram", "service_card_requests_exhausted"),
    (429, "dia_da_pessoa_acabou", "service_person_day_limit"),
    (429, "tentativas_do_dia_acabaram", "service_person_attempts_limit"),
    (429, "rede_cheia", "service_network_day_limit"),
    (503, "servico_cheio", "service_full"),
    (503, "fornecedor_fora", "service_provider_down"),
    (503, "texto_nao_saiu", "service_no_text"),
    (503, "imagem_nao_saiu", "service_no_image"),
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

    def test_um_papel_que_o_servico_nao_faz_e_recusado_sem_pedido(self):
        with ServicoDeMentira() as servico:
            with self.assertRaises(provedores.ErroDoProvedor) as recusado:
                provedores.texto(cred(servico.base), "You write Anki flashcards", "gave up : She gave up")
        self.assertEqual((recusado.exception.codigo, servico.pedidos), ("service_request_rejected", []))

    def test_sem_endereco_o_servico_esta_desligado(self):
        with self.assertRaises(provedores.ErroDoProvedor) as recusado:
            provedores.texto(cred(None), servico_http.TEXTO_DO_CARTAO, DADOS)
        self.assertEqual(recusado.exception.codigo, "service_off")

    def test_um_endereco_sem_tls_nao_recebe_a_credencial_nem_pelo_proxy_da_maquina(self):
        def codigo(pedir):
            try:
                pedir()
            except provedores.ErroDoProvedor as recusado:
                return recusado.codigo

        codigos = []
        with ServicoDeMentira(*[pronto()] * 9) as proxy, mock.patch.dict(os.environ, {"http_proxy": proxy.base, "no_proxy": ""}):
            for base in ("http://servico.invalid", "http://127.0.0.1.servico.invalid", "http://127.0.0.1@servico.invalid"):
                codigos.append(codigo(lambda: provedores.texto(cred(base), servico_http.TEXTO_DO_CARTAO, DADOS)))
                codigos.append(codigo(lambda: servico_http.criar_credencial(SEGREDO, base)))
                codigos.append(codigo(lambda: servico_http.revogar_credencial(SEGREDO, base)))
        self.assertEqual([pedido["autorizacao"] for pedido in proxy.pedidos], [])
        self.assertEqual(codigos, ["service_off"] * 9)

    def test_o_endereco_https_recebe_o_pedido(self):
        resposta = servico_http.Resposta(200, {"texto": "oi"}, None)
        with mock.patch.object(servico_http, "_buscar", return_value=resposta) as buscar:
            self.assertEqual(provedores.texto(cred("https://servico.invalid"), servico_http.TEXTO_DO_CARTAO, DADOS), ("oi", {}))
        self.assertEqual(buscar.call_args[0][0].full_url, "https://servico.invalid/cartoes/texto")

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

    def test_o_texto_e_a_imagem_esperam_mais_que_os_30_segundos_da_openai_no_servico(self):
        prazos = []

        def anotar(_pedido, tempo):
            prazos.append(tempo)
            return servico_http.Resposta(200, {"texto": "oi", "imagem": "data:image/jpeg;base64,/9j/4AAQ"}, None)

        with mock.patch.object(servico_http, "_buscar", anotar):
            provedores.texto(cred("https://servico.invalid"), servico_http.TEXTO_DO_CARTAO, DADOS)
            provedores.imagem(cred("https://servico.invalid"), "a cat", None)
        self.assertEqual(len(prazos), 2)
        self.assertGreater(min(prazos), 30)

    def test_o_texto_ou_a_imagem_numa_resposta_de_erro_nao_viram_cartao(self):
        erro, _ = self.recusado((500, {"texto": "oi"}))
        self.assertEqual((erro.codigo, erro.status), ("service_unreachable", 500))
        with ServicoDeMentira((500, {"imagem": "data:image/jpeg;base64,/9j/4AAQ"})) as servico:
            with self.assertRaises(provedores.ErroDoProvedor) as recusado:
                provedores.imagem(cred(servico.base), "a cat", None)
        self.assertEqual((recusado.exception.codigo, recusado.exception.status), ("service_unreachable", 500))

    def test_o_redirecionamento_nao_leva_a_credencial_a_outro_endereco(self):
        with ServicoDeMentira(pronto()) as outro:
            for status in (301, 302, 303, 307, 308):
                with self.subTest(status):
                    erro, _ = self.recusado((status, {}, {"Location": outro.base + "/cartoes/texto"}))
                    self.assertEqual(erro.codigo, "service_unreachable")
        self.assertEqual(outro.pedidos, [])


class PeloContrato(unittest.TestCase):
    def setUp(self):
        self.servico = ServicoComContrato("primeiro", "segundo", "terceiro", "quarto")
        self.servico.__enter__()
        self.addCleanup(self.servico.__exit__)
        self.credencial = servico_http.criar_credencial(self.servico.conta, self.servico.base)

    def texto(self, **campos):
        return servico_http.texto(cred(self.servico.base, self.credencial), dict(DADOS, **campos), 5)

    def imagem(self, cena="a person closing a cigarette box", cartao=CARTAO):
        return servico_http.imagem(dict(cred(self.servico.base, self.credencial), cartao=cartao), cena)

    def codigo(self, pedir, *argumentos, **campos):
        with self.assertRaises(provedores.ErroDoProvedor) as recusado:
            pedir(*argumentos, **campos)
        return recusado.exception.codigo, recusado.exception.campo


class OTextoPeloContrato(PeloContrato):
    def test_refazer_com_a_correcao_vale_ate_o_terceiro_pedido_e_nao_conta_outro_cartao(self):
        self.assertEqual(self.texto(), ("primeiro", {"restam": 4}))
        self.assertEqual(self.texto(correcao=servico_http.TERMO_ERRADO), ("segundo", {"restam": 4}))
        self.assertEqual(self.texto(correcao=servico_http.FRASE_ALTERADA), ("terceiro", {"restam": 4}))
        self.assertEqual(self.codigo(self.texto), ("service_card_requests_exhausted", None))

    def test_o_mesmo_cartao_com_outra_frase_e_recusado(self):
        self.texto()
        self.assertEqual(self.codigo(self.texto, frase="She gave up"), ("service_card_mismatch", None))

    def test_a_correcao_que_o_contrato_nao_aceita_volta_com_o_campo(self):
        for campos in ({"idioma": "ru", "correcao": "termo_errado"}, {"termo_secundario": True, "correcao": "frase_alterada"}, {"correcao": "outra"}):
            with self.subTest(campos):
                self.assertEqual(self.codigo(self.texto, **campos), ("service_request_rejected", "correcao"))


class AImagem(PeloContrato):
    def test_a_imagem_vem_no_formato_dos_outros_provedores_e_so_leva_o_cartao_e_a_cena(self):
        self.texto()
        self.assertEqual(self.imagem(), ({"b64_json": "/9j/4AAQ"}, {}))
        ultimo = self.servico.pedidos[-1]
        self.assertEqual((ultimo["caminho"], ultimo["corpo"]), ("/cartoes/imagem", {"cartao": CARTAO, "cena": "a person closing a cigarette box"}))

    def test_o_mesmo_cartao_aceita_outra_cena_ate_o_terceiro_pedido(self):
        self.texto()
        cenas = ["a closed cigarette box", "a person outdoors", "a broken cigarette"]
        for cena in cenas:
            self.assertEqual(self.imagem(cena), ({"b64_json": "/9j/4AAQ"}, {}))
        self.assertEqual(self.codigo(self.imagem, "a fourth scene"), ("service_card_requests_exhausted", None))
        enviados = [pedido["corpo"] for pedido in self.servico.pedidos if pedido["caminho"] == "/cartoes/imagem"]
        self.assertEqual(enviados[:3], [{"cartao": CARTAO, "cena": cena} for cena in cenas])

    def test_sem_o_texto_do_cartao_ou_com_a_cena_longa_ela_e_recusada(self):
        self.assertEqual(self.codigo(self.imagem), ("service_card_without_text", None))
        self.assertEqual(self.codigo(self.imagem, "x" * 301), ("service_request_rejected", "cena"))

    def test_a_resposta_sem_uma_imagem_embutida_nao_serve(self):
        for imagem in (None, 7, "", "https://exemplo.invalid/a.jpg", "data:image/jpeg;base64,", "data:image/jpeg;base64,/9j/@4AAQ", "data:text/html;base64,AAAA"):
            with self.subTest(imagem), ServicoDeMentira((200, {"imagem": imagem})) as servico:
                self.assertEqual(self.codigo(servico_http.imagem, dict(cred(servico.base), cartao=CARTAO), "a cat"), ("service_unreachable", None))


class ACredencial(PeloContrato):
    def test_ela_nasce_do_token_da_conta_e_o_token_so_vai_no_cabecalho(self):
        self.assertEqual(self.credencial, self.servico.credenciais[0])
        self.assertEqual(self.servico.pedidos, [{
            "metodo": "POST", "caminho": "/credencial", "autorizacao": "Bearer " + self.servico.conta, "corpo": None}])

    def test_revogar_com_ela_desliga_so_ela_e_com_o_token_da_conta_desliga_todas(self):
        outra = servico_http.criar_credencial(self.servico.conta, self.servico.base)
        servico_http.revogar_credencial(self.credencial, self.servico.base)
        self.assertEqual(self.servico.credenciais, [outra])
        self.assertEqual(self.codigo(self.texto), ("service_credential_rejected", None))
        servico_http.revogar_credencial(self.servico.conta, self.servico.base)
        self.assertEqual(self.servico.credenciais, [])

    def test_o_token_recusado_ou_a_resposta_sem_credencial_nao_viram_credencial(self):
        self.assertEqual(self.codigo(servico_http.criar_credencial, "outro-token", self.servico.base), ("service_credential_rejected", None))
        for resposta in ((201, {}), (201, {"credencial": 7}), (201, {"credencial": "pm_\nX: 1"}), (200, {"credencial": "pm_0"})):
            with self.subTest(resposta), ServicoDeMentira(resposta) as servico:
                self.assertEqual(self.codigo(servico_http.criar_credencial, "token", servico.base), ("service_unreachable", None))

    def test_so_o_204_vale_como_revogada(self):
        for resposta, codigo in (((200, {}), "service_unreachable"), (recusa(401, "sem_credencial"), "service_credential_rejected"), (recusa(503, "desligado"), "service_off")):
            with self.subTest(codigo), ServicoDeMentira(resposta) as servico:
                self.assertEqual(self.codigo(servico_http.revogar_credencial, SEGREDO, servico.base), (codigo, None))

    def test_sem_endereco_criar_e_revogar_respondem_desligado(self):
        self.assertEqual(self.codigo(servico_http.criar_credencial, "token"), ("service_off", None))
        self.assertEqual(self.codigo(servico_http.revogar_credencial, SEGREDO), ("service_off", None))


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
        for pedir in (servico_http.criar_credencial, servico_http.revogar_credencial):
            with ServicoDeMentira((401, {"erro": SEGREDO, "credencial": SEGREDO})) as servico, self.assertRaises(provedores.ErroDoProvedor) as recusado:
                pedir(SEGREDO, servico.base)
            logging.getLogger("perpetualminer.motor").error("falhou: %r", recusado.exception, exc_info=recusado.exception)
        self.assertIn("falhou: service_credential_rejected", saida.getvalue())
        self.assertNotIn(SEGREDO, saida.getvalue())


if __name__ == "__main__":
    unittest.main()
