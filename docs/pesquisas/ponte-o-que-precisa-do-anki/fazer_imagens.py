"""Experimento de ponte-o-que-precisa-do-anki.md: gera imagens de teste (JPEG, WEBP, GIF e PNG com transparência) com o Pillow, numa pasta dada.
Uso: <python com Pillow> fazer_imagens.py <pasta vazia>"""
import os
import sys

from PIL import Image

pasta = sys.argv[1]
os.makedirs(pasta, exist_ok=True)
rgb = Image.new("RGB", (64, 48), (200, 30, 30))
rgb.save(os.path.join(pasta, "foto.jpg"), "JPEG")
rgb.save(os.path.join(pasta, "foto.webp"), "WEBP")
rgb.convert("P").save(os.path.join(pasta, "foto.gif"), "GIF")
Image.new("RGBA", (64, 48), (0, 0, 255, 0)).save(os.path.join(pasta, "transparente.png"), "PNG")
print(sorted(os.listdir(pasta)))
