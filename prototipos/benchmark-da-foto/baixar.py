#!/usr/bin/env python3
"""Baixa e guarda em cache/fotos as fotos que os juízes vão ver (grátis): a miniatura de todas e a original da busca de hoje."""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PASTA)
import juizes  # noqa: E402


def _tarefas():
    dados = json.load(open(os.path.join(PASTA, "resultados.json"), encoding="utf-8"))
    vistas, tarefas = set(), []
    for cartao in dados["cartoes"]:
        for fonte, bloco in cartao["fontes"].items():
            for c in bloco["candidatas"]:
                for qual in ("miniatura", "original") if fonte == "openverse_hoje" else ("miniatura",):
                    if (c[qual], qual) not in vistas:
                        vistas.add((c[qual], qual))
                        tarefas.append((c, qual))
    return tarefas


def main():
    tarefas = _tarefas()
    with ThreadPoolExecutor(6) as pool:
        feitas = list(pool.map(lambda t: juizes.foto_guardada(*t), tarefas))
    faltam = [t[0]["miniatura"] for t, f in zip(tarefas, feitas) if f is None]
    print("%d fotos pedidas, %d não baixaram" % (len(tarefas), len(faltam)))
    for url in faltam[:20]:
        print("  falhou:", url)


if __name__ == "__main__":
    main()
