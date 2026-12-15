"""Experimento de ponte-o-que-precisa-do-anki.md: só abrir e fechar a coleção com a biblioteca anki (sem gravar nada) muda o arquivo?
Uso: <python com anki> abrir_muda_o_arquivo.py <collection.anki2 de uma coleção descartável, fechada>"""
import hashlib, os, sys
from anki.collection import Collection
caminho = sys.argv[1]
def estado():
    return {n: (os.path.getsize(caminho + n) if os.path.exists(caminho + n) else None, hashlib.sha256(open(caminho + n, "rb").read()).hexdigest()[:12] if os.path.exists(caminho + n) else None) for n in ("", "-wal")}
antes = estado()
col = Collection(caminho); n = col.note_count(); col.close()
depois = estado()
print("notas:", n); print("antes: ", antes); print("depois:", depois); print("arquivo principal mudou:", antes[""] != depois[""])
