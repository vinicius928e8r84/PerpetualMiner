import contextlib
import os
import sqlite3
import sys

from complemento.baralhos import ColecaoIndisponivel

from .arquivo_da_colecao import endereco_so_de_leitura

GERAL = "_global"


def pasta_padrao(sistema=sys.platform, ambiente=os.environ, casa=None):
    casa = casa or os.path.expanduser("~")
    if ambiente.get("ANKI_BASE"):
        return ambiente["ANKI_BASE"]
    if sistema == "win32":
        return os.path.join(ambiente.get("APPDATA") or os.path.join(casa, "AppData", "Roaming"), "Anki2")
    if sistema == "darwin":
        return os.path.join(casa, "Library", "Application Support", "Anki2")
    return os.path.join(ambiente.get("XDG_DATA_HOME") or os.path.join(casa, ".local", "share"), "Anki2")


class PerfisDoAnki:
    def __init__(self, pasta):
        self._pasta = os.fspath(pasta)

    def nomes(self):
        arquivo = os.path.join(self._pasta, "prefs21.db")
        if not os.path.isfile(arquivo):
            raise ColecaoIndisponivel("anki_not_found")
        try:
            with contextlib.closing(sqlite3.connect(endereco_so_de_leitura(arquivo), uri=True)) as db:
                nomes = [nome for nome, in db.execute("select name from profiles order by name collate nocase")]
        except sqlite3.Error as erro:
            raise ColecaoIndisponivel("anki_profiles_unreadable") from erro
        return [nome for nome in nomes if nome != GERAL]

    def colecao(self, nome):
        return os.path.join(self._pasta, nome, "collection.anki2")
