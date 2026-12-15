"""Experimento de ponte-o-que-precisa-do-anki.md: um leitor do prefs21.db (a lista de perfis) atrapalha o ProfileManager do Anki 26.11 ao abrir?
Usa a classe real aqt.profiles.ProfileManager numa pasta base descartável; nenhuma pasta real do Anki.
Uso: <python com aqt[qt]> prefs_na_abertura.py <pasta vazia>"""
import sqlite3, sys
from pathlib import Path
from aqt.profiles import ProfileManager

base = Path(sys.argv[1]); caminho = base / "prefs21.db"

def salvar_o_perfil(pm, nome):
    """O que o Anki faz ao descarregar o perfil (main.py:576-580): pm.save()."""
    pm.name, pm.profile = nome, {}
    try:
        pm.save()
        return "save() ok"
    except Exception as erro:
        return "save(): %s: %s" % (type(erro).__name__, erro)

def abrir_o_anki(rotulo):
    pm = ProfileManager(base)
    try:
        pm.setupMeta()
        perfis = pm.profiles()
        print("%-48s perfis=%s | %s" % (rotulo, perfis, salvar_o_perfil(pm, perfis[0])))
    except Exception as erro:
        print("%-48s %s: %s" % (rotulo, type(erro).__name__, erro))
    finally:
        if pm.db:
            pm.db.close()

pm = ProfileManager(base); pm.setupMeta(); pm.create("Perfil A"); pm.create("Perfil B"); pm.db.close()
abrir_o_anki("ninguém lendo")
leitor = sqlite3.connect("file:%s?mode=ro" % caminho, uri=True, isolation_level=None)
leitor.execute("begin"); leitor.execute("select name from profiles").fetchall()
abrir_o_anki("leitor no meio de uma leitura (begin; select)")
leitor.execute("commit"); leitor.close()
abrir_o_anki("leitor fechado")
