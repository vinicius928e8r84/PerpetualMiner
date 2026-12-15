"""Lista LC_LOAD_DYLIB, LC_RPATH e LC_BUILD_VERSION (minos) de cada fatia de um Mach-O. Só lê bytes.

Uso: python3 -I dylibs_macho.py <arquivo> [...]
"""
import struct
import sys

FAT_MAGIC = 0xCAFEBABE
MH_MAGIC_64 = 0xFEEDFACF
LC_LOAD_DYLIB = 0xC
LC_LOAD_WEAK_DYLIB = 0x80000018
LC_RPATH = 0x8000001C
LC_BUILD_VERSION = 0x32
CPU = {0x01000007: "x86_64", 0x0100000C: "arm64"}


def fatias(dados):
    if struct.unpack(">I", dados[:4])[0] == FAT_MAGIC:
        n = struct.unpack(">I", dados[4:8])[0]
        for i in range(n):
            cpu, _sub, deslocamento, tamanho, _alinh = struct.unpack(">iiIII", dados[8 + 20 * i: 28 + 20 * i])
            yield CPU.get(cpu & 0xFFFFFFFF, hex(cpu)), dados[deslocamento: deslocamento + tamanho]
    else:
        yield "fino", dados


def texto(cmd_bytes, deslocamento):
    fim = cmd_bytes.index(b"\0", deslocamento)
    return cmd_bytes[deslocamento:fim].decode()


def main():
    for caminho in sys.argv[1:]:
        with open(caminho, "rb") as arquivo:
            dados = arquivo.read()
        for arquitetura, macho in fatias(dados):
            if struct.unpack("<I", macho[:4])[0] != MH_MAGIC_64:
                continue
            ncmds = struct.unpack("<I", macho[16:20])[0]
            pos = 32
            achados = []
            for _ in range(ncmds):
                cmd, tamanho = struct.unpack("<II", macho[pos: pos + 8])
                corpo = macho[pos: pos + tamanho]
                if cmd in (LC_LOAD_DYLIB, LC_LOAD_WEAK_DYLIB):
                    achados.append("dylib " + texto(corpo, struct.unpack("<I", corpo[8:12])[0]))
                elif cmd == LC_RPATH:
                    achados.append("rpath " + texto(corpo, struct.unpack("<I", corpo[8:12])[0]))
                elif cmd == LC_BUILD_VERSION:
                    _plat, minos = struct.unpack("<II", corpo[8:16])
                    achados.append("minos %d.%d" % (minos >> 16, (minos >> 8) & 0xFF))
                pos += tamanho
            print("%s [%s]: %s" % (caminho, arquitetura, "; ".join(achados)))


if __name__ == "__main__":
    main()
