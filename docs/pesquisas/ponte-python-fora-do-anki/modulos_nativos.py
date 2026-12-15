"""Experimento: quais módulos nativos (.so/.pyd) fora da biblioteca padrão a prévia carrega.

Roda a prévia de `previa_portatil.py` (coleção de rascunho numa pasta temporária, nada da pessoa)
e lista os módulos carregados de arquivos nativos que estão na pasta de pacotes.

Uso: <python> -I -S modulos_nativos.py <pasta de pacotes>
"""
import os
import runpy
import sys

pasta = os.path.abspath(sys.argv[1])
runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), "previa_portatil.py"), run_name="__main__")
nativos = sorted(
    nome for nome, m in list(sys.modules.items())
    if getattr(m, "__file__", None) and m.__file__.startswith(pasta) and m.__file__.endswith((".so", ".pyd"))
)
from google.protobuf.internal import api_implementation  # noqa: E402

print("protobuf:", api_implementation.Type())
print("orjson presente:", "orjson" in sys.modules)
print("módulos nativos da pasta de pacotes:", ", ".join(nativos))
