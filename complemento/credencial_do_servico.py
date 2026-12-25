import json
import os
import threading

from .chaves import gravar_so_do_dono

ARQUIVO = "servico.json"


class CredencialDoServico:
    def __init__(self, pasta):
        self._arquivo = os.path.join(pasta, ARQUIVO)
        self._tranca = threading.Lock()

    def guardar(self, credencial):
        if not isinstance(credencial, str) or not credencial:
            raise ValueError("credencial_invalida")
        with self._tranca:
            gravar_so_do_dono(self._arquivo, {"credencial": credencial})

    def ler(self):
        try:
            with open(self._arquivo, encoding="utf-8") as arquivo:
                guardada = json.load(arquivo)["credencial"]
        except (OSError, ValueError, KeyError, TypeError):
            return None
        return guardada if isinstance(guardada, str) and guardada else None

    def apagar(self):
        with self._tranca:
            for caminho in (self._arquivo, self._arquivo + ".novo"):
                try:
                    os.remove(caminho)
                except FileNotFoundError:
                    pass
