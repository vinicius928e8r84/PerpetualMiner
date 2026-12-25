import json
import os
import sys
import traceback

from playwright.sync_api import sync_playwright

import mundo
import credito
import parte1
import parte2e3
import parte4
import tela
from anki_real import SAIDA, diga
from navegador import Navegador

LINHAS = [str(x) for x in range(1, 24)] + ["clique pago", "registro limpo"]


def parte(nome, n, passo, *args):
    diga("=====", nome)
    try:
        return passo(*args)
    except Exception:
        diga("PAROU em", nome, "\n" + traceback.format_exc())
        mundo.linha("parou: " + nome, "a parte chegou ao fim", False)
        diga("Anki:", tela.ler()[:30])
        n.socorro(nome.replace(" ", "-"))
        return None


def tudo(a, n):
    parte("parte 1", n, parte1.rodar, a, n)
    if a.anki is None:
        return
    fotos = parte("partes 2 e 3", n, parte2e3.rodar, a, n)
    if fotos:
        painel, na_pausa = fotos
        parte("clique pago", n, parte2e3.pagar, a, n, painel, na_pausa)
        parte("fechar o Envio", n, parte2e3.fechar_o_envio, painel)
        parte("credito", n, credito.rodar, a)
        parte("parte 4", n, parte4.rodar, n, painel)
    registro = "\n".join(a.registro())
    mundo.linha("registro limpo", "sem exceção no registro do complemento", registro and "Traceback" not in registro, registro[-600:])
    parte("fechar o Anki", n, a.sair)


def as_falhas():
    return [(k, c["nome"]) for k, casos in mundo.PLACAR.items() for c in casos if not c["passou"]]


def resumo():
    diga("===== PLACAR")
    falhas = as_falhas()
    faltam = [x for x in LINHAS if x not in mundo.PLACAR]
    falharam = {k for k, _ in falhas}
    diga("passaram:", [k for k in mundo.PLACAR if k not in falharam])
    diga("FALTAM:", faltam)
    diga("FALHAS:", falhas)
    diga("OBSERVAÇÕES:", *("\n  - " + x for x in mundo.OBSERVACOES))
    with open(os.path.join(SAIDA, "placar.json"), "w", encoding="utf-8") as arquivo:
        json.dump({"linhas": mundo.PLACAR, "observações": mundo.OBSERVACOES}, arquivo, ensure_ascii=False, indent=1)
    return bool(faltam or falhas)


def principal():
    os.makedirs(SAIDA, exist_ok=True)
    diga("permissões:", tela.permissoes(), "janelas:", tela.titulos())
    tela.foto("00-antes-de-tudo")
    a = mundo.Zerado()
    with sync_playwright() as pw:
        n = Navegador(pw, a.raiz)
        try:
            tudo(a, n)
        finally:
            diga("erros de página:", n.erros)
            a.guardar_os_logs()
            falhou = resumo()
            n.fechar()
    a.acabar_os_servicos()
    sys.exit(falhou)


if __name__ == "__main__":
    principal()
