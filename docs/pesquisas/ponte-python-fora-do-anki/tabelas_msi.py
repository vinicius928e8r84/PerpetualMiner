"""Lê tabelas de um .msi (sem extrair nem executar nada): Property, Directory, File (filtrada) e Registry.

Uso: <python do venv msi> -I tabelas_msi.py <arquivo.msi> [filtro de nome de arquivo]
"""
import re
import sys
from pathlib import Path

import pymsi


def linhas(pacote, nome):
    tabela = pacote.get(nome)
    return list(tabela.iter()) if tabela is not None else []


def caminho_do_diretorio(diretorios, chave):
    partes = []
    while chave:
        linha = diretorios[chave]
        alvo = str(linha["DefaultDir"]).split(":")[0]
        nome = alvo.split("|")[-1]
        partes.append(nome)
        chave = linha["Directory_Parent"]
        if chave == linha["Directory"]:
            break
    return "\\".join(reversed(partes))


def main():
    arquivo = Path(sys.argv[1])
    filtro = re.compile(sys.argv[2], re.I) if len(sys.argv) > 2 else None
    with pymsi.Package(arquivo) as pacote:
        print("== Property")
        for linha in linhas(pacote, "Property"):
            if re.search(r"ALLUSERS|INSTALL|Product|Manufacturer|UpgradeCode|ARP|WIXUI|SCOPE", str(linha["Property"]), re.I):
                print(" ", linha["Property"], "=", linha["Value"])
        diretorios = {l["Directory"]: l for l in linhas(pacote, "Directory")}
        print("== Directory (raiz)")
        for chave, linha in diretorios.items():
            if linha["Directory_Parent"] in (None, "TARGETDIR", "") or chave in ("INSTALLFOLDER",):
                print(" ", chave, linha["Directory_Parent"], linha["DefaultDir"])
        componentes = {l["Component"]: l for l in linhas(pacote, "Component")}
        arquivos = linhas(pacote, "File")
        print("== File: %d linhas" % len(arquivos))
        total = 0
        for linha in arquivos:
            total += int(linha["FileSize"] or 0)
            nome = str(linha["FileName"]).split("|")[-1]
            if filtro and filtro.search(nome):
                comp = componentes.get(linha["Component_"])
                pasta = caminho_do_diretorio(diretorios, comp["Directory_"]) if comp else "?"
                print("  %s\\%s %s B" % (pasta, nome, linha["FileSize"]))
        print("== soma dos FileSize: %d B" % total)
        print("== Registry")
        for linha in linhas(pacote, "Registry"):
            print(" ", linha["Root"], linha["Key"], linha["Name"], linha["Value"])


if __name__ == "__main__":
    main()
