import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import baralhos
from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import ID, INGLES, EnvioNoTeste, pedido
from complemento.test_envio_imagem import FRASE, so_a_imagem
from complemento.test_fala_de_mentira import audio_da_openai
from complemento.test_imagens_de_mentira import png_de


class AnkiSincronizando(ColecaoEmMemoria):
    ocupado = True

    def gravar_cartao(self, *argumentos, **nomeados):
        if self.ocupado:
            raise baralhos.ColecaoIndisponivel("anki_busy")
        return super().gravar_cartao(*argumentos, **nomeados)


def do_cartao(conexao):
    pasta = os.path.join("estado", ID) + os.sep
    return sorted(nome for nome in conexao.arquivos() if nome.startswith(pasta))


def a_nota_espera(estado):
    return estado["stage"] == "wait_anki"


def em_tres_aberturas(preparar=lambda conexao: None):
    colecao, imagens, falas, guardados = AnkiSincronizando(INGLES), [], [], []
    with tempfile.TemporaryDirectory() as pasta:
        for abertura in range(3):
            colecao.ocupado = abertura < 2
            with EnvioNoTeste(pasta, colecao=colecao) as conexao:
                preparar(conexao)
                if abertura == 0:
                    conexao.criar(pedido(ID, FRASE))
                estado = conexao.esperar(ID, a_nota_espera) if colecao.ocupado else conexao.esperar(ID)
                imagens.append(len(conexao.openai.imagens))
                falas.append(len(conexao.openai.falas))
                guardados.append(do_cartao(conexao))
    assert estado["status"] == "completed", estado
    return colecao.gravadas[0]["midia"], imagens, falas, guardados


class OQueFoiPagoSobreviveAoFechamentoDoAnki(unittest.TestCase):
    def test_a_imagem_e_paga_uma_vez_em_tres_aberturas_e_sai_do_disco_com_o_cartao_gravado(self):
        midia, imagens, _, guardados = em_tres_aberturas()
        self.assertEqual(imagens, [1, 0, 0])
        self.assertEqual(list(so_a_imagem(midia).values()), [png_de("gerada")])
        self.assertIn(os.path.join("estado", ID, "1760000000000-0.png"), guardados[1])
        self.assertEqual(guardados[2], [])

    def test_a_voz_de_reserva_e_paga_uma_vez_em_tres_aberturas_e_sai_do_disco_com_o_cartao_gravado(self):
        midia, _, falas, guardados = em_tres_aberturas(lambda conexao: conexao.voz.recusar("*", 400))
        self.assertEqual(falas, [2, 0, 0])
        audios = {nome.rsplit("_", 1)[1]: dados for nome, dados in midia.items() if nome.endswith(".mp3")}
        self.assertEqual(audios, {"word.mp3": audio_da_openai("alloy", "gave up"), "phrase.mp3": audio_da_openai("alloy", "She gave up smoking")})
        self.assertIn(os.path.join("estado", ID, "1760000000000-0.falas.json"), guardados[1])
        self.assertEqual(guardados[2], [])


if __name__ == "__main__":
    unittest.main()
