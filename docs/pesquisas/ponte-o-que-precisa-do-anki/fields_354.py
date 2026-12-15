"""Experimento de ponte-o-que-precisa-do-anki.md: qual leitura simples das tabelas com `COLLATE unicase` falha sem a colação `unicase`, por versão do SQLite (mode=ro&immutable=1).
Uso: <qualquer python> fields_354.py <collection.anki2 fechada>"""
import contextlib, sqlite3, sys
print("SQLite", sqlite3.sqlite_version)
for sql in ("select ntid, ord, name from fields", "select ntid, ord, name from fields order by ntid, ord",
            "select ntid, ord, name from fields where ntid = (select min(ntid) from fields)", "select count(*) from fields",
            "select ntid, ord from fields", "select name from fields",
            "select ntid, ord, name from templates", "select ntid, ord, config from templates where ntid = (select min(ntid) from templates)",
            "select id, name from notetypes", "select id, name, config from notetypes where id = (select min(id) from notetypes)",
            "select id, name from decks", "select count(*) from decks"):
    with contextlib.closing(sqlite3.connect("file:%s?mode=ro&immutable=1" % sys.argv[1], uri=True)) as db:
        try:
            print("  ok  ", sql, "->", len(db.execute(sql).fetchall()), "linhas")
        except sqlite3.Error as erro:
            print("  erro", sql, "->", erro)
