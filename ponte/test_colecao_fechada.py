import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import baralhos
from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from ponte import arquivo_da_colecao, colecao_inventada, copia_da_colecao, copiar_sem_prender, respostas_da_leitura
from ponte.colecao_fechada import ColecaoEmUso, ColecaoFechada
from ponte.copia_da_colecao import CopiaDaColecao

DESCRICAO = {"baralhos": [
    {"nome": "Default", "notas": []},
    {"nome": "Inglês", "notas": [
        {"frente": "She <b>gave up</b> smoking", "verso": "give up", "cartoes": [{"tipo": 2, "intervalo": 30}]},
        {"frente": "They keep running", "verso": "keep running", "cartoes": [{"tipo": 0, "intervalo": 0}]},
        {"frente": "Smoking kills", "verso": "smoking", "cartoes": [{"tipo": 1, "intervalo": 1}]},
    ]},
    {"nome": "Inglês::Filmes", "notas": [{"frente": "<b>Run away</b>", "verso": "run away", "cartoes": [{"tipo": 2, "intervalo": 3}]}]},
    {"nome": "Inglês antigo", "notas": [{"frente": "Not mine", "verso": "mine", "cartoes": [{"tipo": 0, "intervalo": 0}]}]},
]}
OUTRO_PROCESSO = """
import sqlite3, sys
db = sqlite3.connect(sys.argv[1], isolation_level=None)
db.execute("pragma locking_mode=exclusive")
db.execute("begin exclusive")
print("travada", flush=True)
sys.stdin.read()
"""


def criar_o_arquivo(caminho, esquema=18):
    colecao_inventada.criar(caminho, DESCRICAO, esquema)


def respostas(colecao):
    return respostas_da_leitura.respostas(colecao, "Inglês")


class ComArquivo(unittest.TestCase):
    def setUp(self):
        self.pasta = tempfile.mkdtemp(prefix="pm ponte #100% ")
        self.addCleanup(shutil.rmtree, self.pasta, ignore_errors=True)
        self.caminho = os.path.join(self.pasta, "collection.anki2")
        self.dados = tempfile.mkdtemp(prefix="pm-ponte-dados-")
        self.addCleanup(shutil.rmtree, self.dados, ignore_errors=True)
        self.copia = CopiaDaColecao(self.dados)

    def fechada(self, **opcoes):
        return ColecaoFechada(self.caminho, self.copia, **opcoes)

    def falha(self, colecao):
        with self.assertRaises(baralhos.ColecaoIndisponivel) as erro:
            colecao.nomes_dos_baralhos()
        return str(erro.exception)


class LeituraDoArquivo(ComArquivo):
    def test_a_resposta_e_a_mesma_do_caminho_de_hoje(self):
        criar_o_arquivo(self.caminho)
        self.assertEqual(respostas(self.fechada()), respostas(ColecaoEmMemoria(DESCRICAO)))

    def test_uma_colecao_rebaixada_para_o_esquema_11_da_a_mesma_resposta(self):
        criar_o_arquivo(self.caminho, esquema=11)
        self.assertEqual(respostas(self.fechada()), respostas(ColecaoEmMemoria(DESCRICAO)))

    def test_a_leitura_nao_muda_o_arquivo_nem_deixa_nada_ao_lado(self):
        criar_o_arquivo(self.caminho)
        with open(self.caminho, "rb") as arquivo:
            antes = arquivo.read(), os.stat(self.caminho).st_mtime_ns
        respostas(self.fechada())
        with open(self.caminho, "rb") as arquivo:
            self.assertEqual((arquivo.read(), os.stat(self.caminho).st_mtime_ns), antes)
        self.assertEqual(os.listdir(self.pasta), ["collection.anki2"])

    def test_ler_uma_colecao_em_modo_wal_nao_cria_arquivo_ao_lado_nem_durante_a_leitura(self):
        criar_o_arquivo(self.caminho)
        with colecao_inventada.abrir_para_escrever(self.caminho) as db:
            db.execute("pragma journal_mode=wal")
        with arquivo_da_colecao.aberto(self.caminho) as colecao:
            colecao.decks.all_names_and_ids()
            self.assertEqual(os.listdir(self.pasta), ["collection.anki2"])

    def test_um_caminho_de_rede_vira_um_endereco_que_o_sqlite_aceita(self):
        self.assertEqual(arquivo_da_colecao.endereco_so_de_leitura("\\\\servidor\\anki\\c.anki2"), "file:////servidor/anki/c.anki2?mode=ro&immutable=1")

    def test_uma_colecao_vazia_por_dentro_e_recusada_pelo_nome(self):
        estragos = {18: ("delete from col", "update col set ver = null"), 11: ("update col set decks = ''", "update col set decks = '[]'")}
        for esquema, comandos in estragos.items():
            for comando in comandos:
                with self.subTest(comando):
                    criar_o_arquivo(self.caminho, esquema)
                    with colecao_inventada.abrir_para_escrever(self.caminho) as db:
                        db.execute(comando)
                        db.commit()
                    self.assertEqual(self.falha(self.fechada(pausa_s=0)), "collection_unreadable")
                    os.remove(self.caminho)

    def test_um_esquema_mais_novo_que_o_conhecido_nao_e_lido(self):
        criar_o_arquivo(self.caminho, esquema=19)
        self.assertEqual(self.falha(self.fechada()), "collection_unknown_schema")

    def test_sem_o_arquivo_a_colecao_esta_indisponivel_e_nenhum_arquivo_nasce(self):
        self.assertEqual(self.falha(self.fechada()), "collection_missing")
        self.assertEqual(os.listdir(self.pasta), [])

    def test_um_arquivo_estragado_deixa_a_colecao_indisponivel(self):
        with open(self.caminho, "wb") as arquivo:
            arquivo.write(b"isto nao e um sqlite" * 100)
        self.assertEqual(self.falha(self.fechada(pausa_s=0)), "collection_unreadable")


class ArquivoQueMudaOuEstaEmUso(ComArquivo):
    def test_com_outro_processo_segurando_a_colecao_ela_nao_e_lida_e_volta_quando_ele_solta(self):
        criar_o_arquivo(self.caminho)
        outro = subprocess.Popen([sys.executable, "-c", OUTRO_PROCESSO, self.caminho], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        try:
            self.assertEqual(outro.stdout.readline().strip(), b"travada")
            with self.assertRaises(ColecaoEmUso) as erro:
                self.fechada().nomes_dos_baralhos()
            self.assertIn(outro.pid, erro.exception.pids)
        finally:
            outro.communicate(b"")
        self.assertIn("Inglês", self.fechada().nomes_dos_baralhos())

    def test_se_o_anki_abre_no_meio_o_lido_e_descartado(self):
        criar_o_arquivo(self.caminho)
        sinais = iter([[], [4321]])
        with self.assertRaises(ColecaoEmUso):
            self.fechada(outros_processos=lambda _: next(sinais)).nomes_dos_baralhos()

    def _que_muda_na_volta(self, voltas):
        chamadas = []

        def ninguem(_):
            chamadas.append(1)
            if len(chamadas) in voltas:
                with colecao_inventada.abrir_para_escrever(self.caminho) as db:
                    db.execute("insert into decks (name) values (?)", ("Novo %d" % len(chamadas) + "x" * 5000,))
                    db.commit()
            return []

        return self.fechada(outros_processos=ninguem, pausa_s=0)

    def test_se_o_arquivo_muda_no_meio_a_leitura_se_repete_e_traz_o_novo(self):
        criar_o_arquivo(self.caminho)
        nomes = self._que_muda_na_volta({2}).nomes_dos_baralhos()
        self.assertTrue([nome for nome in nomes if nome.startswith("Novo 2")])

    def test_se_o_arquivo_nao_para_de_mudar_a_leitura_desiste(self):
        criar_o_arquivo(self.caminho)
        self.assertEqual(self.falha(self._que_muda_na_volta(range(100))), "collection_changing")

    def test_uma_gravacao_que_outra_ferramenta_deixou_pela_metade_nao_e_lida(self):
        criar_o_arquivo(self.caminho)
        with open(self.caminho + "-journal", "wb") as diario:
            diario.write(b"x")
        self.assertEqual(self.falha(self.fechada(pausa_s=0)), "collection_unfinished_write")

    def test_um_diario_que_so_existiu_por_um_instante_nao_impede_a_leitura(self):
        criar_o_arquivo(self.caminho)
        diario, conferencias = self.caminho + "-journal", []

        def ninguem(_):
            conferencias.append(1)
            if len(conferencias) == 1:
                with open(diario, "wb") as arquivo:
                    arquivo.write(b"x")
            elif os.path.exists(diario):
                os.remove(diario)
            return []

        self.assertIn("Inglês", self.fechada(outros_processos=ninguem, pausa_s=0).nomes_dos_baralhos())


class OndeLerPrendeOArquivo(ComArquivo):
    def test_a_leitura_vem_da_copia_que_se_refaz_quando_o_original_muda(self):
        criar_o_arquivo(self.caminho)
        fechada = ColecaoFechada(self.caminho, CopiaDaColecao(self.dados, sempre=True))
        with mock.patch("ponte.colecao_fechada.arquivo_da_colecao.aberto", wraps=arquivo_da_colecao.aberto) as abrir:
            self.assertEqual(respostas(fechada), respostas(ColecaoEmMemoria(DESCRICAO)))
        self.assertNotIn(mock.call(os.path.realpath(self.caminho)), abrir.call_args_list)
        with colecao_inventada.abrir_para_escrever(self.caminho) as db:
            db.execute("insert into decks (name) values (?)", ("Novo" + "x" * 5000,))
            db.commit()
        self.assertTrue([nome for nome in fechada.nomes_dos_baralhos() if nome.startswith("Novo")])

    def test_enquanto_a_ponte_copia_o_anki_pode_trocar_o_arquivo(self):
        criar_o_arquivo(self.caminho)
        novo = os.path.join(self.pasta, "novo")
        with open(novo, "wb") as arquivo:
            arquivo.write(b"trocado")
        with copiar_sem_prender.aberto(self.caminho) as lido:
            os.replace(novo, self.caminho)
            self.assertTrue(lido.read(16).startswith(b"SQLite format 3"))
        with open(self.caminho, "rb") as arquivo:
            self.assertEqual(arquivo.read(), b"trocado")


class WalQueUmAnkiMortoDeixou(ComArquivo):
    def setUp(self):
        super().setUp()
        self.criar_com_wal(self.caminho)

    def criar_com_wal(self, destino):
        viva = os.path.join(self.dados, "viva.anki2")
        criar_o_arquivo(viva)
        with colecao_inventada.abrir_para_escrever(viva) as db:
            db.execute("pragma journal_mode=wal")
            db.execute("insert into decks (name) values ('Só no wal')")
            db.commit()
            shutil.copyfile(viva, destino)
            shutil.copyfile(viva + "-wal", destino + "-wal")

    def copias(self):
        return [nome for nome in os.listdir(self.dados) if nome.startswith("copia")]

    def test_varias_leituras_da_mesma_colecao_copiam_uma_vez_so(self):
        with mock.patch("ponte.copia_da_colecao.copiar", wraps=copia_da_colecao.copiar) as copiar:
            respostas(self.fechada())
            respostas(self.fechada())
        self.assertEqual(copiar.call_count, 2)

    def test_a_copia_de_uma_ponte_que_morreu_e_apagada_quando_a_proxima_comeca(self):
        self.fechada().nomes_dos_baralhos()
        self.assertEqual(self.copias(), ["copia-da-colecao"])
        CopiaDaColecao(self.dados).limpar_o_que_sobrou()
        self.assertEqual(self.copias(), [])

    def test_a_copia_some_quando_o_wal_e_juntado_ou_o_anki_abre(self):
        self.copia = CopiaDaColecao(self.dados, sempre=False)
        self.fechada().nomes_dos_baralhos()
        with self.assertRaises(ColecaoEmUso):
            self.fechada(outros_processos=lambda _: [4321]).nomes_dos_baralhos()
        self.assertEqual(self.copias(), [])
        self.fechada().nomes_dos_baralhos()
        with colecao_inventada.abrir_para_escrever(self.caminho) as db:
            db.execute("pragma wal_checkpoint(truncate)").fetchall()
        self.assertIn("Só no wal", self.fechada().nomes_dos_baralhos())
        self.assertEqual(self.copias(), [])

    def test_uma_copia_que_falha_no_meio_nao_fica_no_disco(self):
        with mock.patch("ponte.copia_da_colecao.sqlite3.connect", side_effect=OSError("disco cheio")):
            self.assertEqual(self.falha(self.fechada(pausa_s=0)), "collection_unreadable")
        self.assertEqual(self.copias(), [])

    @unittest.skipIf(os.name == "nt", "no Windows criar atalho pede permissão")
    def test_por_um_atalho_o_wal_lido_e_o_do_alvo(self):
        alvo = os.path.join(self.pasta, "alvo.anki2")
        os.rename(self.caminho, alvo)
        os.rename(self.caminho + "-wal", alvo + "-wal")
        os.symlink(alvo, self.caminho)
        self.assertIn("Só no wal", self.fechada().nomes_dos_baralhos())

    def test_o_wal_que_um_anki_morto_deixou_entra_na_leitura_sem_tocar_no_original(self):
        with open(self.caminho + "-wal", "rb") as arquivo:
            antes = arquivo.read()
        self.assertIn("Só no wal", self.fechada().nomes_dos_baralhos())
        with open(self.caminho + "-wal", "rb") as arquivo:
            self.assertEqual(arquivo.read(), antes)
        self.assertFalse(os.path.exists(self.caminho + "-shm"))


if __name__ == "__main__":
    unittest.main()
