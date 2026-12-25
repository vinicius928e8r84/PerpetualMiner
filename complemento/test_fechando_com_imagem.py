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

COM_UMA_PASTA_QUE_NAO_ACEITA_OUTRO_NOME = FECHAR_COMO_O_ANKI + ESCOLHER_ENTRE_AS_FOTOS + """
def recusar(de, para, **kwargs):
    raise PermissionError(13, "em uso", de)
os.rename = recusar
def escolher(pasta):
    (pasta / "real_0.png").write_bytes(b"x")
    trabalhando.set()
    threading.Event().wait()
fechar_como_o_anki(escolher_entre_as_fotos(escolher))
"""

NO_MEIO_DE_UMA_CONVERSAO = FECHAR_COMO_O_ANKI + ESCOLHER_ENTRE_AS_FOTOS + """
import atexit, time
from complemento.motor import google_images
fechando = threading.Event()
atexit.register(fechando.set)
def escolher(pasta):
    def converter(dados, target_format):
        trabalhando.set()
        fechando.wait(10)
        time.sleep(0.5)
        os.write(1, b"a pasta espera a foto" if pasta.exists() else b"a pasta saiu antes da foto")
        return dados, "image/png"
    google_images._ler = lambda url, limite: b"x" * 32
    google_images.normalize_image_bytes = converter
    google_images.download_candidate({"url": "mock://foto"}, pasta / "real_0.png")
    threading.Event().wait()
fechar_como_o_anki(escolher_entre_as_fotos(escolher))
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
    def fechar(self, programa, de_outro_anki=(), saida=""):
        with tempfile.TemporaryDirectory() as pasta:
            for nome in de_outro_anki:
                os.mkdir(os.path.join(pasta, nome))
                open(os.path.join(pasta, nome, "imagem.png"), "wb").close()
            fechado = subprocess.run([sys.executable, "-c", programa, RAIZ], env=dict(os.environ, TMPDIR=pasta, TEMP=pasta, TMP=pasta),
                                     timeout=60, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
            ficou = {nome: os.listdir(os.path.join(pasta, nome)) for nome in os.listdir(pasta)}
            self.assertEqual((fechado.returncode, fechado.stderr, fechado.stdout, ficou), (0, "", saida, {nome: ["imagem.png"] for nome in de_outro_anki}))

    def test_fechar_enquanto_uma_foto_candidata_e_gravada_nao_deixa_traceback_nem_pasta(self):
        self.fechar(NA_ESCOLHA_ENTRE_AS_FOTOS)

    def test_fechar_enquanto_a_imagem_do_cartao_e_gravada_nao_deixa_traceback_nem_pasta(self):
        self.fechar(NA_IMAGEM_DO_CARTAO)

    def test_fechar_enquanto_o_envio_apaga_a_propria_pasta_nao_deixa_a_pasta_renomeada(self):
        self.fechar(COM_O_ENVIO_JA_APAGANDO_A_PASTA)

    def test_fechar_quando_a_pasta_nao_aceita_outro_nome_apaga_a_pasta_mesmo_assim(self):
        self.fechar(COM_UMA_PASTA_QUE_NAO_ACEITA_OUTRO_NOME)

    def test_fechar_no_meio_de_uma_conversao_so_apaga_a_pasta_depois_que_ela_termina(self):
        self.fechar(NO_MEIO_DE_UMA_CONVERSAO, saida="a pasta espera a foto")

    def test_fechar_no_meio_de_uma_imagem_nao_apaga_as_pastas_de_outro_anki_aberto(self):
        self.fechar(NA_IMAGEM_DO_CARTAO, de_outro_anki=("anki_imgjudge_outro", "perpetualminer_imagem_outro", "perpetualminer_imagem_outro.removing"))

    def test_sem_fechar_o_anki_a_pasta_sai_assim_que_a_imagem_termina(self):
        with image_folder("perpetualminer_imagem_") as pasta:
            (pasta / "imagem.png").write_bytes(b"x")
        self.assertFalse(pasta.exists())


if __name__ == "__main__":
    unittest.main()
