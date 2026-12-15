"""Experimento de ponte-o-que-precisa-do-anki.md: cria uma coleção descartável com o tipo de nota e os Baralhos da Conexão e duas notas, e a FECHA. Imprime o caminho.

Uso: <python com anki> criar_colecao.py <worktree> <pasta vazia>
"""
import os
import sys
import types

sys.path.insert(0, sys.argv[1])
from anki.collection import Collection

from complemento import no_anki, tipo_de_nota
from complemento.motor import send_to_anki
from complemento.nota_a_gravar import FrenteDoCartao, NotaAGravar

caminho = os.path.join(sys.argv[2], "collection.anki2")
col = Collection(caminho)
c = no_anki.ColecaoDoAnki(types.SimpleNamespace(col=col, taskman=types.SimpleNamespace(run_on_main=lambda f: f()), pm=types.SimpleNamespace(name="T", profiles=lambda: ["T"])))
tipo_de_nota.preparar(c)
for guid, frase in (("pmguid000000000000001", "I keep trying"), ("pmguid000000000000002", "She gave up")):
    frente = FrenteDoCartao(("Frase",), send_to_anki.normalize_front(frase, "en"), lambda v: send_to_anki.normalize_front(v, "en"))
    c.gravar_cartao(NotaAGravar("PerpetualMiner::Inglês", "PerpetualMiner Inglês", {"Frase": frase}, (), guid), frente)
col.close()
print("coleção criada e fechada:", caminho)
