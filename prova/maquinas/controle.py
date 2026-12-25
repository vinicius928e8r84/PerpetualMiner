import os
import time

from anki_real import SAIDA, Mundo, diga

PERGUNTAS = 60
INTERVALO_S = 4
LENTA_S = 10


def perguntar(mundo):
    inicio = time.monotonic()
    try:
        mundo.no_anki("resultado = 1")
    except Exception as erro:
        diga("sem resposta:", repr(erro))
        return None
    return time.monotonic() - inicio


def resumo(demoras):
    respondidas = [d for d in demoras if d is not None]
    lentas = [round(d, 1) for d in respondidas if d > LENTA_S]
    return "Anki SEM a Conexão: %d perguntas à thread principal; sem resposta %d; acima de 10 s %d %s; maior %.1f s" % (
        len(demoras), len(demoras) - len(respondidas), len(lentas), lentas, max(respondidas, default=0))


def medir():
    mundo = Mundo("controle")
    demoras = []
    try:
        mundo.abrir()
        for _ in range(PERGUNTAS):
            demoras.append(perguntar(mundo))
            time.sleep(INTERVALO_S)
    finally:
        mundo.acabar()
    return demoras


def principal():
    linha = resumo(medir())
    diga(linha)
    os.makedirs(SAIDA, exist_ok=True)
    with open(os.path.join(SAIDA, "controle.md"), "w", encoding="utf-8") as a:
        a.write(linha + "\n")


if __name__ == "__main__":
    principal()
