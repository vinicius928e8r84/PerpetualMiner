import io

from complemento.motor.image_utils import UnsupportedImageFormatError


def _pillow():
    try:
        from PIL import Image, ImageOps
    except ImportError as erro:
        raise UnsupportedImageFormatError("Pillow is required to convert this image") from erro
    return Image, ImageOps


class AdaptadorPillow:
    def converter(self, dados, formato):
        Image, ImageOps = _pillow()
        try:
            with Image.open(io.BytesIO(dados)) as aberta:
                imagem = ImageOps.exif_transpose(aberta).convert("RGBA")
        except (OSError, SyntaxError, ValueError, Image.DecompressionBombError) as erro:
            raise UnsupportedImageFormatError("not a supported raster image") from erro
        if formato == "JPEG":
            imagem = Image.alpha_composite(Image.new("RGBA", imagem.size, "white"), imagem).convert("RGB")
        saida = io.BytesIO()
        imagem.save(saida, formato)
        return saida.getvalue()
