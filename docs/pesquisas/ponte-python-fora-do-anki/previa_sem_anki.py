"""Experimento: a prévia de um Cartão com a biblioteca `anki` fora do Anki, sem Qt.

Cria uma coleção de rascunho numa pasta temporária (nada do dono), cria um tipo de nota
com dois campos, e desenha um Cartão efêmero, o mesmo caminho de `complemento/cartoes_do_anki.py`
(`new_note` + `ephemeral_card(0).render_output()`). Mede tempo e memória.

Uso: <python com anki> -I previa_sem_anki.py
"""
import os
import resource
import sys
import tempfile
import time

inicio = time.monotonic()
from anki.collection import Collection  # noqa: E402
import anki.buildinfo  # noqa: E402

importou = time.monotonic() - inicio

with tempfile.TemporaryDirectory() as pasta:
    t0 = time.monotonic()
    colecao = Collection(os.path.join(pasta, "rascunho.anki2"))
    abriu = time.monotonic() - t0
    modelos = colecao.models
    modelo = modelos.new("Tipo de rascunho")
    for nome in ("Frente", "Verso"):
        modelos.add_field(modelo, modelos.new_field(nome))
    molde = modelos.new_template("Cartão 1")
    molde["qfmt"] = "<div class=f>{{Frente}}</div>"
    molde["afmt"] = "{{FrontSide}}<hr id=answer>{{Verso}}"
    modelos.add_template(modelo, molde)
    modelo["css"] = ".f { font-size: 30px; }"
    modelos.add(modelo)
    t1 = time.monotonic()
    nota = colecao.new_note(modelos.by_name("Tipo de rascunho"))
    nota["Frente"] = "uma frase inventada"
    nota["Verso"] = "a invented sentence"
    saida = nota.ephemeral_card(0).render_output()
    desenhou = time.monotonic() - t1
    colecao.close()

print("python", sys.version.split()[0], "anki", anki.buildinfo.version, "Qt carregado:", any(m.startswith("PyQt") for m in sys.modules))
print("frente:", saida.question_text)
print("verso:", saida.answer_text)
print("css:", saida.css_text().strip()[:60] if callable(getattr(saida, "css_text", None)) else saida.css.strip()[:60])
print("tempos (s): importar %.2f, abrir a coleção de rascunho %.2f, desenhar %.3f" % (importou, abriu, desenhou))
print("memória máxima (MB): %.0f" % (resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024))
