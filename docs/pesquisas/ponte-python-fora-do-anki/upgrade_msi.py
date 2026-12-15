"""Mostra as tabelas Upgrade, a ordem de RemoveExistingProducts/InstallValidate/InstallFiles e o ProductCode. Só lê.

Uso: <python do venv msi> -I upgrade_msi.py <arquivo.msi>
"""
import sys
from pathlib import Path

import pymsi

pacote = pymsi.Package(Path(sys.argv[1]))
for nome in ("Upgrade",):
    t = pacote.get(nome)
    for linha in (t.iter() if t is not None else []):
        print(nome, dict(linha))
prop = {str(l["Property"]): str(l["Value"]) for l in pacote.get("Property").iter()}
print("ProductCode", prop.get("ProductCode"), "ProductVersion", prop.get("ProductVersion"))
seq = pacote.get("InstallExecuteSequence")
for l in sorted(seq.iter(), key=lambda l: int(l["Sequence"] or 0)):
    if str(l["Action"]) in ("InstallValidate", "InstallInitialize", "RemoveExistingProducts", "InstallFiles", "InstallFinalize", "FindRelatedProducts", "uninstallOldAnki", "RemoveFiles"):
        print("seq", l["Sequence"], l["Action"], l["Condition"])
