#!/usr/bin/env python3
"""Pesquisa "a Ponte abre e fecha o Anki": faz uma pasta base descartável do Anki para o roteiro do Windows.

Uso: python3 fazer-a-base.py <pasta nova>

A pasta sai com um prefs21.db só: sem "primeira vez" (o Anki não pergunta o idioma), em inglês, sem aviso de
atualização e com um perfil só, "Teste", sem conta do AnkiWeb. É o mesmo preparo do medir-no-mac.py.
O Anki cria a coleção do perfil na primeira abertura. Nada da pessoa entra aqui.
"""
import os
import pickle
import random
import sqlite3
import sys
import time


def preparar_a_base(base):
    os.makedirs(base)
    agora = int(time.time())
    meta = dict(ver=0, updates=False, created=agora, id=random.randrange(0, 2 ** 63), lastMsg=0,
                suppressUpdate=True, firstRun=False, defaultLang="en_US",
                # as chaves que o Anki 24.11 e o 26.11 leem (profiles.py: check_for_updates, check_for_addon_updates)
                check_for_updates=False, check_for_addon_updates=False)
    perfil = dict(mainWindowGeom=None, mainWindowState=None, numBackups=50, lastOptimize=agora, searchHistory=[],
                  syncKey=None, syncMedia=True, autoSync=True, allowHTML=False, importMode=1,
                  lastColour="#00f", stripHTML=True, deleteMedia=False)
    db = sqlite3.connect(os.path.join(base, "prefs21.db"))
    db.execute("create table if not exists profiles (name text primary key collate nocase, data blob not null)")
    db.execute("insert into profiles values ('_global', ?)", (pickle.dumps(meta, protocol=4),))
    db.execute("insert into profiles values ('Teste', ?)", (pickle.dumps(perfil, protocol=4),))
    db.commit()
    db.close()


if __name__ == "__main__":
    if len(sys.argv) != 2 or os.path.exists(sys.argv[1]):
        sys.exit("uso: fazer-a-base.py <pasta que ainda não existe>")
    preparar_a_base(sys.argv[1])
    print(os.path.join(sys.argv[1], "prefs21.db"))
