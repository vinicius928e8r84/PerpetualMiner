import contextlib
import json
import sqlite3
import types
from urllib.parse import quote

ESQUEMA_MINIMO = 11
ESQUEMA_COM_TABELAS = 15
ESQUEMA_MAXIMO = 18


class EsquemaDesconhecido(Exception):
    pass


class ArquivoIlegivel(Exception):
    pass


def _sem_diferenciar_maiusculas(a, b):
    a, b = a.casefold(), b.casefold()
    return (a > b) - (a < b)


def endereco_so_de_leitura(caminho):
    caminho = str(caminho).replace("\\", "/")
    if caminho.startswith("//"):
        comeco = "//"
    else:
        comeco = "" if caminho.startswith("/") else "/"
    return "file:%s%s?mode=ro&immutable=1" % (comeco, quote(caminho, safe="/:"))


class _BaralhosEmTabela:
    def __init__(self, db):
        self._db = db

    def all_names_and_ids(self):
        return [types.SimpleNamespace(id=id_, name=nome.replace("\x1f", "::")) for id_, nome in self._db.all("select id, name from decks")]


class _ModelosEmTabela:
    def __init__(self, db):
        self._campos = {}
        for tipo, posicao, nome in db.all("select ntid, ord, name from fields"):
            self._campos.setdefault(tipo, []).append({"ord": posicao, "name": nome})

    def get(self, tipo):
        return {"flds": self._campos[tipo]} if tipo in self._campos else None


class _BaralhosEmJson:
    def __init__(self, db):
        baralhos = json.loads(db.all("select decks from col")[0][0])
        self._baralhos = [types.SimpleNamespace(id=int(id_), name=baralho["name"]) for id_, baralho in baralhos.items()]

    def all_names_and_ids(self):
        return list(self._baralhos)


class _ModelosEmJson:
    def __init__(self, db):
        self._modelos = json.loads(db.all("select models from col")[0][0])

    def get(self, tipo):
        return self._modelos.get(str(tipo))


class _Db:
    def __init__(self, sqlite):
        self._sqlite = sqlite

    def all(self, sql, *valores):
        return self._sqlite.execute(sql, valores).fetchall()


class ArquivoDaColecao:
    def __init__(self, sqlite):
        self.db = _Db(sqlite)
        esquema = self.db.all("select ver from col")[0][0]
        if not ESQUEMA_MINIMO <= esquema <= ESQUEMA_MAXIMO:
            raise EsquemaDesconhecido(esquema)
        em_tabela = esquema >= ESQUEMA_COM_TABELAS
        self.decks = (_BaralhosEmTabela if em_tabela else _BaralhosEmJson)(self.db)
        self.models = (_ModelosEmTabela if em_tabela else _ModelosEmJson)(self.db)


@contextlib.contextmanager
def aberto(caminho):
    with contextlib.closing(sqlite3.connect(endereco_so_de_leitura(caminho), uri=True)) as sqlite:
        sqlite.create_collation("unicase", _sem_diferenciar_maiusculas)
        try:
            colecao = ArquivoDaColecao(sqlite)
        except (AttributeError, LookupError, TypeError, ValueError) as erro:
            raise ArquivoIlegivel(type(erro).__name__) from erro
        yield colecao
