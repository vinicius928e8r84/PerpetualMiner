"""Mostra o macOS mínimo (LC_BUILD_VERSION / LC_VERSION_MIN_MACOSX) de cada arquitetura de um Mach-O. Só lê.

Uso: python3 -I minos_macho.py <arquivo> [...]
"""
import struct
import sys

CPU = {0x1000007: "x86_64", 0x100000C: "arm64"}


def fatias(d):
    magic = struct.unpack(">I", d[:4])[0]
    if magic in (0xCAFEBABE, 0xCAFEBABF):
        n = struct.unpack(">I", d[4:8])[0]
        largo = 20 if magic == 0xCAFEBABE else 32
        for i in range(n):
            if magic == 0xCAFEBABE:
                cpu, _sub, off, size, _al = struct.unpack(">iiIII", d[8 + i * largo: 8 + (i + 1) * largo])
            else:
                cpu, _sub, off, size, _al, _r = struct.unpack(">iiQQII", d[8 + i * largo: 8 + (i + 1) * largo])
            yield d[off:off + size]
    else:
        yield d


def minimo(m):
    cpu, _sub, _ft, ncmds, _sz, _fl = struct.unpack("<iiIIII", m[4:28])
    p = 32
    for _ in range(ncmds):
        cmd, tam = struct.unpack("<II", m[p:p + 8])
        if cmd == 0x32:  # LC_BUILD_VERSION
            _plat, minos, sdk = struct.unpack("<III", m[p + 8:p + 20])
            return CPU.get(cpu, hex(cpu)), minos, sdk
        if cmd == 0x24:  # LC_VERSION_MIN_MACOSX
            minos, sdk = struct.unpack("<II", m[p + 8:p + 16])
            return CPU.get(cpu, hex(cpu)), minos, sdk
        p += tam
    return CPU.get(cpu, hex(cpu)), None, None


def v(x):
    return "?" if x is None else "%d.%d" % (x >> 16, (x >> 8) & 0xFF)


for caminho in sys.argv[1:]:
    d = open(caminho, "rb").read()
    for arq, mn, sdk in (minimo(f) for f in fatias(d)):
        print("%s [%s]: macOS mínimo %s, SDK %s" % (caminho.split("/dl/")[-1], arq, v(mn), v(sdk)))
