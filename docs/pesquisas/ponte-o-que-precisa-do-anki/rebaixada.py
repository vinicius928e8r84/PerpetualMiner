"""Experimento de ponte-o-que-precisa-do-anki.md: depois do "Downgrade & Quit" (close(downgrade=True)), o que a leitura pelo arquivo encontra?
Uso: <python com anki> rebaixada.py <collection.anki2 descartável, fechada; será rebaixada>"""
import contextlib, sqlite3, sys
from anki.collection import Collection
Collection(sys.argv[1]).close(downgrade=True)
with contextlib.closing(sqlite3.connect("file:%s?mode=ro" % sys.argv[1], uri=True)) as db:
    print("col.ver:", db.execute("select ver from col").fetchone()[0], "| journal_mode:", db.execute("pragma journal_mode").fetchone()[0])
    print("tabelas:", sorted(n for (n,) in db.execute("select name from sqlite_master where type='table'")))
    for sql in ("select id, name from decks", "select c.nid, c.type, c.ivl, n.mid from cards c join notes n on n.id = c.nid"):
        try:
            print("ok  ", sql[:40], len(db.execute(sql).fetchall()), "linhas")
        except sqlite3.Error as erro:
            print("erro", sql[:40], "->", erro)
c = Collection(sys.argv[1]); print("reaberta pela biblioteca: notas =", c.note_count()); c.close()
with contextlib.closing(sqlite3.connect("file:%s?mode=ro" % sys.argv[1], uri=True)) as db:
    print("depois de reabrir e fechar: col.ver =", db.execute("select ver from col").fetchone()[0])
