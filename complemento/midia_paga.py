import base64
import json
import os

from .gravacao_de_json import apagar, gravar_json

FALAS = ".falas.json"


def _caminho(fila, job_id, cartao_id, sufixo):
    return os.path.join(fila.pasta_dos_textos(job_id), cartao_id + sufixo)


def esquecer(fila, job_id, cartao_id):
    try:
        apagar(_caminho(fila, job_id, cartao_id, FALAS))
    except OSError as erro:
        if fila.logger:
            fila.logger.warning("Envio %s: não deu para apagar o arquivo %s (%s)", job_id, cartao_id + FALAS, type(erro).__name__)


class FalaGuardada:
    def __init__(self, fila, de_quem_paga):
        self.fila, self.de_quem_paga = fila, de_quem_paga

    def _guardar(self, cartao, gravar):
        try:
            with self.fila.tranca:
                if not self.fila.estado(cartao.job_id).get("wiped"):
                    gravar()
        except OSError as erro:
            self.fila.logger.warning("Envio %s: não deu para guardar o que foi pago do Cartão %s (%s)", cartao.job_id, cartao.id, type(erro).__name__)

    def audio(self, nome, texto, cartao, ia):
        caminho = _caminho(self.fila, cartao.job_id, cartao.id, FALAS)
        guardada = self._ler(caminho).get(texto)
        if guardada:
            return base64.b64decode(guardada)
        audio = self.de_quem_paga.audio(nome, texto, cartao, ia)
        if audio:
            em_texto = base64.b64encode(audio).decode("ascii")
            self._guardar(cartao, lambda: gravar_json(caminho, dict(self._ler(caminho), **{texto: em_texto})))
        return audio

    def _ler(self, caminho):
        try:
            with open(caminho, encoding="utf-8") as arquivo:
                return json.load(arquivo)
        except (OSError, ValueError):
            return {}
