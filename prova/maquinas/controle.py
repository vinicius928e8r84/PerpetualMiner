import os
import time

from anki_real import SAIDA, Mundo, diga

PERGUNTAS = 60
INTERVALO_S = 4


def principal():
    mundo = Mundo("controle")
    demoras, mudas = [], 0
    try:
        mundo.abrir()
        for _ in range(PERGUNTAS):
            inicio = time.monotonic()
            try:
                mundo.no_anki("resultado = 1")
                demoras.append(time.monotonic() - inicio)
            except Exception as erro:
                diga("sem resposta:", repr(erro))
                mudas += 1
            time.sleep(INTERVALO_S)
    finally:
        mundo.acabar()
    lentas = [round(d, 1) for d in demoras if d > 10]
    linha = "Anki SEM a Conexão: %d perguntas à thread principal; sem resposta %d; acima de 10 s %d %s; maior %.1f s" % (
        PERGUNTAS, mudas, len(lentas), lentas, max(demoras or [0]))
    diga(linha)
    os.makedirs(SAIDA, exist_ok=True)
    with open(os.path.join(SAIDA, "controle.md"), "w", encoding="utf-8") as a:
        a.write(linha + "\n")


if __name__ == "__main__":
    principal()
