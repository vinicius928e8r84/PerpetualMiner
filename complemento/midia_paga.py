import base64
import json
import os

from .gravacao_de_json import apagar, gravar_json

IMAGEM, FALAS = ".png", ".falas.json"


def _caminho(fila, job_id, cartao_id, sufixo):
    return os.path.join(fila.pasta_dos_textos(job_id), cartao_id + sufixo)


def esquecer(fila, job_id, cartao_id):
    for sufixo in (IMAGEM, FALAS):
        try:
            apagar(_caminho(fila, job_id, cartao_id, sufixo))
        except OSError as erro:
            if fila.logger:
                fila.logger.warning("Envio %s: não deu para apagar o arquivo %s (%s)", job_id, cartao_id + sufixo, type(erro).__name__)


def _gravar_bytes(caminho, dados):
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    provisorio = caminho + ".novo"
    try:
        with open(provisorio, "wb") as arquivo:
            arquivo.write(dados)
        os.replace(provisorio, caminho)
    except OSError:
        apagar(provisorio)
        raise


class _Guardada:
    def __init__(self, fila, de_quem_paga):
        self.fila, self.de_quem_paga = fila, de_quem_paga

    def _caminho(self, cartao, sufixo):
        return _caminho(self.fila, cartao.job_id, cartao.id, sufixo)

    def _guardar(self, cartao, gravar):
        try:
            with self.fila.tranca:
                if not self.fila.estado(cartao.job_id).get("wiped"):
                    gravar()
        except OSError as erro:
            self.fila.logger.warning("Envio %s: não deu para guardar o que foi pago do Cartão %s (%s)", cartao.job_id, cartao.id, type(erro).__name__)


class ImagemGuardada(_Guardada):
    def imagem(self, cartao, texto, ia, avisar):
        caminho, nome = self._caminho(cartao, IMAGEM), cartao.nome_da_imagem
        dados = self._ler(caminho)
        if dados and self.fila.motor.image_utils.detect_supported_image_format(dados):
            return {nome: dados}, nome
        arquivos, da_nota = self.de_quem_paga.imagem(cartao, texto, ia, avisar)
        if da_nota:
            self._guardar(cartao, lambda: _gravar_bytes(caminho, arquivos[da_nota]))
        return arquivos, da_nota

    def _ler(self, caminho):
        try:
            with open(caminho, "rb") as arquivo:
                return arquivo.read()
        except OSError:
            return None


class FalaGuardada(_Guardada):
    def audio(self, nome, texto, cartao, ia):
        caminho = self._caminho(cartao, FALAS)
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
