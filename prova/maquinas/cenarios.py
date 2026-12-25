import os
import sys
import traceback

from anki_real import diga
from conexao import PACOTES
from ida_e_volta import atualizacao_e_volta
from outros_cenarios import conversao, duas_pastas
from placar import conferir, falhas, publicar_o_resumo


def rodar(cenario):
    diga("=====", cenario.__name__)
    try:
        cenario()
    except Exception as erro:
        traceback.print_exc()
        conferir("%s terminou" % cenario.__name__, False, repr(erro))


def principal():
    PACOTES["0.4.58"] = os.path.abspath(sys.argv[1])
    for cenario in (atualizacao_e_volta, conversao, duas_pastas):
        rodar(cenario)
    publicar_o_resumo()
    sys.exit(1 if falhas() else 0)


if __name__ == "__main__":
    principal()
