import os
import threading

from registros import gravar_json, ler_json_se_houver


class LivroDoGasto:
    def __init__(self, pasta):
        self.arquivo = os.path.join(pasta, "gasto.json")
        self._tranca = threading.Lock()
        self.dados = ler_json_se_houver(self.arquivo) or {"total_usd": 0.0, "por_modo": {}}
        self._base = self._base_do_modo = 0.0

    @property
    def total(self):
        return float(self.dados["total_usd"])

    def do_modo(self, modo):
        return float(self.dados["por_modo"].get(modo, 0.0))

    def comecar(self, modo):
        with self._tranca:
            self._base, self._base_do_modo = self.total, self.do_modo(modo)
        return self._base

    def anotar(self, modo, total):
        with self._tranca:
            self.dados["total_usd"] = round(total, 6)
            self.dados["por_modo"][modo] = round(self._base_do_modo + total - self._base, 6)
            gravar_json(self.arquivo, self.dados)
