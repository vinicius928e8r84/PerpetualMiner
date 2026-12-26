import os
import sys
import tempfile
import threading
import types
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    from anki.collection import Collection
except ImportError:
    Collection = None

from complemento import baralhos, no_anki
from complemento.nota_a_gravar import FrenteDoCartao, NotaAGravar
from complemento.test_anki_de_mentira import AnkiComColecaoDeMentira, ThreadPrincipalDeMentira
from complemento.test_colecao_em_memoria import DESCRICAO
from complemento.test_envio import FIM, ID, EnvioNoTeste, pedido

TRES = ("look up : They look up the word", "give in : We never give in", "run : He can run fast")
IMAGENS = "/v1/images/generations"
LIMITE_S = 60
PELO_BACKEND = ("decks", "models", "media", "new_note", "add_note", "get_note", "update_note")


class _BackendFechado:
    def __init__(self, nome, tocados):
        self._nome, self._tocados = nome, tocados

    def __getattr__(self, nome):
        self._tocados.append(self._nome)
        raise ValueError("CollectionNotOpen")

    def __call__(self, *argumentos):
        raise ValueError("CollectionNotOpen")


class ExportacaoDeMentira:
    def __init__(self, colecao):
        self.colecao, self._guardadas, self.tocados = colecao, {}, []

    def comecar(self):
        self._guardadas = {nome: getattr(self.colecao, nome) for nome in PELO_BACKEND + ("db",)}
        self.colecao.db = None
        for nome in PELO_BACKEND:
            setattr(self.colecao, nome, _BackendFechado(nome, self.tocados))

    def acabar(self):
        for nome, valor in self._guardadas.items():
            setattr(self.colecao, nome, valor)


class ExportacaoDoAnki:
    def __init__(self, colecao, destino):
        self.colecao, self._destino = colecao, destino

    def comecar(self):
        self.colecao.export_collection_package(self._destino, include_media=True, legacy=False)

    def acabar(self):
        self.colecao.reopen()


class UmaExportacaoNoMeioDoEnvio:
    def enviar_exportando(self):
        comecou = threading.Event()
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, colecao=self.adaptador) as conexao:
            responder = conexao.openai.atender

            def exportar_na_primeira_imagem(atendente):
                if atendente.path == IMAGENS and not comecou.is_set():
                    comecou.set()
                    self.exportacao.comecar()
                return responder(atendente)

            conexao.openai.atender = exportar_na_primeira_imagem
            conexao.criar(pedido(ID, *TRES))
            durante = conexao.esperar(ID, lambda estado: estado["stage"] == "wait_anki" or estado["status"] in FIM, limite=LIMITE_S)
            pagos_durante = (len(conexao.openai.chats), len(conexao.openai.imagens))
            self.exportacao.acabar()
            fim = conexao.esperar(ID, limite=LIMITE_S)
            return durante, pagos_durante, fim, (len(conexao.openai.chats), len(conexao.openai.imagens))

    def test_o_envio_espera_a_exportacao_acabar_e_termina_sem_pagar_nada_de_novo(self):
        durante, pagos_durante, fim, pagos = self.enviar_exportando()
        self.assertEqual((durante["status"], durante["stage"], pagos_durante), ("running", "wait_anki", (1, 1)))
        self.assertEqual((fim["status"], fim["lastError"], [cartao["status"] for cartao in fim["cards"].values()]), ("completed", None, ["added"] * 3))
        self.assertEqual((pagos, self.quantas_notas()), ((3, 3), 3))

    def test_durante_a_exportacao_a_leitura_diz_que_o_anki_esta_ocupado_e_depois_volta(self):
        antes = self.adaptador.nomes_dos_baralhos()
        self.exportacao.comecar()
        with self.assertRaises(baralhos.ColecaoIndisponivel) as erro:
            self.adaptador.nomes_dos_baralhos()
        self.exportacao.acabar()
        self.assertEqual((str(erro.exception), self.adaptador.nomes_dos_baralhos()), ("anki_busy", antes))


class ExportacaoComOAnkiDeMentira(UmaExportacaoNoMeioDoEnvio, unittest.TestCase):
    def setUp(self):
        self.anki = AnkiComColecaoDeMentira(DESCRICAO)
        self.addCleanup(self.anki.encerrar)
        self.adaptador = no_anki.ColecaoDoAnki(self.anki)
        self.exportacao = ExportacaoDeMentira(self.anki.col)

    def quantas_notas(self):
        return len(self.anki.col.notas_gravadas())

    def test_durante_a_exportacao_o_backend_nao_e_tocado_para_a_janela_do_anki_nao_travar(self):
        self.exportacao.comecar()
        for leitura in (self.adaptador.nomes_dos_baralhos, self.adaptador.tipos_de_nota, lambda: self.adaptador.tipo_de_nota("Básico")):
            with self.assertRaises(baralhos.ColecaoIndisponivel):
                leitura()
        self.assertEqual(self.exportacao.tocados, [])

    def test_a_exportacao_que_comeca_no_meio_da_gravacao_deixa_o_cartao_para_a_volta_seguinte(self):
        def exportar_antes_de_juntar(*_):
            self.exportacao.comecar()
            return self.anki.col.add_note()

        nota = NotaAGravar("Inglês", "Básico", {"Frente": "keep going", "Verso": "x"}, [], "guid-1", {})
        frente = FrenteDoCartao(("Frente",), "keep going", lambda valor: valor)
        juntar, self.anki.col.add_note = self.anki.col.add_note, exportar_antes_de_juntar
        with self.assertRaises(baralhos.ColecaoIndisponivel):
            self.adaptador.gravar_cartao(nota, frente)
        self.exportacao.acabar()
        self.anki.col.add_note = juntar
        self.assertEqual((self.adaptador.gravar_cartao(nota, frente), self.quantas_notas()), ("added", 1))


@unittest.skipIf(Collection is None, "a biblioteca `anki` não está instalada")
class ExportacaoComOAnkiDeVerdade(UmaExportacaoNoMeioDoEnvio, unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.colecao = Collection(os.path.join(pasta.name, "colecao.anki2"))
        self.addCleanup(self.colecao.close)
        principal = ThreadPrincipalDeMentira()
        self.addCleanup(principal.encerrar)
        perfis = types.SimpleNamespace(name="Usuário 1", profiles=lambda: ["Usuário 1"])
        self.adaptador = no_anki.ColecaoDoAnki(types.SimpleNamespace(col=self.colecao, taskman=principal, pm=perfis))
        self.exportacao = ExportacaoDoAnki(self.colecao, os.path.join(pasta.name, "copia.colpkg"))

    def quantas_notas(self):
        return self.colecao.note_count()


if __name__ == "__main__":
    unittest.main()
