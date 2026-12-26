import sys
import unittest
from io import BytesIO
from unittest import mock

import image_utils
from image_utils import AdaptadorDoPillow, UnsupportedImageFormatError, normalize_image_bytes

COM_PILLOW = image_utils.pillow_disponivel()


class FotoQueJaEstaEmWebp(unittest.TestCase):
    def test_o_webp_pedido_como_webp_volta_como_veio(self):
        webp = b"RIFF\x00\x00\x00\x00WEBPVP8 "
        with mock.patch.object(image_utils, "_adaptador", mock.Mock(converter=mock.Mock(side_effect=AssertionError))):
            self.assertEqual(normalize_image_bytes(webp, target_format="webp"), (webp, "image/webp"))


@unittest.skipUnless(COM_PILLOW, "sem Pillow")
class ConversaoDoPillow(unittest.TestCase):
    def test_no_jpeg_a_parte_opaca_mantem_a_cor_e_so_a_transparente_fica_branca(self):
        from PIL import Image

        imagem = Image.new("RGBA", (32, 16), (255, 0, 0, 0))
        imagem.paste((255, 0, 0, 255), (0, 0, 16, 16))
        origem = BytesIO()
        imagem.save(origem, format="PNG")

        saida = Image.open(BytesIO(AdaptadorDoPillow().converter(origem.getvalue(), "JPEG")))

        opaco, vazado = saida.getpixel((4, 8)), saida.getpixel((28, 8))
        self.assertTrue(opaco[0] > 240 and opaco[1] < 20 and opaco[2] < 20, opaco)
        self.assertTrue(min(vazado) > 240, vazado)

    def test_o_png_que_o_pillow_recusa_por_texto_grande_demais_vira_formato_nao_suportado(self):
        from PIL import Image, PngImagePlugin

        texto = PngImagePlugin.PngInfo()
        texto.add_text("comentario", "a" * (PngImagePlugin.MAX_TEXT_CHUNK + 1), zip=True)
        origem = BytesIO()
        Image.new("RGB", (2, 2)).save(origem, format="PNG", pnginfo=texto)

        with self.assertRaises(UnsupportedImageFormatError):
            AdaptadorDoPillow().converter(origem.getvalue(), "JPEG")


class HaPillow(unittest.TestCase):
    def test_sem_o_pillow_instalado_a_resposta_e_nao(self):
        with mock.patch.dict(sys.modules, {"PIL": None}):
            self.assertIs(image_utils.pillow_disponivel(), False)

    def test_com_o_pillow_instalado_a_resposta_e_sim(self):
        with mock.patch.dict(sys.modules, {"PIL": mock.Mock()}):
            self.assertIs(image_utils.pillow_disponivel(), True)


if __name__ == "__main__":
    unittest.main()
