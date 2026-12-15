"""Experimento de ponte-o-que-precisa-do-anki.md, parte B: o mesmo cálculo (baralhos.py) com o Anki fechado, lendo só o arquivo da coleção com o sqlite3 puro
(sem a biblioteca anki, sem aqt). Cada leitura abre a conexão em mode=ro&immutable=1 (a regra da pesquisa irmã ponte-ler-a-colecao.md), registra uma colação `unicase` (sem ela, o SQLite
3.54 recusa ler a tabela `fields`) e fecha a conexão logo. Imprime JSON.
Uso: python3 -I vocab_pelo_arquivo.py <worktree> <collection.anki2 fechada>"""
import contextlib, json, sqlite3, sys
sys.modules["aqt"] = None
sys.path.insert(0, sys.argv[1])
from complemento import baralhos

def unicase(a, b):
    a, b = a.casefold(), b.casefold()
    return (a > b) - (a < b)

class LeitorDoArquivo:
    def __init__(self, caminho):
        self.caminho = caminho
    def _ler(self, sql, *args):
        with contextlib.closing(sqlite3.connect("file:%s?mode=ro&immutable=1" % self.caminho, uri=True)) as db:
            db.create_collation("unicase", unicase)
            return db.execute(sql, args).fetchall()
    def _baralhos(self):
        return [(i, nome.replace("\x1f", "::")) for i, nome in self._ler("select id, name from decks")]
    def nomes_dos_baralhos(self):
        return [nome for _, nome in self._baralhos()]
    def _ids_do_baralho_e_dos_filhos(self, nome):
        return [i for i, b in self._baralhos() if b == nome or b.startswith(nome + "::")]
    def _nomes_dos_campos_por_tipo(self):
        campos = {}
        for ntid, _, nome_do_campo in self._ler("select ntid, ord, name from fields order by ntid, ord"):
            campos.setdefault(ntid, []).append(nome_do_campo)
        return campos
    def cartoes_do_baralho(self, nome):
        ids = self._ids_do_baralho_e_dos_filhos(nome)
        if not ids:
            return []
        lista = ",".join(str(i) for i in ids)
        linhas = self._ler("select c.nid, c.type, c.ivl, n.mid, n.flds from cards c join notes n on n.id = c.nid "
                           "where c.did in (%s) or c.odid in (%s)" % (lista, lista))
        campos = self._nomes_dos_campos_por_tipo()
        return [{"nota": nid, "tipo": tipo, "intervalo": ivl, "campos": campos_da_nota(campos.get(mid, []), flds)}
                for nid, tipo, ivl, mid, flds in linhas]


def campos_da_nota(nomes, flds):
    """Os valores da nota (separados por \\x1f) com o nome do campo de cada um; um valor a mais fica sem nome."""
    valores = str(flds or "").split("\x1f")
    return [(nomes[p] if p < len(nomes) else "", valor) for p, valor in enumerate(valores)]

c = LeitorDoArquivo(sys.argv[2])
pedidos = [{"deckName": "PerpetualMiner::Inglês", "lang": "en"}, {"deckName": "Não existe", "lang": "en"}]
saida = {"nomes": baralhos.nomes_dos_baralhos(c), "numeros": baralhos.numeros_dos_baralhos(c, pedidos),
         "vocabulario": baralhos.vocabulario(c, "PerpetualMiner::Inglês", "en"),
         "maduras": baralhos.vocabulario(c, "PerpetualMiner::Inglês", "en", {"status": "mature"})}
print(json.dumps({"saida": saida, "anki_importado": "anki" in sys.modules, "sqlite": sqlite3.sqlite_version}, ensure_ascii=False))
