from .audio_do_cartao import AudioDoCartao, VozDeReserva, VozDoGoogle
from .imagem_do_cartao import ImagemDoCartao
from .midia_paga import FalaGuardada, ImagemGuardada
from .motor_do_cartao import EsperasDaOpenai, MotorDoCartao


def motor_do_cartao(fila, servicos, esperas, adaptador_de_imagem=None):
    da_openai = EsperasDaOpenai(esperas.parar, esperas.da_openai)
    reserva = FalaGuardada(fila, VozDeReserva(servicos.openai, fila.tranca, fila.logger))
    audio = AudioDoCartao(fila.motor, fila.logger, VozDoGoogle(servicos.voz, da_openai), reserva)
    imagem = ImagemGuardada(fila, ImagemDoCartao(fila.motor, fila.logger, servicos.openverse, adaptador_de_imagem))
    return MotorDoCartao(fila.motor, da_openai, audio, imagem)
