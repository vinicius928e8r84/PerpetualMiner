import contextlib
import json
import sqlite3

from ponte.arquivo_da_colecao import ESQUEMA_COM_TABELAS, _sem_diferenciar_maiusculas

PRIMEIRA_NOTA = 1700000000001


def abrir_para_escrever(caminho):
    db = sqlite3.connect(caminho)
    db.create_collation("unicase", _sem_diferenciar_maiusculas)
    return contextlib.closing(db)


def _criar_as_tabelas(db, esquema):
    db.executescript(
        "create table col (id integer primary key, ver integer, decks text, models text);"
        "create table notes (id integer primary key, mid integer, flds text);"
        "create table cards (id integer primary key, nid integer, did integer, odid integer, type integer, ivl integer);"
    )
    if esquema >= ESQUEMA_COM_TABELAS:
        db.executescript(
            "create table decks (id integer primary key, name text not null collate unicase);"
            "create table fields (ntid integer, ord integer, name text not null collate unicase, primary key (ntid, ord)) without rowid;"
            "create unique index idx_fields_name_ntid on fields (name, ntid);"
        )


def _gravar_os_nomes(db, esquema, nomes):
    if esquema >= ESQUEMA_COM_TABELAS:
        db.execute("insert into col values (1, ?, '', '')", (esquema,))
        db.executemany("insert into decks values (?, ?)", [(indice, nome.replace("::", "\x1f")) for indice, nome in nomes])
        db.executemany("insert into fields values (7, ?, ?)", [(0, "Frente"), (1, "Verso")])
        return
    decks = {str(indice): {"id": indice, "name": nome} for indice, nome in nomes}
    modelos = {"7": {"flds": [{"name": "Verso", "ord": 1}, {"name": "Frente", "ord": 0}]}}
    db.execute("insert into col values (1, ?, ?, ?)", (esquema, json.dumps(decks), json.dumps(modelos)))


def _gravar_as_notas(db, baralhos):
    notas = [(did, nota) for did, baralho in enumerate(baralhos, 1) for nota in baralho.get("notas", [])]
    for nota_id, (did, nota) in enumerate(notas, PRIMEIRA_NOTA):
        db.execute("insert into notes values (?, 7, ?)", (nota_id, nota["frente"] + "\x1f" + nota["verso"]))
        cartoes = [(nota_id, did, cartao["tipo"], cartao["intervalo"]) for cartao in nota["cartoes"]]
        db.executemany("insert into cards (nid, did, odid, type, ivl) values (?, ?, 0, ?, ?)", cartoes)


def criar(caminho, descricao, esquema=18):
    baralhos = descricao["baralhos"]
    with abrir_para_escrever(caminho) as db:
        _criar_as_tabelas(db, esquema)
        _gravar_os_nomes(db, esquema, [(indice, baralho["nome"]) for indice, baralho in enumerate(baralhos, 1)])
        _gravar_as_notas(db, baralhos)
        db.commit()
