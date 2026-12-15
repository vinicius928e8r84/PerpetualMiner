"""Experimento: um Python nosso, com a biblioteca `anki` desempacotada numa pasta, desenha a prévia.

Roda igual no Linux, no Mac e no Windows (sem `resource`). Não toca em coleção nenhuma da pessoa:
cria uma coleção de rascunho numa pasta temporária, cria um tipo de nota inventado e desenha um
Cartão efêmero com `new_note` + `ephemeral_card(0).render_output()`, o mesmo caminho de
`complemento/cartoes_do_anki.py`.

Uso: <python> -I previa_portatil.py            (os pacotes já no caminho, pelo ._pth ou pelo venv)
     <python> -I -S previa_portatil.py <pasta>  (acrescenta <pasta> ao sys.path)
"""
import os
import sys
import tempfile
import time

if len(sys.argv) > 1:
    sys.path.append(os.path.abspath(sys.argv[1]))

inicio = time.monotonic()
import sqlite3  # noqa: E402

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
    nota["Verso"] = "an invented sentence"
    saida = nota.ephemeral_card(0).render_output()
    desenhou = time.monotonic() - t1
    colecao.close()

print("python", sys.version.split()[0], "em", sys.executable)
print("anki", anki.buildinfo.version, "| sqlite", sqlite3.sqlite_version, "| site carregado:", "site" in sys.modules,
      "| Qt carregado:", any(m.startswith("PyQt") for m in sys.modules))
print("frente:", saida.question_text)
print("verso:", saida.answer_text)
print("tempos (s): importar %.2f, abrir a coleção de rascunho %.2f, desenhar %.3f" % (importou, abriu, desenhou))
