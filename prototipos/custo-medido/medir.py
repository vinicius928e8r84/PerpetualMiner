#!/usr/bin/env python3
import argparse
import os
import sys

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(os.path.dirname(PASTA)))

from chave import conferir_a_chave, conferir_que_a_chave_nao_vazou, ler_a_chave  # noqa: E402
from ensaios import SAIDA, SAIDA_PAGA, ensaio_de_centavos, ensaio_gratis, rodada_dos_50  # noqa: E402
from registros import agora_utc, gravar_json  # noqa: E402
from resumo import escrever_resumo  # noqa: E402

DESCRICAO = "Mede o custo real de 50 Cartões (#1036) pelo Envio de verdade, sem mudar o produto. Veja o LEIA-ME.md."
MODOS = ("tudo", "gratis", "centavos", "rodada", "resumo", "painel")
MODOS_PAGOS = {"tudo": ("centavos", "rodada"), "centavos": ("centavos",), "rodada": ("rodada",)}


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


PASSOS_PAGOS = {"centavos": ensaio_de_centavos, "rodada": rodada_dos_50}
SEM_CHAVE = {"gratis": ensaio_gratis_sozinho, "resumo": refazer_o_resumo, "painel": anotar_o_painel}


def medir_de_verdade(modo):
    if modo == "tudo":
        ensaio_gratis()
    conferir_o_pillow()
    chave = ler_a_chave()
    conferir_a_chave(chave)
    try:
        for passo in MODOS_PAGOS[modo]:
            PASSOS_PAGOS[passo](chave)
    finally:
        conferir_que_a_chave_nao_vazou(chave, SAIDA)
    print("Resumo em %s." % os.path.join(SAIDA_PAGA, "resumo.md"))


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
