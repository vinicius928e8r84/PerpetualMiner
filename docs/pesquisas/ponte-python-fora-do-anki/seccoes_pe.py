"""Compara executáveis ou DLLs do Windows pelas seções (código e dados), ignorando a assinatura do fim. Só lê bytes.

Para cada arquivo: tamanho, sha256 do arquivo inteiro, número de seções, o sha256 de todas as seções juntas,
e o tamanho da assinatura Authenticode (diretório de segurança).
Uso: python3 -I seccoes_pe.py <arquivo> [...]
"""
import hashlib
import struct
import sys

for caminho in sys.argv[1:]:
    d = open(caminho, "rb").read()
    pe = struct.unpack("<I", d[0x3C:0x40])[0]
    assert d[pe:pe + 4] == b"PE\0\0"
    n = struct.unpack("<H", d[pe + 6:pe + 8])[0]
    opt = struct.unpack("<H", d[pe + 20:pe + 22])[0]
    magic = struct.unpack("<H", d[pe + 24:pe + 26])[0]
    dirs = pe + 24 + (112 if magic == 0x20B else 96)
    _seg_off, seg_tam = struct.unpack("<II", d[dirs + 4 * 8:dirs + 4 * 8 + 8])
    tab = pe + 24 + opt
    h = hashlib.sha256()
    nomes = []
    for i in range(n):
        s = d[tab + 40 * i: tab + 40 * (i + 1)]
        nome = s[:8].rstrip(b"\0").decode()
        tam_bruto, ponteiro = struct.unpack("<II", s[16:24])
        h.update(s[:8] + d[ponteiro:ponteiro + tam_bruto])
        nomes.append(nome)
    print("%s\n  %d bytes, sha256 %s\n  %d seções (%s), sha256 das seções %s\n  assinatura: %d bytes"
          % (caminho, len(d), hashlib.sha256(d).hexdigest()[:16], n, " ".join(nomes), h.hexdigest()[:16], seg_tam))
