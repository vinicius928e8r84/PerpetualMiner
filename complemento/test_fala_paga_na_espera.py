import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento.test_cota_das_fotos import EnvioSemFotos, em_espera
from complemento.test_envio import ID, pedido
from complemento.test_envio_imagem import FOTOS, FRASE
from complemento.test_fala_de_mentira import audio_da_openai
from complemento.test_voz_de_reserva import audios_da_nota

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


if __name__ == "__main__":
    unittest.main()
