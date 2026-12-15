"""A tabela do benchmark (#1044), em três arquivos que cabem no limite de tamanho dos ganchos:

  ajustes.json            à mão: contas, régua de #1041, juiz forte, Cartões de cada fase
  modelos-openrouter.json gerado por catalogo.py: os modelos da OpenRouter
  modelos-fal.json        gerado por catalogo.py: os modelos da fal
"""
import json
from pathlib import Path

AQUI = Path(__file__).resolve().parent
AJUSTES = AQUI / "ajustes.json"
LISTAS = {"openrouter": AQUI / "modelos-openrouter.json", "fal": AQUI / "modelos-fal.json"}


def ler_json(caminho):
    return json.loads(caminho.read_text(encoding="utf-8"))


def carregar():
    """Os ajustes com a chave 'modelos' juntando as duas listas, como o resto do protótipo espera."""
    tabela = ler_json(AJUSTES)
    tabela["modelos"] = [modelo for caminho in LISTAS.values() for modelo in ler_json(caminho)["modelos"]]
    return tabela
