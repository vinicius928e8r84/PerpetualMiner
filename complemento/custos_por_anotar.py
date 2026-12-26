import json
import logging
import os
import threading
from collections import namedtuple

from .configuracao import NOME_DO_LOGGER

CustosDoEnvio = namedtuple("CustosDoEnvio", "pasta por_anotar")


def _termina_no_meio_da_linha(caminho):
    try:
        with open(caminho, "rb") as arquivo:
            arquivo.seek(-1, os.SEEK_END)
            return arquivo.read(1) != b"\n"
    except OSError:
        return False


def anotou(pasta, registro):
    caminho = os.path.join(pasta, "costs.jsonl")
    try:
        os.makedirs(pasta, exist_ok=True)
        comeco = "\n" if _termina_no_meio_da_linha(caminho) else ""
        with open(caminho, "a", encoding="utf-8") as arquivo:
            arquivo.write(comeco + json.dumps(registro, ensure_ascii=False) + "\n")
    except OSError:
        return False
    return True


def _e_um_guardado(item):
    return isinstance(item, list) and [type(parte) for parte in item] == [str, dict]


def _ler_os_guardados(arquivo):
    try:
        with open(arquivo, encoding="utf-8") as lido:
            itens = json.load(lido)
    except (OSError, ValueError):
        return []
    return [tuple(item) for item in itens if _e_um_guardado(item)] if isinstance(itens, list) else []


class CustosPorAnotar:
    def __init__(self, arquivo=None):
        self._tranca = threading.Lock()
        self._arquivo = arquivo
        self._guardados = _ler_os_guardados(arquivo) if arquivo else []

    def _gravar_os_guardados(self):
        if not self._arquivo:
            return
        provisorio = self._arquivo + ".novo"
        try:
            with open(provisorio, "w", encoding="utf-8") as arquivo:
                json.dump(self._guardados, arquivo, ensure_ascii=False)
            os.replace(provisorio, self._arquivo)
        except OSError as erro:
            logging.getLogger(NOME_DO_LOGGER).warning("Os custos por anotar não puderam ir para o disco (%s); valem só até o Anki fechar", type(erro).__name__)

    def guardar(self, pasta, registro):
        with self._tranca:
            self._guardados.append((os.path.normpath(pasta), registro))
            self._gravar_os_guardados()

    def anotar_o_que_der(self):
        with self._tranca:
            faltam = [guardado for guardado in self._guardados if not anotou(*guardado)]
            if len(faltam) < len(self._guardados):
                self._guardados = faltam
                self._gravar_os_guardados()
            return [registro for _, registro in faltam]

    def por_pasta(self):
        separados = {}
        with self._tranca:
            for pasta, registro in self._guardados:
                separados.setdefault(pasta, []).append(registro)
        return separados
