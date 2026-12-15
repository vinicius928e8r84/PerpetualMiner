"""Cria uma coleção sintética com uma nota do tipo Básico, para testar a leitura pelo sqlite3.

Nada da pessoa: a coleção nasce no caminho dado, que não pode existir.
Uso: <python> -I -S colecao_com_nota.py <pasta de pacotes> <caminho novo .anki2>
"""
import os
import sys

sys.path.append(os.path.abspath(sys.argv[1]))
from anki.collection import Collection  # noqa: E402

caminho = sys.argv[2]
assert not os.path.exists(caminho)
col = Collection(caminho)
nota = col.new_note(col.models.by_name("Basic"))
nota["Front"] = "uma frase inventada"
nota["Back"] = "an invented sentence"
col.add_note(nota, col.decks.id("PerpetualMiner"))
col.close()
print("coleção criada:", caminho, os.path.getsize(caminho), "bytes")
