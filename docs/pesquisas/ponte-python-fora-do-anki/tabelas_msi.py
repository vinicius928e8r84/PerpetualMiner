"""Lê tabelas de um .msi (sem extrair nem executar nada): Property, Directory, File (filtrada) e Registry.

Uso: <python do venv msi> -I tabelas_msi.py <arquivo.msi> [filtro de nome de arquivo]
"""
import re
import sys
from pathlib import Path

import pymsi

PROPRIEDADES = re.compile(r"ALLUSERS|INSTALL|Product|Manufacturer|UpgradeCode|ARP|WIXUI|SCOPE", re.I)


def linhas(pacote, nome):
    tabela = pacote.get(nome)
    return list(tabela.iter()) if tabela is not None else []


def nome_da_pasta(linha):
    alvo = str(linha["DefaultDir"]).split(":")[0]
    return alvo.split("|")[-1]


def caminho_do_diretorio(diretorios, chave):
    partes = []
    while chave:
        linha = diretorios[chave]
        partes.append(nome_da_pasta(linha))
        if linha["Directory_Parent"] == linha["Directory"]:
            break
        chave = linha["Directory_Parent"]
    return "\\".join(reversed(partes))


def mostrar_propriedades(pacote):
    print("== Property")
    for linha in linhas(pacote, "Property"):
        if PROPRIEDADES.search(str(linha["Property"])):
            print(" ", linha["Property"], "=", linha["Value"])


def eh_raiz(chave, linha):
    return linha["Directory_Parent"] in (None, "TARGETDIR", "") or chave == "INSTALLFOLDER"


def mostrar_raizes(diretorios):
    print("== Directory (raiz)")
    for chave, linha in diretorios.items():
        if eh_raiz(chave, linha):
            print(" ", chave, linha["Directory_Parent"], linha["DefaultDir"])


def pasta_do_arquivo(linha, componentes, diretorios):
    componente = componentes.get(linha["Component_"])
    return caminho_do_diretorio(diretorios, componente["Directory_"]) if componente else "?"


def mostrar_arquivos(pacote, diretorios, filtro):
    componentes = {l["Component"]: l for l in linhas(pacote, "Component")}
    arquivos = linhas(pacote, "File")
    print("== File: %d linhas" % len(arquivos))
    for linha in arquivos:
        nome = str(linha["FileName"]).split("|")[-1]
        if filtro and filtro.search(nome):
            pasta = pasta_do_arquivo(linha, componentes, diretorios)
            print("  %s\\%s %s B" % (pasta, nome, linha["FileSize"]))
    print("== soma dos FileSize: %d B" % sum(int(l["FileSize"] or 0) for l in arquivos))


def mostrar_registro(pacote):
    print("== Registry")
    for linha in linhas(pacote, "Registry"):
        print(" ", linha["Root"], linha["Key"], linha["Name"], linha["Value"])


def main():
    filtro = re.compile(sys.argv[2], re.I) if len(sys.argv) > 2 else None
    with pymsi.Package(Path(sys.argv[1])) as pacote:
        mostrar_propriedades(pacote)
        diretorios = {l["Directory"]: l for l in linhas(pacote, "Directory")}
        mostrar_raizes(diretorios)
        mostrar_arquivos(pacote, diretorios, filtro)
        mostrar_registro(pacote)


if __name__ == "__main__":
    main()
