"""Experimento de ponte-o-que-precisa-do-anki.md: as consultas que a leitura do arquivo precisa, sem e com uma colação `unicase` registrada no sqlite3 do Python.
Uso: <qualquer python> colacao_unicase.py <collection.anki2 fechada>"""
import contextlib, sqlite3, sys
CONSULTAS = ["select id, name from decks", "select ntid, ord, name from fields", "select name, config from templates where ntid = ? order by ord",
             "select id from decks where name = ?", "select name from notetypes order by name",
             "select c.nid, c.type, c.ivl, n.mid, n.flds from cards c join notes n on n.id = c.nid"]
def unicase(a, b):
    a, b = a.casefold(), b.casefold()
    return (a > b) - (a < b)
print("Python", sys.version.split()[0], "| SQLite", sqlite3.sqlite_version)
for com in (False, True):
    with contextlib.closing(sqlite3.connect("file:%s?mode=ro" % sys.argv[1], uri=True)) as db:
        if com:
            db.create_collation("unicase", unicase)
        mid = db.execute("select mid from notes limit 1").fetchone()[0]
        for sql in CONSULTAS:
            args = (mid,) if "ntid = ?" in sql else ("PerpetualMiner",) if "name = ?" in sql else ()
            try:
                print("  %s colação | ok   %s (%d linhas)" % ("com" if com else "sem", sql[:60], len(db.execute(sql, args).fetchall())))
            except sqlite3.Error as erro:
                print("  %s colação | erro %s -> %s" % ("com" if com else "sem", sql[:60], erro))
