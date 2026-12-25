import contextlib
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import baralhos
from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from ponte import respostas_da_leitura
from ponte.arquivo_da_colecao import _sem_diferenciar_maiusculas
from ponte.colecao_fechada import ColecaoEmUso, ColecaoFechada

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


def _criar_as_tabelas(db, esquema):
    db.create_collation("unicase", _sem_diferenciar_maiusculas)
    db.executescript(
        "create table col (id integer primary key, ver integer, decks text, models text);"
        "create table notes (id integer primary key, mid integer, flds text);"
        "create table cards (id integer primary key, nid integer, did integer, odid integer, type integer, ivl integer);"
    )
    if esquema >= 15:
        db.executescript(
            "create table decks (id integer primary key, name text not null collate unicase);"
            "create table fields (ntid integer, ord integer, name text not null collate unicase, primary key (ntid, ord)) without rowid;"
            "create unique index idx_fields_name_ntid on fields (name, ntid);"
        )


def _gravar_os_nomes(db, esquema):
    nomes = [(indice, baralho["nome"]) for indice, baralho in enumerate(DESCRICAO["baralhos"], 1)]
    if esquema >= 15:
        db.execute("insert into col values (1, ?, '', '')", (esquema,))
        db.executemany("insert into decks values (?, ?)", [(indice, nome.replace("::", "\x1f")) for indice, nome in nomes])
        db.executemany("insert into fields values (7, ?, ?)", [(0, "Frente"), (1, "Verso")])
        return
    decks = {str(indice): {"id": indice, "name": nome} for indice, nome in nomes}
    modelos = {"7": {"flds": [{"name": "Verso", "ord": 1}, {"name": "Frente", "ord": 0}]}}
    db.execute("insert into col values (1, ?, ?, ?)", (esquema, json.dumps(decks), json.dumps(modelos)))


def _gravar_as_notas(db):
    nota_id = 1700000000000
    for did, baralho in enumerate(DESCRICAO["baralhos"], 1):
        for nota in baralho["notas"]:
            nota_id += 1
            db.execute("insert into notes values (?, 7, ?)", (nota_id, nota["frente"] + "\x1f" + nota["verso"]))
            for cartao in nota["cartoes"]:
                db.execute("insert into cards (nid, did, odid, type, ivl) values (?, ?, 0, ?, ?)", (nota_id, did, cartao["tipo"], cartao["intervalo"]))


def criar_o_arquivo(caminho, esquema=18):
    with contextlib.closing(sqlite3.connect(caminho)) as db:
        _criar_as_tabelas(db, esquema)
        _gravar_os_nomes(db, esquema)
        _gravar_as_notas(db)
        db.commit()


def respostas(colecao):
    return respostas_da_leitura.respostas(colecao, "Inglês")


class ComArquivo(unittest.TestCase):
    def setUp(self):
        self.pasta = tempfile.mkdtemp(prefix="pm ponte #100% ")
        self.addCleanup(shutil.rmtree, self.pasta, ignore_errors=True)
        self.caminho = os.path.join(self.pasta, "collection.anki2")

    def falha(self, colecao):
        with self.assertRaises(baralhos.ColecaoIndisponivel) as erro:
            colecao.nomes_dos_baralhos()
        return str(erro.exception)


class LeituraDoArquivo(ComArquivo):
    def test_a_resposta_e_a_mesma_do_caminho_de_hoje(self):
        criar_o_arquivo(self.caminho)
        self.assertEqual(respostas(ColecaoFechada(self.caminho)), respostas(ColecaoEmMemoria(DESCRICAO)))

    def test_uma_colecao_rebaixada_para_o_esquema_11_da_a_mesma_resposta(self):
        criar_o_arquivo(self.caminho, esquema=11)
        self.assertEqual(respostas(ColecaoFechada(self.caminho)), respostas(ColecaoEmMemoria(DESCRICAO)))

    def test_a_leitura_nao_muda_o_arquivo_nem_deixa_nada_ao_lado(self):
        criar_o_arquivo(self.caminho)
        with open(self.caminho, "rb") as arquivo:
            antes = arquivo.read(), os.stat(self.caminho).st_mtime_ns
        respostas(ColecaoFechada(self.caminho))
        with open(self.caminho, "rb") as arquivo:
            self.assertEqual((arquivo.read(), os.stat(self.caminho).st_mtime_ns), antes)
        self.assertEqual(os.listdir(self.pasta), ["collection.anki2"])

    def test_um_esquema_mais_novo_que_o_conhecido_nao_e_lido(self):
        criar_o_arquivo(self.caminho, esquema=19)
        self.assertEqual(self.falha(ColecaoFechada(self.caminho)), "collection_unknown_schema")

    def test_sem_o_arquivo_a_colecao_esta_indisponivel_e_nenhum_arquivo_nasce(self):
        self.assertEqual(self.falha(ColecaoFechada(self.caminho)), "collection_missing")
        self.assertEqual(os.listdir(self.pasta), [])

    def test_um_arquivo_estragado_deixa_a_colecao_indisponivel(self):
        with open(self.caminho, "wb") as arquivo:
            arquivo.write(b"isto nao e um sqlite" * 100)
        self.assertEqual(self.falha(ColecaoFechada(self.caminho, pausa_s=0)), "collection_unreadable")


class ArquivoQueMudaOuEstaEmUso(ComArquivo):
    def test_com_outro_processo_segurando_a_colecao_ela_nao_e_lida_e_volta_quando_ele_solta(self):
        criar_o_arquivo(self.caminho)
        outro = subprocess.Popen([sys.executable, "-c", OUTRO_PROCESSO, self.caminho], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        try:
            self.assertEqual(outro.stdout.readline().strip(), b"travada")
            with self.assertRaises(ColecaoEmUso) as erro:
                ColecaoFechada(self.caminho).nomes_dos_baralhos()
            self.assertIn(outro.pid, erro.exception.pids)
        finally:
            outro.communicate(b"")
        self.assertIn("Inglês", ColecaoFechada(self.caminho).nomes_dos_baralhos())

    def test_se_o_anki_abre_no_meio_o_lido_e_descartado(self):
        criar_o_arquivo(self.caminho)
        sinais = iter([[], [4321]])
        with self.assertRaises(ColecaoEmUso):
            ColecaoFechada(self.caminho, outros_processos=lambda _: next(sinais)).nomes_dos_baralhos()

    def _que_muda_na_volta(self, voltas):
        chamadas = []

        def ninguem(_):
            chamadas.append(1)
            if len(chamadas) in voltas:
                with contextlib.closing(sqlite3.connect(self.caminho)) as db:
                    db.create_collation("unicase", _sem_diferenciar_maiusculas)
                    db.execute("insert into decks (name) values (?)", ("Novo %d" % len(chamadas) + "x" * 5000,))
                    db.commit()
            return []

        return ColecaoFechada(self.caminho, outros_processos=ninguem, pausa_s=0)

    def test_se_o_arquivo_muda_no_meio_a_leitura_se_repete_e_traz_o_novo(self):
        criar_o_arquivo(self.caminho)
        nomes = self._que_muda_na_volta({2}).nomes_dos_baralhos()
        self.assertTrue([nome for nome in nomes if nome.startswith("Novo 2")])

    def test_se_o_arquivo_nao_para_de_mudar_a_leitura_desiste(self):
        criar_o_arquivo(self.caminho)
        self.assertEqual(self.falha(self._que_muda_na_volta(range(100))), "collection_changing")

    def test_o_wal_que_um_anki_morto_deixou_entra_na_leitura_sem_tocar_no_original(self):
        viva = os.path.join(self.pasta, "viva.anki2")
        criar_o_arquivo(viva)
        with contextlib.closing(sqlite3.connect(viva)) as db:
            db.create_collation("unicase", _sem_diferenciar_maiusculas)
            db.execute("pragma journal_mode=wal")
            db.execute("insert into decks (name) values ('Só no wal')")
            db.commit()
            shutil.copyfile(viva, self.caminho)
            shutil.copyfile(viva + "-wal", self.caminho + "-wal")
        with open(self.caminho + "-wal", "rb") as arquivo:
            antes = arquivo.read()
        self.assertIn("Só no wal", ColecaoFechada(self.caminho).nomes_dos_baralhos())
        with open(self.caminho + "-wal", "rb") as arquivo:
            self.assertEqual(arquivo.read(), antes)
        self.assertFalse(os.path.exists(self.caminho + "-shm"))


if __name__ == "__main__":
    unittest.main()
