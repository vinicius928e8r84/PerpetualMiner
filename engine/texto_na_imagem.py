import logging

LOGGER = logging.getLogger("perpetualminer.motor")

LETRAS_QUE_RECUSAM = 40


def letras_legiveis(trechos) -> int:
    return sum(letra.isalpha() for trecho in trechos or () for letra in trecho)


def texto_demais(ler, imagem) -> bool:
    try:
        letras = letras_legiveis(ler(imagem))
    except Exception as erro:
        LOGGER.warning("texto_na_imagem: a leitura falhou (%s), a imagem segue sem ela", type(erro).__name__)
        return False
    return letras >= LETRAS_QUE_RECUSAM
