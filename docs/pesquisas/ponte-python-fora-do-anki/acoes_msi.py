"""Lista as tabelas de um .msi que apagam arquivos ou rodam ações (RemoveFile, CustomAction, RemoveRegistry).

Só lê o banco do .msi; não extrai nem executa nada.

Uso: <python do venv msi> -I acoes_msi.py <arquivo.msi>
"""
import sys
from pathlib import Path

import pymsi

with pymsi.Package(Path(sys.argv[1])) as pacote:
    for nome in ("RemoveFile", "CustomAction", "RemoveRegistry", "LaunchCondition"):
        tabela = pacote.get(nome)
        if tabela is None:
            print("== %s: não existe" % nome)
            continue
        linhas = list(tabela.iter())
        print("== %s: %d linhas" % (nome, len(linhas)))
        for linha in linhas:
            print("   ", {k: (str(v)[:120] if v is not None else None) for k, v in dict(linha).items()})
