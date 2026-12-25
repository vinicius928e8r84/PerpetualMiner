import importlib.util
import io
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento.motor.image_utils import UnsupportedImageFormatError
from ponte.imagem_pelo_pillow import AdaptadorPillow

LIXO = (b"isto nao e uma imagem" * 5, b"\xff\xd8\xff\xe0" + b"\x00" * 40, b"")


@unittest.skipUnless(os.environ.get("PM_EXIGE_ANKI") or importlib.util.find_spec("PIL"), "precisa do Pillow (o workflow da Ponte o instala)")
class OPillowTrataAImagemComoOQt(unittest.TestCase):
    def setUp(self):
        from PIL import Image

        self.Image = Image

    def codificar(self, imagem, formato, **opcoes):
        saida = io.BytesIO()
        imagem.save(saida, formato, **opcoes)
        return saida.getvalue()

    def converter(self, dados, formato):
        return self.Image.open(io.BytesIO(AdaptadorPillow().converter(dados, formato)))

    def test_um_jpeg_vira_um_png_do_mesmo_tamanho_e_da_mesma_cor(self):
        feito = self.converter(self.codificar(self.Image.new("RGB", (6, 4), (200, 30, 40)), "JPEG"), "PNG")
        self.assertEqual((feito.format, feito.size), ("PNG", (6, 4)))
        self.assertTrue(all(abs(a - b) < 12 for a, b in zip(feito.convert("RGB").getpixel((3, 2)), (200, 30, 40))))

    def test_a_foto_deitada_pelo_exif_sai_em_pe(self):
        exif = self.Image.Exif()
        exif[0x0112] = 6
        self.assertEqual(self.converter(self.codificar(self.Image.new("RGB", (8, 4), (10, 200, 10)), "JPEG", exif=exif), "PNG").size, (4, 8))

    def test_o_png_transparente_vira_jpeg_sobre_o_branco(self):
        feito = self.converter(self.codificar(self.Image.new("RGBA", (4, 4), (0, 0, 0, 0)), "PNG"), "JPEG")
        self.assertEqual(feito.format, "JPEG")
        self.assertGreater(min(feito.getpixel((2, 2))), 240)

    def test_o_que_nao_e_imagem_e_recusado(self):
        for lixo in LIXO:
            with self.subTest(lixo[:8]), self.assertRaises(UnsupportedImageFormatError):
                AdaptadorPillow().converter(lixo, "PNG")

    def test_uma_imagem_que_explode_na_memoria_e_recusada(self):
        grande = self.codificar(self.Image.new("RGB", (100, 100), "white"), "PNG")
        with mock.patch.object(self.Image, "MAX_IMAGE_PIXELS", 100), self.assertRaises(UnsupportedImageFormatError):
            AdaptadorPillow().converter(grande, "PNG")


class SemOPillowNaoHaConversao(unittest.TestCase):
    def test_sem_o_pillow_a_conversao_e_recusada_com_o_erro_de_sempre(self):
        with mock.patch.dict(sys.modules, {"PIL": None}), self.assertRaises(UnsupportedImageFormatError):
            AdaptadorPillow().converter(LIXO[1], "PNG")


if __name__ == "__main__":
    unittest.main()
