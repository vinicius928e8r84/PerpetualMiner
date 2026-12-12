import argparse
import json
import os
import re
import sys

RAIZ = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
sys.path.insert(0, RAIZ)

from complemento import empacotar

LINHA_DA_VERSAO = re.compile(r'^VERSAO = "([^"]+)"', re.M)


def versao_do_zip(bytes_do_zip):
    entradas = dict(empacotar._entradas_do_zip(bytes_do_zip, "o que o AnkiWeb serve"))
    achada = LINHA_DA_VERSAO.search(entradas.get("configuracao.py", b"").decode("utf-8", "replace"))
    if not achada:
        raise empacotar.ErroDoAnkiWeb("o arquivo que o AnkiWeb serve não tem a VERSAO em configuracao.py")
    return achada.group(1)


def principal(argumentos):
    leitor = argparse.ArgumentParser(description="Diz a versão e o mod do arquivo que o AnkiWeb serve para a página da Conexão")
    leitor.add_argument("--base", default=empacotar.ANKIWEB)
    leitor.add_argument("--codigo", default=None)
    opcoes = leitor.parse_args(argumentos)
    try:
        mod, bytes_do_zip = empacotar.arquivo_do_ankiweb(opcoes.codigo or empacotar._manifesto()["package"], opcoes.base)
        print(json.dumps({"versao": versao_do_zip(bytes_do_zip), "mod": mod}))
    except empacotar.ErroDoAnkiWeb as erro:
        print(erro, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(principal(sys.argv[1:]))
