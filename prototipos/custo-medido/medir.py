#!/usr/bin/env python3
import argparse
import os
import sys

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(os.path.dirname(PASTA)))

from chave import conferir_a_chave, conferir_que_a_chave_nao_vazou, ler_a_chave  # noqa: E402
from com_imagem import SAIDA_COM_IMAGEM, ensaio_gratis_forcado, rodada_forcada, rodada_normal  # noqa: E402
from ensaios import SAIDA, SAIDA_PAGA, ensaio_de_centavos, ensaio_gratis, rodada_dos_50  # noqa: E402
from registros import agora_utc, gravar_json  # noqa: E402
from resumo import escrever_resumo  # noqa: E402
from resumo_com_imagem import escrever_o_resumo_com_imagem  # noqa: E402

DESCRICAO = "Mede o custo real de 50 Cartões (#1036) pelo Envio de verdade, sem mudar o produto. Veja o LEIA-ME.md."
MODOS = ("tudo", "gratis", "centavos", "rodada", "resumo", "painel", "com-imagem", "gratis-forcado", "forcada", "normal", "resumo-com-imagem")
MODOS_PAGOS = {"tudo": ("centavos", "rodada"), "centavos": ("centavos",), "rodada": ("rodada",),
               "com-imagem": ("forcada", "normal"), "forcada": ("forcada",), "normal": ("normal",)}
ANTES_DO_PAGO = {"tudo": "gratis", "com-imagem": "gratis-forcado"}


def conferir_o_pillow():
    try:
        import PIL  # noqa: F401
    except ImportError:
        raise SystemExit("Falta o Pillow (as fotos do Openverse viram PNG por ele). Rode `bash prototipos/custo-medido/medir.sh`, que prepara o .venv.")


def refazer_o_resumo(_):
    os.makedirs(SAIDA_PAGA, exist_ok=True)
    escrever_resumo(SAIDA_PAGA)
    print("Resumo em %s" % os.path.join(SAIDA_PAGA, "resumo.md"))


def anotar_o_painel(usd):
    if usd is None:
        raise SystemExit("Uso: medir.py painel <total em US$ que o painel mostrou>")
    os.makedirs(SAIDA_PAGA, exist_ok=True)
    gravar_json(os.path.join(SAIDA_PAGA, "painel.json"), {"usd": float(usd), "em": agora_utc()})
    escrever_resumo(SAIDA_PAGA)
    print("Painel anotado: US$ %.4f. Resumo em %s" % (float(usd), os.path.join(SAIDA_PAGA, "resumo.md")))


def ensaio_gratis_sozinho(_):
    ensaio_gratis()


def ensaio_gratis_forcado_sozinho(_):
    ensaio_gratis_forcado()


def refazer_o_resumo_com_imagem(_):
    os.makedirs(SAIDA_COM_IMAGEM, exist_ok=True)
    escrever_o_resumo_com_imagem(SAIDA_COM_IMAGEM)
    print("Resumo em %s" % os.path.join(SAIDA_COM_IMAGEM, "resumo.md"))


PASSOS_PAGOS = {"centavos": ensaio_de_centavos, "rodada": rodada_dos_50, "forcada": rodada_forcada, "normal": rodada_normal}
SEM_CHAVE = {"gratis": ensaio_gratis_sozinho, "resumo": refazer_o_resumo, "painel": anotar_o_painel,
             "gratis-forcado": ensaio_gratis_forcado_sozinho, "resumo-com-imagem": refazer_o_resumo_com_imagem}


def medir_de_verdade(modo):
    if modo in ANTES_DO_PAGO:
        SEM_CHAVE[ANTES_DO_PAGO[modo]](None)
    conferir_o_pillow()
    chave = ler_a_chave()
    conferir_a_chave(chave)
    try:
        for passo in MODOS_PAGOS[modo]:
            PASSOS_PAGOS[passo](chave)
    finally:
        conferir_que_a_chave_nao_vazou(chave, SAIDA)
    print("Resumo em %s." % os.path.join(SAIDA_COM_IMAGEM if MODOS_PAGOS[modo][0] in ("forcada", "normal") else SAIDA_PAGA, "resumo.md"))


def main(argumentos=None):
    leitor = argparse.ArgumentParser(description=DESCRICAO)
    leitor.add_argument("modo", nargs="?", default="tudo", choices=MODOS)
    leitor.add_argument("usd", nargs="?", type=float, help="o total do painel (modo painel)")
    escolha = leitor.parse_args(argumentos)
    if escolha.modo in SEM_CHAVE:
        SEM_CHAVE[escolha.modo](escolha.usd)
        return
    medir_de_verdade(escolha.modo)


if __name__ == "__main__":
    main()
