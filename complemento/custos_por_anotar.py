import json
import os
import threading
from collections import namedtuple

CustosDoEnvio = namedtuple("CustosDoEnvio", "pasta por_anotar")


def _termina_no_meio_da_linha(caminho):
    try:
        with open(caminho, "rb") as arquivo:
            arquivo.seek(-1, os.SEEK_END)
            return arquivo.read(1) != b"\n"
    except OSError:
        return False


def _anotou(pasta, registro):
    caminho = os.path.join(pasta, "costs.jsonl")
    try:
        os.makedirs(pasta, exist_ok=True)
        comeco = "\n" if _termina_no_meio_da_linha(caminho) else ""
        with open(caminho, "a", encoding="utf-8") as arquivo:
            arquivo.write(comeco + json.dumps(registro, ensure_ascii=False) + "\n")
    except OSError:
        return False
    return True


class CustosPorAnotar:
    def __init__(self):
        self._tranca = threading.Lock()
        self._guardados = []

    def guardar(self, pasta, registro):
        with self._tranca:
            self._guardados.append((os.path.normpath(pasta), registro))

    def anotar_o_que_der(self):
        with self._tranca:
            self._guardados = [guardado for guardado in self._guardados if not _anotou(*guardado)]
            return [registro for _, registro in self._guardados]

    def por_pasta(self):
        separados = {}
        with self._tranca:
            for pasta, registro in self._guardados:
                separados.setdefault(pasta, []).append(registro)
        return separados
