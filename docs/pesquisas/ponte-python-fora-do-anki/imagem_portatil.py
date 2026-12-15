"""Experimento: a imagem do Cartão pelo Pillow, num Python sem `site` e com os pacotes numa pasta solta.

Gera um PNG com transparência na memória e o converte em JPEG e em PNG com o Pillow, como o
adaptador do Pillow da pesquisa "o que precisa do Anki" (`pillow_fora.py`). Não usa Qt.

Uso: <python> -I -S imagem_portatil.py <pasta com o Pillow aberto>
"""
import io
import sys
import time

sys.path.append(sys.argv[1])
inicio = time.monotonic()
from PIL import Image  # noqa: E402
import PIL  # noqa: E402

importou = time.monotonic() - inicio
origem = Image.new("RGBA", (64, 48), (200, 30, 30, 128))
png = io.BytesIO()
origem.save(png, "PNG")
lida = Image.open(io.BytesIO(png.getvalue()))
jpeg = io.BytesIO()
lida.convert("RGB").save(jpeg, "JPEG", quality=85)
print("python", sys.version.split()[0], "| Pillow", PIL.__version__, "| site carregado:", "site" in sys.modules)
print("PNG -> JPEG:", len(jpeg.getvalue()), "bytes, começa com", jpeg.getvalue()[:3].hex())
print("Qt carregado:", any(m.startswith("PyQt") for m in sys.modules), "| importar: %.2f s" % importou)
