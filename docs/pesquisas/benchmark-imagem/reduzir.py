"""Imagens menores: 768 px para o juiz forte (pedido do chefe em 15/12) e ~400 px para a página que vai ao git.

Precisa do Pillow (a única dependência fora da biblioteca padrão; só para imagens de verdade:
o simulador desenha SVG, que passa como está). As originais ficam só no disco, em saida/.
"""
import io
from pathlib import Path

LADO_DA_PAGINA = 400
QUALIDADE_DO_JUIZ = 88
QUALIDADE_DA_PAGINA = 78


def _pillow():
    try:
        from PIL import Image
    except ImportError:
        raise SystemExit("Falta o Pillow para reduzir imagens de verdade: rode com um Python que o tenha "
                         "(por exemplo: uv run --with pillow python3 gerar.py ...).") from None
    return Image


def _aberta(caminho):
    imagem = _pillow().open(caminho)
    imagem.load()
    if imagem.mode not in ("RGB", "L"):
        fundo = _pillow().new("RGB", imagem.size, (255, 255, 255))
        fundo.paste(imagem.convert("RGBA"), mask=imagem.convert("RGBA").getchannel("A"))
        return fundo
    return imagem.convert("RGB")


def jpeg_de(caminho, lado, qualidade=QUALIDADE_DO_JUIZ):
    """Os bytes JPEG da imagem com o lado maior em `lado` px (nunca aumenta)."""
    imagem = _aberta(caminho)
    imagem.thumbnail((lado, lado), _pillow().LANCZOS)
    saida = io.BytesIO()
    imagem.save(saida, "JPEG", quality=qualidade, optimize=True)
    return saida.getvalue()


def para_a_pagina(origem: Path, destino: Path):
    """A cópia pequena (webp, ~400 px) que a página mostra e que pode ir ao git. Refaz só se faltar."""
    if destino.exists() and destino.stat().st_mtime >= origem.stat().st_mtime:
        return destino
    destino.parent.mkdir(parents=True, exist_ok=True)
    imagem = _aberta(origem)
    imagem.thumbnail((LADO_DA_PAGINA, LADO_DA_PAGINA), _pillow().LANCZOS)
    imagem.save(destino, "WEBP", quality=QUALIDADE_DA_PAGINA, method=6)
    return destino
