import contextlib
import json
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import voz_da_openai
from complemento.test_custos_por_anotar import sem_onde_anotar, tentar_de_novo
from complemento.test_envio import FIM, ID, chats, pedido
from complemento.test_envio_imagem import FOTOS, FRASE, juiz_que_prefere, so_a_imagem
from complemento.test_envio_retomada import TRES_FRASES
from complemento.test_imagens_de_mentira import png_de
from complemento.test_teto_do_mes import DIA_20, EnvioNoTetoDoMes, esperando_o_teto, teto_de

SEIS_FRASES = tuple("%s : They saw the %s" % (palavra, palavra) for palavra in ("bicycle", "knife", "sunset", "window", "bridge", "horse"))
NENHUMA_FOTO = {}
SO_GERADA, FOTO_REAL = "2", "1"


@contextlib.contextmanager
def custo_travado(conexao, job_id=ID):
    pasta = os.path.join(conexao.pasta, "custos", job_id)
    arquivo = os.path.join(pasta, "costs.jsonl")
    os.makedirs(pasta, exist_ok=True)
    with open(arquivo, "a", encoding="utf-8"):
        pass
    os.chmod(arquivo, 0o444)
    try:
        yield
    finally:
        os.chmod(arquivo, 0o644)


def fim_ou_teto(estado):
    return esperando_o_teto(estado) or estado["status"] in FIM


def gasto(conexao):
    return teto_de(conexao)[1]["spentUsd"]


def imagens_das_notas(conexao):
    return [dados for nota in conexao.conexao.colecao.gravadas for dados in so_a_imagem(nota["midia"]).values()]


def tipos_anotados(conexao):
    return sorted(registro["type"] for registro in conexao.conexao.fila.registros_de_custo(ID))


class AImagemPagaQuandoOCustoNaoPodeSerAnotado(unittest.TestCase):
    def enviar(self, origem, fotos, travado):
        corpo = dict(pedido(ID, FRASE), imageSource=origem)
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTetoDoMes(pasta) as conexao:
            conexao.openverse.fotos = fotos
            conexao.openai.juiz = juiz_que_prefere(1)
            with custo_travado(conexao) if travado else contextlib.nullcontext():
                conexao.criar(corpo)
                conexao.esperar(ID)
                durante = gasto(conexao)
            pagas = len(conexao.openai.imagens), len(conexao.openai.juizes), len(conexao.openai.triagens)
            return imagens_das_notas(conexao), pagas, [durante, gasto(conexao), gasto(conexao)], tipos_anotados(conexao)

    def conferir_que_e_igual_ao_envio_sadio(self, origem, fotos, imagem, pagas):
        sadio, travado = self.enviar(origem, fotos, travado=False), self.enviar(origem, fotos, travado=True)
        self.assertEqual(sadio[:2], ([imagem], pagas))
        self.assertGreater(sadio[2][0], 0)
        self.assertEqual(travado, sadio)

    def test_a_imagem_gerada_entra_no_cartao_e_o_teto_ve_a_triagem_e_a_geracao(self):
        self.conferir_que_e_igual_ao_envio_sadio(SO_GERADA, FOTOS, png_de("gerada"), (1, 0, 1))

    def test_no_modo_padrao_sem_foto_a_imagem_gerada_tambem_entra_e_conta(self):
        self.conferir_que_e_igual_ao_envio_sadio(FOTO_REAL, NENHUMA_FOTO, png_de("gerada"), (1, 0, 0))

    def test_a_foto_que_o_juiz_pago_escolheu_entra_no_cartao_e_o_juiz_conta(self):
        self.conferir_que_e_igual_ao_envio_sadio(FOTO_REAL, FOTOS, png_de("foto-b"), (0, 1, 0))

    def test_sem_a_pasta_dos_custos_a_imagem_gerada_tambem_entra_no_cartao(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTetoDoMes(pasta) as conexao:
            with sem_onde_anotar(conexao, ID):
                conexao.criar(pedido(ID, FRASE))
                conexao.esperar(ID)
                durante = gasto(conexao)
            entraram, depois, anotados = imagens_das_notas(conexao), gasto(conexao), tipos_anotados(conexao)
        self.assertEqual((entraram, depois, anotados), ([png_de("gerada")], durante, ["image", "image_pipeline", "tokens"]))

    def test_o_gasto_da_imagem_que_nao_foi_anotado_segura_o_envio_no_teto(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTetoDoMes(pasta, teto=0.1) as conexao:
            with custo_travado(conexao):
                conexao.criar(dict(pedido(ID, *SEIS_FRASES), imageSource=SO_GERADA))
                parado = conexao.esperar(ID, fim_ou_teto)
                pagos = len(chats(conexao.openai)), len(conexao.openai.imagens)
                entraram = imagens_das_notas(conexao)
        self.assertEqual((esperando_o_teto(parado), pagos, entraram), (True, (2, 2), [png_de("gerada")] * 2))

    def test_o_custo_que_trava_no_meio_da_imagem_nao_a_conta_duas_vezes(self):
        da_imagem = {"date": "2026-10-12", "type": "image", "source": "dalle", "cost_usd": 0.05, "keyword": "1-0"}
        do_pipeline = {"date": "2026-10-12", "type": "image_pipeline", "final_source": "gerada", "actual_cost_usd": 0.05, "keyword": "1-0"}
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTetoDoMes(pasta) as conexao:
            conexao.conexao.teto.hoje = lambda: DIA_20
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID)
            custos_do_envio = os.path.join(pasta, "custos", ID)
            with open(os.path.join(custos_do_envio, "costs.jsonl"), "w", encoding="utf-8") as arquivo:
                arquivo.write(json.dumps(da_imagem) + "\n")
            with custo_travado(conexao):
                conexao.conexao.ia.por_anotar.guardar(custos_do_envio, do_pipeline)
                travado = gasto(conexao)
            self.assertEqual((travado, gasto(conexao)), (0.05, 0.05))


class AVozDeReservaPagaQuandoOCustoNaoPodeSerAnotado(unittest.TestCase):
    def enviar(self, travado, tentativas=0):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTetoDoMes(pasta) as conexao:
            conexao.voz.recusar("com", 400)
            with custo_travado(conexao) if travado else contextlib.nullcontext():
                conexao.criar(pedido(ID, *TRES_FRASES))
                estado = conexao.esperar(ID)
                for _ in range(tentativas):
                    estado = tentar_de_novo(conexao, ID)
                durante = gasto(conexao)
            pagos = len(chats(conexao.openai)), len(conexao.openai.falas)
            return estado["status"], len(conexao.conexao.colecao.gravadas), pagos, [durante, gasto(conexao)], tipos_anotados(conexao)

    def test_tres_frases_e_quatro_tentar_de_novo_pagam_tres_vozes_e_o_teto_ve_as_tres(self):
        sadio, travado = self.enviar(travado=False), self.enviar(travado=True, tentativas=4)
        self.assertEqual(sadio[:3], ("completed", 3, (3, 3)))
        self.assertEqual(sadio[4].count("tts"), 3)
        self.assertEqual(travado, sadio)

    def test_a_fala_que_passou_do_prazo_conta_no_teto_e_o_cartao_falha_pelo_google(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTetoDoMes(pasta) as conexao, mock.patch.object(voz_da_openai, "TEMPO_DA_FALA_DO_CARTAO", 0.2):
            conexao.voz.recusar("com", 400)
            conexao.openai.demora_da_fala = 1
            with custo_travado(conexao):
                conexao.criar(pedido(ID, FRASE))
                estado = conexao.esperar(ID)
            gasto(conexao)
            anotados = tipos_anotados(conexao)
        self.assertEqual((estado["lastError"], anotados), ("tts_rejected", ["tokens", "tts"]))


class OGuardadoAtravessaOFechamentoDoAnki(unittest.TestCase):
    def fechar_com_o_custo_travado(self, pasta):
        with EnvioNoTetoDoMes(pasta) as conexao, custo_travado(conexao):
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID)
            return gasto(conexao)

    def test_o_gasto_guardado_continua_no_teto_depois_de_fechar_e_e_anotado_uma_vez_so(self):
        with tempfile.TemporaryDirectory() as pasta:
            antes = self.fechar_com_o_custo_travado(pasta)
            with EnvioNoTetoDoMes(pasta) as conexao, custo_travado(conexao):
                reaberto = gasto(conexao)
            with EnvioNoTetoDoMes(pasta) as conexao:
                destravado, anotados = gasto(conexao), tipos_anotados(conexao)
            with EnvioNoTetoDoMes(pasta) as conexao:
                por_fim = gasto(conexao), tipos_anotados(conexao)
        self.assertGreater(antes, 0)
        self.assertEqual((reaberto, destravado, anotados), (antes, antes, ["image", "image_pipeline", "tokens"]))
        self.assertEqual(por_fim, (antes, anotados))

    def test_o_arquivo_do_guardado_estragado_nao_impede_a_conexao_de_abrir(self):
        for estragado in ("{", "[]x", "{}", '[1, {"pasta": 3}]'):
            with self.subTest(estragado), tempfile.TemporaryDirectory() as pasta:
                with open(os.path.join(pasta, "custos-por-anotar.json"), "w", encoding="utf-8") as arquivo:
                    arquivo.write(estragado)
                with EnvioNoTetoDoMes(pasta) as conexao:
                    self.assertEqual(gasto(conexao), 0)

    def test_sem_poder_guardar_no_disco_o_gasto_segue_contado_enquanto_o_anki_esta_aberto(self):
        with tempfile.TemporaryDirectory() as pasta:
            os.mkdir(os.path.join(pasta, "custos-por-anotar.json.novo"))
            self.assertGreater(self.fechar_com_o_custo_travado(pasta), 0)


if __name__ == "__main__":
    unittest.main()
