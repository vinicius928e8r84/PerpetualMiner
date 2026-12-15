"""Mostra as tabelas Upgrade, a ordem de RemoveExistingProducts/InstallValidate/InstallFiles e o ProductCode. Só lê.

Uso: <python do venv msi> -I upgrade_msi.py <arquivo.msi>
"""
import sys
from pathlib import Path

import pymsi

ACOES = (
    "InstallValidate", "InstallInitialize", "RemoveExistingProducts", "InstallFiles",
    "InstallFinalize", "FindRelatedProducts", "uninstallOldAnki", "RemoveFiles",
)


def linhas(pacote, nome):
    tabela = pacote.get(nome)
    return list(tabela.iter()) if tabela is not None else []


def mostrar_upgrade(pacote):
    for linha in linhas(pacote, "Upgrade"):
        print("Upgrade", dict(linha))


def mostrar_produto(pacote):
    propriedades = {str(l["Property"]): str(l["Value"]) for l in linhas(pacote, "Property")}
    print("ProductCode", propriedades.get("ProductCode"), "ProductVersion", propriedades.get("ProductVersion"))


def mostrar_sequencia(pacote):
    sequencia = sorted(linhas(pacote, "InstallExecuteSequence"), key=lambda l: int(l["Sequence"] or 0))
    for linha in sequencia:
        if str(linha["Action"]) in ACOES:
            print("seq", linha["Sequence"], linha["Action"], linha["Condition"])


def main():
    pacote = pymsi.Package(Path(sys.argv[1]))
    mostrar_upgrade(pacote)
    mostrar_produto(pacote)
    mostrar_sequencia(pacote)


if __name__ == "__main__":
    main()
