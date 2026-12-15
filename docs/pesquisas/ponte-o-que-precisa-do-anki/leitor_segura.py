"""Experimento de ponte-o-que-precisa-do-anki.md: um leitor sqlite3 conectado à coleção impede o Anki (a biblioteca anki) de abrir?
Uso: <python com anki> leitor_segura.py <collection.anki2 de uma coleção descartável, fechada>"""
import sqlite3, subprocess, sys
caminho = sys.argv[1]
abrir = "import sys\nfrom anki.collection import Collection\ntry:\n    Collection(sys.argv[1]).close(); print('abriu')\nexcept Exception as e:\n    print(type(e).__name__, str(e).splitlines()[0][:90])"
def anki_tenta(rotulo):
    r = subprocess.run([sys.executable, "-I", "-c", abrir, caminho], capture_output=True, text=True, timeout=60)
    print("%-62s Collection(): %s" % (rotulo, (r.stdout + r.stderr).strip().splitlines()[-1]))
for modo in ("mode=ro", "mode=ro&immutable=1"):
    db = sqlite3.connect("file:%s?%s" % (caminho, modo), uri=True, isolation_level=None)
    anki_tenta("%s: conectado, nenhuma consulta" % modo)
    db.execute("select count() from notes").fetchall()
    anki_tenta("%s: depois de uma consulta terminada (fetchall)" % modo)
    db.execute("begin"); db.execute("select count() from notes").fetchall()
    anki_tenta("%s: no meio de uma transação de leitura" % modo)
    db.execute("commit"); db.close()
    anki_tenta("%s: conexão fechada" % modo)
