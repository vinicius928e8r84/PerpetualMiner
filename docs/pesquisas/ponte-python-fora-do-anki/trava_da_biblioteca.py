"""Experimento: abrir uma coleção com a biblioteca `anki` trava o arquivo para outro processo.

Cria uma coleção sintética numa pasta temporária. Um processo filho a abre com `Collection`
(como a Ponte faria se usasse a biblioteca na coleção da pessoa) e fica parado; o pai tenta
abrir a mesma coleção, como o Anki faria ao abrir o perfil.

Uso: <python com anki> -I trava_da_biblioteca.py
"""
import os
import subprocess
import sys
import tempfile
import time

from anki.collection import Collection

with tempfile.TemporaryDirectory() as pasta:
    caminho = os.path.join(pasta, "collection.anki2")
    Collection(caminho).close()
    filho = subprocess.Popen(
        [sys.executable, "-I", "-c",
         "import sys, time; from anki.collection import Collection; c = Collection(sys.argv[1]); print('filho abriu', flush=True); time.sleep(5); c.close()",
         caminho],
        stdout=subprocess.PIPE, text=True)
    print(filho.stdout.readline().strip())
    try:
        Collection(caminho).close()
        print("o segundo processo abriu: sem trava")
    except Exception as erro:  # o que o Anki veria ao abrir o perfil
        print("o segundo processo falhou:", type(erro).__name__, str(erro)[:120])
    filho.wait()
    time.sleep(0.2)
    Collection(caminho).close()
    print("depois que o filho fechou, abriu normalmente")
