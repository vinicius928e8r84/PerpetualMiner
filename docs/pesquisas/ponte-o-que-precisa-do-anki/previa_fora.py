"""Experimento de ponte-o-que-precisa-do-anki.md: a prévia de uma nota já gravada, sem abrir a coleção da pessoa com a biblioteca anki.
1) lê do arquivo (sqlite3 puro, mode=ro&immutable=1) o tipo de nota (campos, modelos e CSS, nos blobs protobuf) e os campos da nota pelo guid;
2) recria o tipo numa coleção PRÓPRIA e descartável e renderiza com Note.ephemeral_card;
3) compara com a prévia de hoje (cartoes_do_anki.renderizado) feita na coleção original (descartável também).
Uso: <python com anki> previa_fora.py <worktree> <collection.anki2 fechada> <guid> <pasta vazia>"""
import contextlib, os, sqlite3, sys
sys.path.insert(0, sys.argv[1])
from anki import notetypes_pb2
from anki.collection import Collection
from complemento import cartoes_do_anki

caminho, guid, pasta = sys.argv[2], sys.argv[3], sys.argv[4]
def unicase(a, b):
    a, b = a.casefold(), b.casefold()
    return (a > b) - (a < b)

with contextlib.closing(sqlite3.connect("file:%s?mode=ro&immutable=1" % caminho, uri=True)) as db:
    db.create_collation("unicase", unicase)
    mid, flds = db.execute("select mid, flds from notes where guid = ?", (guid,)).fetchone()
    nome, config = db.execute("select name, config from notetypes where id = ?", (mid,)).fetchone()
    campos = [n for (n,) in db.execute("select name from fields where ntid = ? order by ord", (mid,))]
    modelos = [(n, notetypes_pb2.Notetype.Template.Config.FromString(c)) for n, c in db.execute("select name, config from templates where ntid = ? order by ord", (mid,))]
css = notetypes_pb2.Notetype.Config.FromString(config).css
valores = dict(zip(campos, flds.split("\x1f")))

propria = Collection(os.path.join(pasta, "previa.anki2"))
mm = propria.models
tipo = mm.new(nome)
for campo in campos:
    mm.add_field(tipo, mm.new_field(campo))
for n, m in modelos:
    t = mm.new_template(n); t["qfmt"], t["afmt"] = m.q_format, m.a_format; mm.add_template(tipo, t)
tipo["css"] = css
mm.add_dict(tipo)
fora = cartoes_do_anki.renderizado(propria, nome, valores)
propria.close()

original = Collection(caminho)
hoje = cartoes_do_anki.renderizado(original, nome, valores)
original.close()
print("tipo:", nome, "| campos:", len(campos), "| modelos:", len(modelos), "| css:", len(css), "caracteres")
for parte in ("frente", "verso", "css"):
    print("%s igual: %s | tamanho: %d" % (parte, fora[parte] == hoje[parte], len(hoje[parte])))
print("frente (começo):", hoje["frente"][:120].replace("\n", " "))
