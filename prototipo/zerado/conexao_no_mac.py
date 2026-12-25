import maquina

SE_PERDEU = "No Mac, a primeira abertura do Anki perde o arquivo: ele pergunta o idioma e não pergunta da Conexão"


def reabrir_o_anki(diario):
    diario.toque("Fechar o Anki", onde="sistema")
    maquina.fechar_o_anki()
    diario.toque("Abrir o Anki de novo", onde="sistema")
    maquina.abrir(maquina.achar_o_anki())
    maquina.seguir(diario, maquina.responde, 120, parado=60)


def terminar(diario, abrir_de_novo):
    if maquina.seguir(diario, maquina.responde, 120, parado=30):
        return
    diario.travou(SE_PERDEU)
    abrir_de_novo()
    if not maquina.seguir(diario, maquina.responde, 60, parado=20):
        reabrir_o_anki(diario)
