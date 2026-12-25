import contextlib
import logging
import os
import threading
import time

from complemento import no_anki
from ponte import segredo_do_canal
from ponte.lado_do_anki import LadoDoAnki
from ponte.processo import Ponte

ESPERA_S = 10


class PerfisDeMentira:
    def __init__(self, nomes):
        self._nomes = nomes

    def nomes(self):
        return list(self._nomes)

    def colecao(self, nome):
        return nome


def esperar(condicao, espera_s=ESPERA_S):
    ate = time.monotonic() + espera_s
    while not condicao():
        if time.monotonic() > ate:
            raise AssertionError("não aconteceu em %d s" % espera_s)
        time.sleep(0.01)


@contextlib.contextmanager
def ponte_no_ar(pasta, perfis, leitor):
    ponte = Ponte(pasta, perfis, 0, leitor)
    ouvindo = threading.Event()
    thread = threading.Thread(target=ponte.rodar, args=(lambda _: ouvindo.set(),))
    thread.start()
    try:
        if not ouvindo.wait(ESPERA_S):
            raise AssertionError("a Ponte não ouviu")
        yield ponte
    finally:
        ponte.sair()
        thread.join(ESPERA_S)


def arquivo_do_canal(pasta):
    return segredo_do_canal.caminho(os.path.join(pasta, "user_files"))


def ligar_o_anki(anki, pasta):
    do_anki = no_anki.ColecaoDoAnki(anki)
    lado = LadoDoAnki(arquivo_do_canal(pasta), do_anki, logging.getLogger("ponte.teste"))
    lado.iniciar()
    return do_anki, lado
