"""Experimento de ponte-o-que-precisa-do-anki.md: com o Anki FECHADO, o sqlite3 puro do Python (sem a biblioteca `anki`) lê o que a Conexão lê?

Uso: python3 -I sqlite_cru.py <collection.anki2 de uma coleção descartável, já fechada>
"""
import sqlite3
import sys

db = sqlite3.connect("file:%s?mode=ro" % sys.argv[1], uri=True)


def tentar(rotulo, sql, *args):
    try:
        print("%-52s %s" % (rotulo, db.execute(sql, args).fetchall()[:6]))
    except Exception as erro:
        print("%-52s %s: %s" % (rotulo, type(erro).__name__, erro))


tentar("versão do esquema (col.ver)", "select ver from col")
tentar("journal_mode", "pragma journal_mode")
tentar("Baralhos (select name from decks)", "select id, name from decks")
tentar("Baralho por nome (where name = ?)", "select id from decks where name = ?", "PerpetualMiner\x1fInglês")
tentar("Baralhos em ordem (order by name)", "select name from decks order by name")
tentar("tipos de nota (select name from notetypes)", "select id, name from notetypes")
tentar("tipo por nome (where name = ?)", "select id from notetypes where name = ?", "PerpetualMiner Inglês")
tentar("campos (fields)", "select ntid, ord, name from fields order by ntid, ord limit 3")
tentar("cartões do Baralho (a consulta de no_anki.py:287)",
       "select c.nid, c.type, c.ivl, n.mid, substr(n.flds, 1, 20) from cards c join notes n on n.id = c.nid")
tentar("guid existe (no_anki.py:166)", "select guid from notes where guid in (?)", "pmguid000000000000001")
tentar("modelos do tipo (templates)", "select ntid, ord, name from templates limit 3")
