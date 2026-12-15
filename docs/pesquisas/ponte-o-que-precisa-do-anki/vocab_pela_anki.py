"""Experimento de ponte-o-que-precisa-do-anki.md, parte A: cria uma coleção descartável com Cartões em pontos diferentes e calcula os números dos Baralhos e o
Vocabulário pelo caminho de hoje (no_anki.ColecaoDoAnki, com um mw falso). Fecha a coleção. Imprime JSON.
Uso: <python com anki> vocab_pela_anki.py <worktree> <pasta vazia>"""
import json, os, sys, types
sys.path.insert(0, sys.argv[1])
from anki.collection import Collection
from complemento import baralhos, no_anki, tipo_de_nota
from complemento.motor import send_to_anki
from complemento.nota_a_gravar import FrenteDoCartao, NotaAGravar

caminho = os.path.join(sys.argv[2], "collection.anki2")
col = Collection(caminho)
mw = types.SimpleNamespace(col=col, taskman=types.SimpleNamespace(run_on_main=lambda f: f()), pm=types.SimpleNamespace(name="T", profiles=lambda: ["T"]))
c = no_anki.ColecaoDoAnki(mw)
tipo_de_nota.preparar(c)
frases = [("PerpetualMiner::Inglês", "I keep trying to give up"), ("PerpetualMiner::Inglês", "She gave up smoking"),
          ("PerpetualMiner::Inglês", "They keep on trying"), ("PerpetualMiner::Inglês::Extra", "We look forward to it"),
          ("PerpetualMiner::Inglês::Extra", "He looked it up")]
for n, (baralho, frase) in enumerate(frases):
    frente = FrenteDoCartao(("Frase",), send_to_anki.normalize_front(frase, "en"), lambda v: send_to_anki.normalize_front(v, "en"))
    c.gravar_cartao(NotaAGravar(baralho, "PerpetualMiner Inglês", {"Frase": frase, "Palavra": frase.split()[1]}, (), "pmvocab%013d" % n), frente)
ids = [cid for (cid,) in col.db.all("select id from cards order by id")]
col.db.execute("update cards set type=1, queue=1 where id = ?", ids[1])            # aprendendo
col.db.execute("update cards set type=2, queue=2, ivl=5 where id = ?", ids[2])     # Recente
col.db.execute("update cards set type=2, queue=2, ivl=30 where id = ?", ids[3])    # Maduro
col.db.execute("update cards set type=2, queue=2, ivl=21 where id = ?", ids[4])    # Maduro no limite
pedidos = [{"deckName": "PerpetualMiner::Inglês", "lang": "en"}, {"deckName": "Não existe", "lang": "en"}]
saida = {"nomes": baralhos.nomes_dos_baralhos(c), "numeros": baralhos.numeros_dos_baralhos(c, pedidos),
         "vocabulario": baralhos.vocabulario(c, "PerpetualMiner::Inglês", "en"),
         "maduras": baralhos.vocabulario(c, "PerpetualMiner::Inglês", "en", {"status": "mature"})}
col.close()
print(json.dumps({"caminho": caminho, "saida": saida}, ensure_ascii=False))
