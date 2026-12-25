import io
import logging
import os
import re
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import empacotar
from complemento.credencial_do_servico import CredencialDoServico
from complemento.motor import config_loader, estilos, generate_cards, parser, provedores, servico_http
from complemento.motor.test_servico_de_mentira import ServicoComContrato, ServicoDeMentira, pronto, recusa
from complemento.motor_do_cartao import Cartao
from complemento.pagador_do_servico import PagadorDoServico, identificador_do_cartao

SEGREDO = "credencial-inventada-000"
ENVIO, OUTRO_ENVIO = "0f8fad5b-d9cb-469f-a165-70867728950e", "7c9e6679-7425-40de-944b-e07fc1f90ae7"
LINHA = "gave up : She gave up smoking [Context: The Office - S01E01]"
RESPOSTA = "Front: She *gave up* smoking\n\nBack:\n**gave up** - /ɡeɪv ʌp/\nDefinition: parou de fazer algo"
COM_OUTRO_TERMO = RESPOSTA.replace("**gave up**", "**gave**")
COM_A_FRASE_MUDADA = RESPOSTA.replace("She *gave up* smoking", "He *gave up* smoking")
COM_FRASE_NOVA = "Front: *Smoking* is bad for you\n\nBack:\n**smoking** - /ˈsmoʊkɪŋ/\nDefinition: fumar"
UUID_DO_CONTRATO = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")


class PeloPagador(unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.pasta = pasta.name
        self.credencial = CredencialDoServico(self.pasta)
        self.credencial.guardar(SEGREDO)
        registrado = mock.patch.dict(provedores.ADAPTADORES, {"servico": servico_http})
        registrado.start()
        self.addCleanup(registrado.stop)
        self.motor = SimpleNamespace(generate_cards=generate_cards, provedores=provedores, servico_http=servico_http)

    def cartao(self, linha=LINHA, lang="en", posicao=0, envio=ENVIO):
        config = config_loader.base_config()
        config["estilo"] = estilos.estilo(lang)
        config["estilo"]["prompt"] = os.path.join(os.path.dirname(generate_cards.__file__), config["estilo"]["prompt"])
        config["paths"]["output_dir"] = os.path.join(self.pasta, "textos")
        cartao = Cartao("1760000000000-%d" % posicao, "guid", linha, {"lang": lang}, config, envio)
        return cartao, parser.get_card_jobs(parser.parse_line(config["estilo"]["entrada"], linha))[posicao]

    def escrever(self, servico, **qual):
        cartao, trabalho = self.cartao(**qual)
        pedir = PagadorDoServico(self.motor, self.credencial, servico.base).pedido_do_texto(cartao, trabalho)
        return generate_cards.escrever(trabalho, cartao.config, pedir, cartao.id)

    def textos(self):
        pasta = os.path.join(self.pasta, "textos")
        return os.listdir(pasta) if os.path.isdir(pasta) else []


class OCartaoPeloServico(PeloPagador):
    def test_o_texto_do_servico_vira_o_cartao(self):
        with ServicoDeMentira(pronto(RESPOSTA)) as servico:
            self.assertIsNone(self.escrever(servico))
        self.assertEqual(self.textos(), ["1760000000000-0.txt"])
        corpo = servico.pedidos[0]["corpo"]
        self.assertRegex(corpo.pop("cartao"), UUID_DO_CONTRATO)
        self.assertEqual(corpo, {
            "frase": "She gave up smoking", "termo": "gave up", "contexto": "The Office - S01E01", "idioma": "en", "nivel": "iniciante", "explicacao": "pt"})

    def test_a_frase_russa_sem_contexto_vai_inteira_e_sem_o_campo(self):
        with ServicoDeMentira(recusa(503, "servico_cheio")) as servico:
            self.escrever(servico, linha="Я не мальчик!", lang="ru")
        corpo = servico.pedidos[0]["corpo"]
        self.assertEqual((corpo["frase"], corpo["idioma"], "contexto" in corpo), ("Я не мальчик!", "ru", False))

    def test_o_mesmo_cartao_repete_o_identificador_mesmo_depois_de_o_anki_reabrir(self):
        with ServicoDeMentira(recusa(503, "fornecedor_fora"), pronto(RESPOSTA)) as servico:
            self.assertEqual(self.escrever(servico), "service_provider_down")
            self.credencial = CredencialDoServico(self.pasta)
            self.assertIsNone(self.escrever(servico))
        self.assertEqual(servico.pedidos[0], servico.pedidos[1])

    def test_outro_cartao_da_frase_e_outro_envio_tem_outro_identificador(self):
        linha = "gave up | smoking : She gave up smoking"
        cartoes = [self.cartao(linha)[0], self.cartao(linha, posicao=1)[0], self.cartao(linha, envio=OUTRO_ENVIO)[0]]
        self.assertEqual(len({identificador_do_cartao(cartao) for cartao in cartoes}), 3)


class OContratoDoServico(PeloPagador):
    def pelo_contrato(self, *textos, **qual):
        servico = ServicoComContrato(*textos)
        servico.credenciais.append(SEGREDO)
        with servico:
            falha = self.escrever(servico, **qual)
        return falha, [pedido["corpo"] for pedido in servico.pedidos], servico.contados

    def test_o_cartao_que_o_motor_recusa_e_refeito_com_o_motivo_e_conta_um_so(self):
        for errado, correcao in ((COM_OUTRO_TERMO, "termo_errado"), (COM_A_FRASE_MUDADA, "frase_alterada")):
            with self.subTest(correcao), tempfile.TemporaryDirectory() as self.pasta:
                falha, corpos, contados = self.pelo_contrato(errado, RESPOSTA)
                self.assertEqual((falha, contados, len(self.textos())), (None, 1, 1))
                self.assertEqual(corpos[1], dict(corpos[0], correcao=correcao))
                self.assertNotIn("correcao", corpos[0])

    def test_o_segundo_termo_da_frase_pede_frase_nova_e_corrige_so_o_termo(self):
        falha, corpos, _ = self.pelo_contrato(COM_FRASE_NOVA.replace("**smoking**", "**smoke**"), COM_FRASE_NOVA, linha="gave up | smoking : She gave up smoking", posicao=1)
        self.assertIsNone(falha)
        self.assertEqual([(c["termo"], c["frase"], c["termo_secundario"], c.get("correcao")) for c in corpos], [
            ("smoking", "She gave up smoking", True, None), ("smoking", "She gave up smoking", True, "termo_errado")])

    def test_o_cartao_russo_e_aceito_pelo_contrato_e_nao_pede_correcao(self):
        falha, corpos, _ = self.pelo_contrato("sorry, i cannot assist", linha="Я не мальчик!", lang="ru")
        self.assertEqual((falha, len(corpos)), ("invalid_card", 1))


class SemOutroPagador(PeloPagador):
    def test_cada_recusa_para_o_cartao_com_o_motivo_e_um_pedido_so(self):
        for status, erro, codigo in (
            (401, "sem_credencial", "service_credential_rejected"),
            (429, "dia_da_pessoa_acabou", "service_person_day_limit"),
            (503, "servico_cheio", "service_full"),
            (503, "desligado", "service_off"),
        ):
            with self.subTest(erro), ServicoDeMentira(recusa(status, erro)) as servico, mock.patch.object(provedores.openai_http, "texto") as pela_openai:
                self.assertEqual(self.escrever(servico), codigo)
                self.assertEqual((len(servico.pedidos), pela_openai.called, self.textos()), (1, False, []))

    def test_apagar_a_credencial_para_o_proximo_pedido_antes_da_rede(self):
        with ServicoDeMentira(pronto(RESPOSTA)) as servico, mock.patch.object(provedores.openai_http, "texto") as pela_openai:
            cartao, trabalho = self.cartao()
            pedir = PagadorDoServico(self.motor, self.credencial, servico.base).pedido_do_texto(cartao, trabalho)
            self.credencial.apagar()
            self.assertEqual(generate_cards.escrever(trabalho, cartao.config, pedir, cartao.id), "service_no_credential")
        self.assertEqual((servico.pedidos, pela_openai.called), ([], False))

    def test_a_credencial_recusada_nao_aparece_no_log_do_motor(self):
        saida = io.StringIO()
        ouvinte, raiz = logging.StreamHandler(saida), logging.getLogger()
        nivel = raiz.level
        raiz.addHandler(ouvinte)
        raiz.setLevel(logging.DEBUG)
        self.addCleanup(raiz.setLevel, nivel)
        self.addCleanup(raiz.removeHandler, ouvinte)
        with mock.patch.object(generate_cards.LOGGER, "propagate", True), ServicoDeMentira((401, {"erro": "sem_credencial", "detalhe": SEGREDO})) as servico:
            self.escrever(servico)
        self.assertIn("service_credential_rejected", saida.getvalue())
        self.assertNotIn(SEGREDO, saida.getvalue())


class DesligadoHoje(unittest.TestCase):
    NOVOS = ("servico_http", "credencial_do_servico", "pagador_do_servico")

    def test_o_servico_nao_tem_endereco_nem_esta_entre_os_provedores(self):
        self.assertIsNone(servico_http.SERVICO_BASE)
        self.assertNotIn("servico", provedores.ADAPTADORES)

    def test_nenhum_codigo_que_o_anki_roda_importa_os_arquivos_do_servico(self):
        chamam = []
        for relativo in empacotar.arquivos_do_pacote():
            nome = os.path.splitext(os.path.basename(relativo))[0]
            if relativo.endswith(".py") and nome not in self.NOVOS:
                with open(empacotar.origem(relativo), encoding="utf-8") as arquivo:
                    codigo = arquivo.read()
                chamam += [relativo for novo in self.NOVOS if novo in codigo]
        self.assertEqual(chamam, [])


if __name__ == "__main__":
    unittest.main()
