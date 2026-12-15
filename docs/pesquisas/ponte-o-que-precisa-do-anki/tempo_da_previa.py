"""Experimento de ponte-o-que-precisa-do-anki.md: quanto custa a prévia de exemplo numa coleção descartável, só com a biblioteca `anki` (sem aqt).
Uso: <python com anki> tempo_da_previa.py <worktree>"""
import os, sys, tempfile, time, types
sys.path.insert(0, sys.argv[1])
t0 = time.perf_counter()
from anki.collection import Collection
from complemento import no_anki, previa_do_cartao
t1 = time.perf_counter()
with tempfile.TemporaryDirectory() as pasta:
    col = Collection(os.path.join(pasta, "c.anki2"))
    c = no_anki.ColecaoDoAnki(types.SimpleNamespace(col=col, taskman=types.SimpleNamespace(run_on_main=lambda f: f()), pm=types.SimpleNamespace(name="T", profiles=lambda: ["T"])))
    t2 = time.perf_counter()
    previa = previa_do_cartao.previa_do_exemplo(c, "en", "intermediario")
    t3 = time.perf_counter()
    previa_do_cartao.previa_do_exemplo(c, "en", "intermediario")
    t4 = time.perf_counter()
    col.close()
print("importar anki+complemento %.2fs | abrir coleção nova %.2fs | 1ª prévia (cria o tipo) %.3fs | 2ª prévia do mesmo tipo (já existe) %.3fs" % (t1 - t0, t2 - t1, t3 - t2, t4 - t3))
