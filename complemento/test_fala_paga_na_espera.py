import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import midia_paga
from complemento.test_cota_das_fotos import EnvioSemFotos, em_espera
from complemento.test_envio import ID, EnvioNoTeste, apagar_as_frases, pedido
from complemento.test_envio_imagem import FOTOS, FRASE
from complemento.test_envio_retomada import esperar_ate
from complemento.test_fala_de_mentira import audio_da_openai
from complemento.test_voz_de_reserva import CARTAO, audios_da_nota

FALAS_DA_FRASE = (audio_da_openai("alloy", "She gave up smoking"), audio_da_openai("alloy", "gave up"))


class SoComAVozDeReserva(EnvioSemFotos):
    def __init__(self, pasta, **argumentos):
        super().__init__(pasta, espera_das_fotos=300, **argumentos)
        self.voz.recusar("*", 400)

    def falas(self):
        return len(self.openai.falas)

    def do_cartao(self):
        pasta = os.path.join("estado", ID) + os.sep
        return sorted(nome[len(pasta):] for nome in self.arquivos() if nome.startswith(pasta))


def terminar_com_as_fotos_de_volta(pasta):
    os.remove(os.path.join(pasta, "cota-das-fotos.json"))
    with SoComAVozDeReserva(pasta, aceitas=None) as conexao:
        conexao.openverse.fotos = FOTOS
        estado = conexao.esperar(ID)
        custos = [c for c in conexao.conexao.fila.registros_de_custo(ID) if c.get("model") == "gpt-audio-1.5"]
        return estado["status"], conexao.falas(), audios_da_nota(conexao), len(custos), conexao.do_cartao()


class AFalaPagaSobreviveAoFechamentoDoAnki(unittest.TestCase):
    def test_fechar_e_reabrir_durante_a_espera_das_fotos_nao_pede_fala_nova(self):
        with tempfile.TemporaryDirectory() as pasta:
            with SoComAVozDeReserva(pasta) as conexao:
                conexao.criar(pedido(ID, FRASE))
                conexao.esperar(ID, em_espera)
                falas = [conexao.falas()]
            with SoComAVozDeReserva(pasta) as conexao:
                conexao.esperar(ID, em_espera)
                falas.append(conexao.falas())
            status, na_ultima, audios, custos, sobrou = terminar_com_as_fotos_de_volta(pasta)
        self.assertEqual(falas + [na_ultima], [2, 0, 0])
        self.assertEqual((status, audios, custos, sobrou), ("completed", FALAS_DA_FRASE, 2, []))

    def test_o_envio_que_a_versao_anterior_deixou_so_com_o_texto_termina_com_a_voz(self):
        with tempfile.TemporaryDirectory() as pasta:
            with SoComAVozDeReserva(pasta) as conexao:
                conexao.criar(pedido(ID, FRASE))
                conexao.esperar(ID, em_espera)
            os.remove(os.path.join(pasta, "estado", ID, CARTAO + midia_paga.FALAS))
            status, falas, audios, _, sobrou = terminar_com_as_fotos_de_volta(pasta)
        self.assertEqual((status, falas, audios, sobrou), ("completed", 2, FALAS_DA_FRASE, []))


class AFalaPagaNaoSobraNemAtrapalha(unittest.TestCase):
    def test_o_apagar_tudo_leva_a_fala_que_esperava_as_fotos(self):
        with tempfile.TemporaryDirectory() as pasta, SoComAVozDeReserva(pasta) as conexao:
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID, em_espera)
            antes = conexao.do_cartao()
            apagar_as_frases(conexao)
            depois = conexao.do_cartao()
        self.assertEqual((antes, depois), ([CARTAO + midia_paga.FALAS, CARTAO + ".txt"], []))

    def test_a_fala_que_chega_depois_do_apagar_tudo_nao_fica_no_disco(self):
        with tempfile.TemporaryDirectory() as pasta, SoComAVozDeReserva(pasta) as conexao:
            conexao.openai.dito_pela_voz = lambda texto: (apagar_as_frases(conexao), texto)[1]
            conexao.criar(pedido(ID, FRASE))
            esperar_ate(lambda: "parou, as Frases foram apagadas" in conexao.log())
            pagas, sobrou = conexao.falas(), conexao.do_cartao()
        self.assertEqual((pagas, sobrou), (2, []))

    def test_a_subida_apaga_a_fala_de_um_envio_apagado(self):
        with tempfile.TemporaryDirectory() as pasta:
            with EnvioNoTeste(pasta, trabalhando=False) as conexao:
                conexao.criar(pedido(ID, FRASE))
                apagar_as_frases(conexao)
            os.makedirs(os.path.join(pasta, "estado", ID), exist_ok=True)
            with open(os.path.join(pasta, "estado", ID, CARTAO + midia_paga.FALAS), "w", encoding="utf-8") as arquivo:
                arquivo.write("{}")
            with SoComAVozDeReserva(pasta) as conexao:
                sobrou = conexao.do_cartao()
        self.assertEqual(sobrou, [])

    def test_sem_poder_guardar_o_cartao_leva_a_voz_assim_mesmo(self):
        with tempfile.TemporaryDirectory() as pasta, SoComAVozDeReserva(pasta, aceitas=None) as conexao:
            conexao.openverse.fotos = FOTOS
            with mock.patch.object(midia_paga, "gravar_json", side_effect=OSError(28, "No space left on device")):
                conexao.criar(pedido(ID, FRASE))
                estado = conexao.esperar(ID)
            audios, log = audios_da_nota(conexao), conexao.log()
        self.assertEqual((estado["status"], audios), ("completed", FALAS_DA_FRASE))
        self.assertIn("não deu para guardar o que foi pago do Cartão " + CARTAO, log)

    def test_a_fala_presa_no_disco_nao_derruba_o_envio_cujo_cartao_ja_esta_no_anki(self):
        with tempfile.TemporaryDirectory() as pasta, SoComAVozDeReserva(pasta, aceitas=None) as conexao:
            conexao.openverse.fotos = FOTOS
            with mock.patch.object(midia_paga, "apagar", side_effect=PermissionError(13, "Permission denied")):
                conexao.criar(pedido(ID, FRASE))
                estado = conexao.esperar(ID)
            log = conexao.log()
        self.assertEqual((estado["status"], estado["lastError"]), ("completed", None))
        self.assertIn("não deu para apagar o arquivo " + CARTAO + midia_paga.FALAS, log)


if __name__ == "__main__":
    unittest.main()
