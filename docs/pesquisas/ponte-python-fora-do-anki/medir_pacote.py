"""Mede uma Ponte montada: soma os arquivos de várias pastas e o tamanho de um .zip (deflate 9) com elas.

Não grava o zip em disco: conta os bytes num arquivo descartável em memória. Links simbólicos entram como links.
Uso: python3 -I medir_pacote.py <pasta> [<pasta> ...]
"""
import io
import os
import sys
import zipfile


def arquivos_da_pasta(pasta):
    for d, _, nomes in os.walk(pasta):
        for nome in nomes:
            yield os.path.join(d, nome)


def juntar_link(zipado, caminho, nome):
    info = zipfile.ZipInfo(nome)
    info.external_attr = 0o120777 << 16
    alvo = os.readlink(caminho)
    zipado.writestr(info, alvo)
    return len(alvo)


def juntar_arquivo(zipado, caminho, nome):
    zipado.write(caminho, nome)
    return os.path.getsize(caminho)


def juntar(zipado, caminho, nome):
    if os.path.islink(caminho):
        return juntar_link(zipado, caminho, nome)
    return juntar_arquivo(zipado, caminho, nome)


def juntar_pasta(zipado, pasta):
    base = os.path.basename(os.path.normpath(pasta))
    total = 0
    for caminho in arquivos_da_pasta(pasta):
        total += juntar(zipado, caminho, os.path.join(base, os.path.relpath(caminho, pasta)))
    return total


def medir(pastas):
    memoria = io.BytesIO()
    with zipfile.ZipFile(memoria, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zipado:
        total = sum(juntar_pasta(zipado, pasta) for pasta in pastas)
    return total, memoria.tell()


if __name__ == "__main__":
    arquivos, zip_bytes = medir(sys.argv[1:])
    print("arquivos: %d bytes; zip: %d bytes" % (arquivos, zip_bytes))
