import os
import sys
import time

import conexao_no_mac
import maquina
from diario import Diario
from navegador import Navegador


def no_windows(diario):
    if maquina.seguir(diario, maquina.responde, 300, parado=150):
        return
    diario.travou("A Conexão não subiu sem reiniciar o Anki")
    conexao_no_mac.reabrir_o_anki(diario)


def por_a_conexao(diario, arquivo):
    maquina.marcar_como_baixado(arquivo)

    def abrir_o_arquivo():
        diario.toque("Abrir o arquivo da Conexão que o Chrome baixou")
        maquina.abrir(arquivo)

    desde = time.time()
    abrir_o_arquivo()
    if maquina.MAC:
        conexao_no_mac.terminar(diario, abrir_o_arquivo)
    else:
        no_windows(diario)
    diario.espera("Do arquivo até a Conexão responder", desde)


def por_o_anki(diario, instalador):
    maquina.marcar_como_baixado(instalador)
    diario.toque("Abrir o instalador que o Chrome baixou")
    desde = time.time()
    achado = maquina.instalar(diario, instalador)
    diario.espera("Do instalador até o Anki instalado", desde)
    if not achado:
        raise RuntimeError("o Anki não foi instalado")


def percorrer(diario, navegador, entrada):
    navegador.minerar(entrada)
    navegador.ate_o_passo_do_anki()
    por_o_anki(diario, navegador.baixar_o_anki())
    por_a_conexao(diario, navegador.baixar_a_conexao())
    navegador.pedir_o_codigo()
    codigo = maquina.ler_o_codigo()
    if not codigo:
        diario.travou("O código não apareceu na tela do Anki")
        return False
    diario.viu("O Anki mostrou o código")
    return navegador.digitar_o_codigo(codigo)


def principal(entrada, saidas):
    sys.stdout.reconfigure(encoding="utf-8", line_buffering=True)
    if maquina.achar_o_anki() or os.path.exists(maquina.BASE):
        sys.exit("a máquina já tinha Anki")
    diario = Diario(saidas, maquina.foto)
    navegador = Navegador(diario, os.path.expanduser("~/Downloads"))
    conectado = False
    try:
        conectado = percorrer(diario, navegador, entrada)
    except Exception as erro:
        diario.travou("Parou aqui: " + repr(erro)[:400])
    diario.resumo(entrada=entrada, sistema=sys.platform, conectado=conectado)
    navegador.fechar()
    return conectado


sys.exit(0 if principal(sys.argv[1], os.path.abspath(sys.argv[2])) else 1)
