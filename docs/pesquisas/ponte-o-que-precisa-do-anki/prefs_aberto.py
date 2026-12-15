"""Experimento de ponte-o-que-precisa-do-anki.md: o prefs21.db (lista de perfis) aberto como o ProfileManager do Anki abre (anki.db.DB): outro processo lê os nomes?
Uso: <python com anki> prefs_aberto.py <pasta vazia>"""
import os, subprocess, sys
from anki.db import DB
caminho = os.path.join(sys.argv[1], "prefs21.db")
db = DB(caminho)
db.execute("create table if not exists profiles (name text primary key collate nocase, data blob not null)")
for nome in ("_global", "Perfil A", "Perfil B"):
    db.execute("insert into profiles values (?, ?)", nome, b"x")
db.commit()
ler = "import sqlite3,sys; print(sqlite3.connect('file:%s?mode=ro' % sys.argv[1], uri=True).execute(\"select name from profiles where name != '_global'\").fetchall())"
print("aberto e parado:", subprocess.run([sys.executable, "-I", "-c", ler, caminho], capture_output=True, text=True).stdout.strip())
db.execute("update profiles set data = ? where name = 'Perfil A'", b"y")  # transação de escrita aberta, sem commit
r = subprocess.run([sys.executable, "-I", "-c", ler, caminho], capture_output=True, text=True)
print("com escrita sem commit:", (r.stdout + r.stderr).strip().splitlines()[-1])
db.commit(); db.close()
