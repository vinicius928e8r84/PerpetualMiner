"""Mostra quem assinou (Authenticode) um executável ou DLL do Windows. Só lê bytes.

Uso: python3 -I assinatura_pe.py <arquivo> [...]
"""
import struct
import subprocess
import sys


def certificado(dados):
    pe = struct.unpack("<I", dados[0x3C:0x40])[0]
    assert dados[pe:pe + 4] == b"PE\0\0"
    opcional = pe + 24
    magic = struct.unpack("<H", dados[opcional:opcional + 2])[0]
    diretorios = opcional + (96 if magic == 0x10B else 112)
    endereco, tamanho = struct.unpack("<II", dados[diretorios + 8 * 4: diretorios + 8 * 4 + 8])
    if not endereco:
        return None
    _comprimento, _revisao, _tipo = struct.unpack("<IHH", dados[endereco:endereco + 8])
    return dados[endereco + 8: endereco + tamanho]


def main():
    for caminho in sys.argv[1:]:
        with open(caminho, "rb") as arquivo:
            dados = arquivo.read()
        cms = certificado(dados)
        if cms is None:
            print("%s: sem assinatura Authenticode embutida" % caminho)
            continue
        saida = subprocess.run(["openssl", "pkcs7", "-inform", "DER", "-print_certs", "-noout"], input=cms, capture_output=True)
        sujeitos = [l.strip() for l in saida.stdout.decode().splitlines() if l.startswith("subject")]
        print("%s: %s" % (caminho, " | ".join(sujeitos)))


if __name__ == "__main__":
    main()
