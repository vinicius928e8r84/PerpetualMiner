import json
import os

from .audio_do_cartao import AudioDoCartao, VozDeReserva, VozDoGoogle
from .gravacao_de_json import gravar_json
from .imagem_do_cartao import FotosGratis, ImagemDoCartao
from .midia_paga import FalaGuardada
from .motor_do_cartao import EsperasDaOpenai, MotorDoCartao


def _volta_guardada(arquivo):
    try:
        with open(arquivo, encoding="utf-8") as lido:
            return float(json.load(lido)["volta"])
    except (OSError, ValueError, TypeError, KeyError, OverflowError):
        return 0.0


def cota_guardada(fila, folga):
    arquivo = os.path.join(fila.dados.raiz, "cota-das-fotos.json")

    def guardar(volta):
        try:
            gravar_json(arquivo, {"volta": volta})
        except OSError as erro:
            fila.logger.warning("A hora da volta das fotos grátis não foi guardada (%s)", type(erro).__name__)

    return fila.motor.cota_das_fotos.CotaDasFotos(folga, volta=_volta_guardada(arquivo), guardar=guardar)


def motor_do_cartao(fila, servicos, esperas, adaptador_de_imagem=None):
    da_openai = EsperasDaOpenai(esperas.parar, esperas.da_openai)
    reserva = FalaGuardada(fila, VozDeReserva(servicos.openai, fila.tranca, fila.logger))
    audio = AudioDoCartao(fila.motor, fila.logger, VozDoGoogle(servicos.voz, da_openai), reserva)
    cota = cota_guardada(fila, esperas.folga_das_fotos)
    return MotorDoCartao(fila.motor, da_openai, audio, ImagemDoCartao(fila.motor, fila.logger, FotosGratis(servicos.openverse, cota), adaptador_de_imagem))
