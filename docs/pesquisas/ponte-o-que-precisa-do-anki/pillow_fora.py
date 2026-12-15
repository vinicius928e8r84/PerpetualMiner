"""Experimento de ponte-o-que-precisa-do-anki.md: o AdaptadorDoPillow (engine/image_utils.py) converte as mesmas imagens fora do Anki.
Uso: <python com Pillow> pillow_fora.py <worktree> <pasta das imagens>"""
import os, sys
sys.path.insert(0, sys.argv[1])
from engine import image_utils
a = image_utils.AdaptadorDoPillow()
for nome in sorted(os.listdir(sys.argv[2])):
    dados = open(os.path.join(sys.argv[2], nome), "rb").read()
    print("%s: PNG e JPEG viraram %s" % (nome, [image_utils.detect_supported_image_format(a.converter(dados, f)) for f in ("PNG", "JPEG")]))
