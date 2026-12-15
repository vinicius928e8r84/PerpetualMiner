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
    if struct.unpack(">I", dados[:4])[0] != FAT_MAGIC:
        yield "fino", dados
        return
    n = struct.unpack(">I", dados[4:8])[0]
    for i in range(n):
        cpu, _sub, deslocamento, tamanho, _alinh = struct.unpack(">iiIII", dados[8 + 20 * i: 28 + 20 * i])
        yield CPU.get(cpu & 0xFFFFFFFF, hex(cpu)), dados[deslocamento: deslocamento + tamanho]


def texto(corpo):
    deslocamento = struct.unpack("<I", corpo[8:12])[0]
    return corpo[deslocamento: corpo.index(b"\0", deslocamento)].decode()


def versao_minima(corpo):
    _plat, minos = struct.unpack("<II", corpo[8:16])
    return "minos %d.%d" % (minos >> 16, (minos >> 8) & 0xFF)


def comandos_de_carga(macho):
    ncmds = struct.unpack("<I", macho[16:20])[0]
    pos = 32
    for _ in range(ncmds):
        cmd, tamanho = struct.unpack("<II", macho[pos: pos + 8])
        yield cmd, macho[pos: pos + tamanho]
        pos += tamanho


def descrever(cmd, corpo):
    if cmd in (LC_LOAD_DYLIB, LC_LOAD_WEAK_DYLIB):
        return "dylib " + texto(corpo)
    if cmd == LC_RPATH:
        return "rpath " + texto(corpo)
    if cmd == LC_BUILD_VERSION:
        return versao_minima(corpo)
    return None


def achados_da_fatia(macho):
    achados = (descrever(cmd, corpo) for cmd, corpo in comandos_de_carga(macho))
    return [a for a in achados if a]


def relatar(caminho, dados):
    for arquitetura, macho in fatias(dados):
        if struct.unpack("<I", macho[:4])[0] == MH_MAGIC_64:
            print("%s [%s]: %s" % (caminho, arquitetura, "; ".join(achados_da_fatia(macho))))


def main():
    for caminho in sys.argv[1:]:
        with open(caminho, "rb") as arquivo:
            relatar(caminho, arquivo.read())


if __name__ == "__main__":
    main()
