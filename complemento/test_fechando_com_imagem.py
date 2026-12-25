import os
import subprocess
import sys
import tempfile
import unittest

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, RAIZ)

from complemento.motor.google_images import image_folder

FECHAR_COMO_O_ANKI = """
import os, sys, threading
sys.path.insert(0, sys.argv[1])
trabalhando = threading.Event()
def fechar_como_o_anki(trabalho):
    threading.Thread(target=trabalho, daemon=True).start()
    if not trabalhando.wait(10):
        sys.exit(3)
    sys.excepthook = None
"""

ESCOLHER_ENTRE_AS_FOTOS = """
from complemento.motor import image_real_first
def escolher_entre_as_fotos(trabalho):
    escolha = image_real_first.RealFirst.__new__(image_real_first.RealFirst)
    escolha.policy = image_real_first.GenerationPolicy()
    escolha.collected = [{}]
    escolha._search = lambda: None
    escolha._choose_among_downloads = trabalho
    return escolha.choose
"""

UMA_GRAVACAO_CHEGA_QUANDO_A_PASTA_VAI_SER_APAGADA = FECHAR_COMO_O_ANKI + """
apagando, gravou = threading.Event(), threading.Event()
apagar_a_pasta = os.rmdir
def a_gravacao_chega_antes_de_a_pasta_sair(caminho, *args, **kwargs):
    if os.path.basename(os.fsdecode(caminho)).startswith(("anki_imgjudge_", "perpetualminer_imagem_")):
        apagando.set()
        gravou.wait(10)
    return apagar_a_pasta(caminho, *args, **kwargs)
os.rmdir = a_gravacao_chega_antes_de_a_pasta_sair
def gravar_uma_foto_atrasada(pasta):
    trabalhando.set()
    apagando.wait()
    try:
        (pasta / "atrasada.png").write_bytes(b"x")
    except OSError:
        pass
    gravou.set()
    threading.Event().wait()
"""

NA_ESCOLHA_ENTRE_AS_FOTOS = UMA_GRAVACAO_CHEGA_QUANDO_A_PASTA_VAI_SER_APAGADA + ESCOLHER_ENTRE_AS_FOTOS + """
fechar_como_o_anki(escolher_entre_as_fotos(gravar_uma_foto_atrasada))
"""

COM_O_ENVIO_JA_APAGANDO_A_PASTA = FECHAR_COMO_O_ANKI + ESCOLHER_ENTRE_AS_FOTOS + """
apagar_a_pasta = os.rmdir
def o_envio_para_antes_de_a_pasta_sair(caminho, *args, **kwargs):
    if threading.current_thread() is not threading.main_thread():
        trabalhando.set()
        threading.Event().wait()
    return apagar_a_pasta(caminho, *args, **kwargs)
os.rmdir = o_envio_para_antes_de_a_pasta_sair
fechar_como_o_anki(escolher_entre_as_fotos(lambda pasta: (pasta / "real_0.png").write_bytes(b"x")))
"""

NA_IMAGEM_DO_CARTAO = UMA_GRAVACAO_CHEGA_QUANDO_A_PASTA_VAI_SER_APAGADA + """
from types import SimpleNamespace as N
from complemento.imagem_do_cartao import ImagemDoCartao
pipeline = N(real_first=lambda stem, prompt, destino, generation_policy: gravar_uma_foto_atrasada(destino.parent))
motor = N(image_utils=N(usar_adaptador=lambda adaptador: None), image_pipeline=N(build=lambda *a: pipeline), extract_prompts=N(card_prompt=lambda texto: ""))
cartao = N(id="1-0", pedido={"imageSource": "1"}, config={"paths": {"output_dir": ".", "log_dir": "."}})
ia = N(para_a_imagem=lambda: (object(), None))
fechar_como_o_anki(lambda: ImagemDoCartao(motor, None, "", object())._escolher_a_imagem(cartao, "", ia))
"""


class FecharOAnkiNoMeioDaImagem(unittest.TestCase):
    def fechar(self, programa):
        with tempfile.TemporaryDirectory() as pasta:
            fechado = subprocess.run([sys.executable, "-c", programa, RAIZ], env=dict(os.environ, TMPDIR=pasta, TEMP=pasta, TMP=pasta),
                                     timeout=60, stderr=subprocess.PIPE, text=True)
            self.assertEqual((fechado.returncode, fechado.stderr, os.listdir(pasta)), (0, "", []))

    def test_fechar_enquanto_uma_foto_candidata_e_gravada_nao_deixa_traceback_nem_pasta(self):
        self.fechar(NA_ESCOLHA_ENTRE_AS_FOTOS)

    def test_fechar_enquanto_a_imagem_do_cartao_e_gravada_nao_deixa_traceback_nem_pasta(self):
        self.fechar(NA_IMAGEM_DO_CARTAO)

    def test_fechar_enquanto_o_envio_apaga_a_propria_pasta_nao_deixa_a_pasta_renomeada(self):
        self.fechar(COM_O_ENVIO_JA_APAGANDO_A_PASTA)

    def test_sem_fechar_o_anki_a_pasta_sai_assim_que_a_imagem_termina(self):
        with image_folder("perpetualminer_imagem_") as pasta:
            (pasta / "imagem.png").write_bytes(b"x")
        self.assertFalse(pasta.exists())


if __name__ == "__main__":
    unittest.main()
