import json
import os
import time


class Diario:
    def __init__(self, pasta, fotografar):
        os.makedirs(pasta, exist_ok=True)
        self.pasta, self.fotografar = pasta, fotografar
        self.inicio, self.linhas = time.time(), []

    def _anotar(self, tipo, texto, **mais):
        n = len(self.linhas) + 1
        linha = {"n": n, "aos": round(time.time() - self.inicio, 1), "tipo": tipo, "texto": texto, **mais}
        self.linhas.append(linha)
        print("  %03d %6.1fs %-8s %s" % (n, linha["aos"], tipo, texto), flush=True)
        if tipo != "nota":
            self.fotografar(os.path.join(self.pasta, "%03d-%s.png" % (n, tipo)))

    def toque(self, texto, onde="chrome", tipo="toque"):
        self._anotar(tipo, texto, onde=onde)

    def digitou(self, texto, letras):
        self._anotar("digitou", texto, letras=letras)

    def viu(self, texto):
        self._anotar("viu", texto)

    def nota(self, texto):
        self._anotar("nota", texto)

    def travou(self, texto):
        self._anotar("trava", texto)

    def espera(self, texto, desde):
        self._anotar("espera", texto, segundos=round(time.time() - desde, 1))

    def contar(self, campo, *valores):
        return sum(linha.get(campo) in valores for linha in self.linhas)

    def travas(self):
        return [linha["texto"] for linha in self.linhas if linha["tipo"] == "trava"]

    def resumo(self, **mais):
        dados = {
            "toques": self.contar("tipo", "toque", "arraste"),
            "toques_no_chrome": self.contar("onde", "chrome"),
            "toques_no_sistema": self.contar("onde", "sistema"),
            "letras": sum(linha.get("letras", 0) for linha in self.linhas),
            "segundos": round(time.time() - self.inicio),
            "travas": self.travas(), **mais,
        }
        print(json.dumps(dados, ensure_ascii=False, indent=1))
        with open(os.path.join(self.pasta, "resumo.json"), "w", encoding="utf-8") as arquivo:
            json.dump({**dados, "linhas": self.linhas}, arquivo, ensure_ascii=False, indent=1)
