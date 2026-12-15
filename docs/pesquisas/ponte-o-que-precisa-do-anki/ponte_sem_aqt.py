"""Experimento de ponte-o-que-precisa-do-anki.md: o que a Conexão faz na coleção roda só com a biblioteca `anki` (sem aqt, sem Qt)?

Uso: <python com anki==X> ponte_sem_aqt.py <worktree>
Coleção descartável numa pasta temporária; nenhum perfil real.
"""
import importlib.util
import os
import subprocess
import sys
import tempfile
import types

sys.path.insert(0, sys.argv[1])

from anki.buildinfo import version
from anki.collection import Collection

from complemento import baralhos, no_anki, previa_do_cartao, tipo_de_nota, tipo_proprio
from complemento.motor import send_to_anki
from complemento.nota_a_gravar import FrenteDoCartao, NotaAGravar


def linha(rotulo, valor):
    print("%-58s %s" % (rotulo, valor))


linha("anki (pylib)", version)
linha("aqt instalado?", importlib.util.find_spec("aqt") is not None)
linha("PyQt6 instalado?", importlib.util.find_spec("PyQt6") is not None)

pasta = tempfile.mkdtemp(prefix="ponte_")
caminho = os.path.join(pasta, "collection.anki2")
col = Collection(caminho)
mw = types.SimpleNamespace(col=col, taskman=types.SimpleNamespace(run_on_main=lambda f: f()),
                           pm=types.SimpleNamespace(name="Teste", profiles=lambda: ["Teste"]))
c = no_anki.ColecaoDoAnki(mw)

feito = tipo_de_nota.preparar(c)
linha("tipo_de_nota.preparar (cria tipos e Baralhos)", feito)
linha("baralhos.nomes_dos_baralhos", baralhos.nomes_dos_baralhos(c))
linha("tipo_proprio.tipos_da_pessoa (nomes)", [t["name"] for t in tipo_proprio.tipos_da_pessoa(c)])

frente = lambda texto: FrenteDoCartao(("Frase",), send_to_anki.normalize_front(texto, "en"), lambda v: send_to_anki.normalize_front(v, "en"))
deck = "PerpetualMiner::Inglês"
tipo = "PerpetualMiner Inglês"
r1 = c.gravar_cartao(NotaAGravar(deck, tipo, {"Frase": "I <b>keep</b> trying", "Palavra": "keep", "Imagem": "<img src=\"pmguid1.png\">"}, (), "pmguid000000000000001", {"pmguid1.png": b"\x89PNG"}), frente("I <b>keep</b> trying"))
r2 = c.gravar_cartao(NotaAGravar(deck, tipo, {"Frase": "I <b>keep</b> trying", "Palavra": "keep"}, (), "pmguid000000000000001"), frente("I <b>keep</b> trying"))
r3 = c.gravar_cartao(NotaAGravar(deck, tipo, {"Frase": "I keep trying", "Palavra": "keep"}, (), "pmguid000000000000002"), frente("I keep trying"))
r4 = c.gravar_cartao(NotaAGravar(deck, tipo, {"Frase": "She gave up", "Palavra": "give up"}, (), "pmguid000000000000003"), frente("She gave up"))
linha("gravar_cartao: novo / mesmo guid / mesma Frase / outra", (r1, r2, r3, r4))
linha("guid gravado é o nosso (select guid from notes)", sorted(g for (g,) in col.db.all("select guid from notes")))
linha("guids_existentes", sorted(c.guids_existentes(["pmguid000000000000001", "pmguid000000000000002", "pmguid000000000000003"])))

nid = col.db.scalar("select id from notes where guid = ?", "pmguid000000000000003")
col.db.execute("update cards set type = 2, queue = 2, ivl = 30 where nid = ?", nid)
numeros = baralhos.numeros_dos_baralhos(c, [{"deckName": deck, "lang": "en"}])["decks"][0]
linha("numeros_dos_baralhos (cards,new,young,mature)", (numeros["cards"], numeros["new"], numeros["young"], numeros["mature"]))
vocab = baralhos.vocabulario(c, deck, "en", {})
linha("vocabulario (word, status)", [(p["word"], p["status"]) for p in vocab["words"]])
linha("vocabulario status=mature", [p["word"] for p in baralhos.vocabulario(c, deck, "en", {"status": "mature"})["words"]])

previa = previa_do_cartao.previa_da_nota(c, "pmguid000000000000001")
linha("previa_da_nota: imagem da pasta de mídia virou data:", "data:image/png;base64," in previa["back"] + previa["front"])
linha("previa_do_exemplo (en, intermediario) tem .card no css", ".card" in previa_do_cartao.previa_do_exemplo(c, "en", "intermediario")["css"])
linha("trocar_a_frente(en, lacuna) mudou o tipo", tipo_de_nota.trocar_a_frente(c, "en", "lacuna"))
linha("frases_a_corrigir(en)", c.frases_a_corrigir("en", 5))
linha("pasta de mídia", os.path.relpath(col.media.dir(), pasta))

trava = r"""
import sqlite3, sys
from anki.collection import Collection
caminho = sys.argv[1]
try:
    Collection(caminho).close(); print("Collection(): abriu")
except Exception as erro:
    print("Collection(): %s: %s" % (type(erro).__name__, str(erro).splitlines()[0][:90]))
for modo in ("mode=ro", "mode=ro&immutable=1"):
    try:
        db = sqlite3.connect("file:%s?%s" % (caminho, modo), uri=True)
        print("sqlite3 %s: %s notas" % (modo, db.execute("select count() from notes").fetchone()[0]))
        db.close()
    except Exception as erro:
        print("sqlite3 %s: %s: %s" % (modo, type(erro).__name__, erro))
"""
def outro_processo(rotulo):
    saida = subprocess.run([sys.executable, "-I", "-c", trava, caminho], capture_output=True, text=True, timeout=60)
    for texto in (saida.stdout + saida.stderr).strip().splitlines():
        linha(rotulo, texto)

outro_processo("outro processo, com a coleção aberta aqui")
col.close()
outro_processo("outro processo, depois de fechar aqui")
