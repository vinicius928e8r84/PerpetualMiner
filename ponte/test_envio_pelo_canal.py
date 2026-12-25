import contextlib
import json
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import no_anki
from complemento.servicos_de_fora import ServicosDeFora
from complemento.test_anki_de_mentira import AnkiComColecaoDeMentira
from complemento.test_envio import CHAVE, ID, EnvioNoTeste, pedido
from complemento.test_firestore_de_mentira import FirestoreDeMentira
from complemento.test_imagens_de_mentira import OpenverseDeMentira
from complemento.test_openai_de_mentira import OpenAIDeMentira
from complemento.test_pareamento_de_mentira import preparar_o_pareamento, semear
from complemento.test_voz_de_mentira import VozDeMentira
from ponte import processo
from ponte.test_envio_na_ponte import FOTOS, FRASES, gastos, todos_prontos
from ponte.test_gravar_com_o_anki_de_verdade import BARALHO, ComOAnkiDeVerdade, precisa_do_anki
from ponte.test_ponte_com_canal import PerfisDeMentira, ligar_o_anki, ponte_no_ar

SEM_GASTO = (0, 0, 0, 0)


class PonteInteira:
    pedir, criar, estado, esperar = EnvioNoTeste.pedir, EnvioNoTeste.criar, EnvioNoTeste.estado, EnvioNoTeste.esperar

    def __init__(self, ponte, servicos):
        self.conexao, self.canal, self.colecao = ponte.conexao, ponte.canal, ponte.colecao
        self.openai, self.openverse, self.voz, _ = servicos
        self.tela = preparar_o_pareamento(self.conexao.pareamento, True, {})


def _semear_a_pasta(pasta):
    raiz = os.path.join(pasta, "user_files")
    os.makedirs(os.path.join(raiz, "chaves"), mode=0o700, exist_ok=True)
    semear(os.path.join(raiz, "pareamento.json"))
    with open(os.path.join(raiz, "chaves", "openai.json"), "w", encoding="utf-8") as arquivo:
        json.dump({"chave": CHAVE, "conta": "", "versao": 1, "em": 1, "naoEnviada": True}, arquivo)


@contextlib.contextmanager
def ponte_que_envia(pasta, perfis, leitor):
    _semear_a_pasta(pasta)
    with OpenAIDeMentira() as openai, OpenverseDeMentira(FOTOS) as openverse, VozDeMentira() as voz, FirestoreDeMentira() as firestore:
        fora = ServicosDeFora(openai=openai.base, openverse=openverse.base, voz=voz.base, firestore=firestore.base)
        with mock.patch.object(processo, "ServicosDeFora", lambda: fora), ponte_no_ar(pasta, perfis, leitor) as ponte:
            yield PonteInteira(ponte, (openai, openverse, voz, firestore))


class OEnvioInteiroPelaPonte(unittest.TestCase):
    def test_o_envio_feito_com_o_anki_fechado_entra_quando_ele_abre_mesmo_com_a_ponte_reiniciada(self):
        anki = AnkiComColecaoDeMentira({"baralhos": [{"nome": "Inglês"}]}, ("Ana",), "Ana")
        self.addCleanup(anki.encerrar)
        with tempfile.TemporaryDirectory() as pasta:
            with ponte_que_envia(pasta, PerfisDeMentira(("Ana",)), lambda *_: no_anki.ColecaoDoAnki(anki)) as ponte:
                ponte.criar(pedido(ID, *FRASES))
                ponte.esperar(ID, todos_prontos)
                self.assertEqual(anki.col.notas_gravadas(), [])
            with ponte_que_envia(pasta, PerfisDeMentira(("Ana",)), lambda *_: no_anki.ColecaoDoAnki(anki)) as ponte:
                _, lado = ligar_o_anki(anki, pasta)
                self.addCleanup(lado.parar)
                estado = ponte.esperar(ID)
                self.assertEqual(gastos(ponte), SEM_GASTO)
        self.assertEqual((estado["status"], [c["status"] for c in estado["cards"].values()]), ("completed", ["added", "added"]))
        self.assertEqual(len(anki.col.notas_gravadas()), 2)


@precisa_do_anki
class OEnvioInteiroComOAnkiDeVerdade(ComOAnkiDeVerdade):
    def no_ar(self, perfis, leitor):
        return ponte_que_envia(self.pasta, perfis, leitor)

    def test_texto_audio_e_imagem_feitos_com_o_anki_fechado_viram_um_cartao_no_anki_de_verdade(self):
        self.ponte.criar(pedido(ID, FRASES[0], baralho=BARALHO))
        self.ponte.esperar(ID, todos_prontos)
        antes = gastos(self.ponte)
        anki = self.ligar()
        estado = self.ponte.esperar(ID, limite=60)
        self.fechar(anki)
        self.assertEqual((estado["status"], gastos(self.ponte)), ("completed", antes))
        midia = os.listdir(os.path.join(self.pasta, "collection.media"))
        self.assertEqual(sorted(os.path.splitext(nome)[1] for nome in midia), [".mp3", ".mp3", ".png"])


if __name__ == "__main__":
    unittest.main()
