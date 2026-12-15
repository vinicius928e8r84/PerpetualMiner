"""Lê a assinatura de código de um Mach-O (fino ou universal): Team ID, identificador, flags e os certificados do CMS.

Uso: python3 -I assinatura_macho.py <arquivo> [...]
Só lê bytes; não executa nada do arquivo.
"""
import re
import struct
import subprocess
import sys

FAT_MAGIC = 0xCAFEBABE
MH_MAGIC_64 = 0xFEEDFACF
LC_CODE_SIGNATURE = 0x1D
CSMAGIC_EMBEDDED_SIGNATURE = 0xFADE0CC0
CSMAGIC_CODEDIRECTORY = 0xFADE0C02
CSMAGIC_BLOBWRAPPER = 0xFADE0B01
CPU = {0x01000007: "x86_64", 0x0100000C: "arm64"}


def fatias(dados):
    if struct.unpack(">I", dados[:4])[0] == FAT_MAGIC:
        n = struct.unpack(">I", dados[4:8])[0]
        for i in range(n):
            cpu, _sub, deslocamento, tamanho, _alinh = struct.unpack(">iiIII", dados[8 + 20 * i: 28 + 20 * i])
            yield CPU.get(cpu & 0xFFFFFFFF, hex(cpu)), dados[deslocamento: deslocamento + tamanho]
    else:
        yield "fino", dados


def assinatura(macho):
    magic = struct.unpack("<I", macho[:4])[0]
    if magic != MH_MAGIC_64:
        return None
    ncmds = struct.unpack("<I", macho[16:20])[0]
    pos = 32
    for _ in range(ncmds):
        cmd, tamanho = struct.unpack("<II", macho[pos: pos + 8])
        if cmd == LC_CODE_SIGNATURE:
            dataoff, datasize = struct.unpack("<II", macho[pos + 8: pos + 16])
            return macho[dataoff: dataoff + datasize]
        pos += tamanho
    return None


def ler(blob):
    resultado = {"cms": None}
    magic, _tam, contagem = struct.unpack(">III", blob[:12])
    assert magic == CSMAGIC_EMBEDDED_SIGNATURE, hex(magic)
    for i in range(contagem):
        _tipo, deslocamento = struct.unpack(">II", blob[12 + 8 * i: 20 + 8 * i])
        m, t = struct.unpack(">II", blob[deslocamento: deslocamento + 8])
        corpo = blob[deslocamento: deslocamento + t]
        if m == CSMAGIC_CODEDIRECTORY and "ident" not in resultado:
            versao, flags = struct.unpack(">II", corpo[8:16])
            ident_off = struct.unpack(">I", corpo[20:24])[0]
            resultado["ident"] = corpo[ident_off: corpo.index(b"\0", ident_off)].decode()
            resultado["flags"] = hex(flags)
            if versao >= 0x20200:
                team_off = struct.unpack(">I", corpo[48:52])[0]
                resultado["team"] = corpo[team_off: corpo.index(b"\0", team_off)].decode() if team_off else None
        elif m == 0xFADE7171:
            resultado["entitlements"] = sorted(set(re.findall(r"<key>([^<]+)</key>", corpo[8:].decode("utf-8", "replace"))))
        elif m == CSMAGIC_BLOBWRAPPER:
            resultado["cms"] = corpo[8:]
    return resultado


def main():
    for caminho in sys.argv[1:]:
        with open(caminho, "rb") as arquivo:
            dados = arquivo.read()
        for arquitetura, macho in fatias(dados):
            blob = assinatura(macho)
            if blob is None:
                print("%s [%s]: sem assinatura" % (caminho, arquitetura))
                continue
            info = ler(blob)
            sujeitos = "ad hoc (sem CMS)"
            if info["cms"]:
                saida = subprocess.run(["openssl", "pkcs7", "-inform", "DER", "-print_certs", "-noout"], input=info["cms"], capture_output=True)
                sujeitos = " | ".join(l.strip() for l in saida.stdout.decode().splitlines() if l.startswith("subject"))
            print("%s [%s]: ident=%s team=%s flags=%s entitlements=%s certs=%s" % (caminho, arquitetura, info.get("ident"), info.get("team"), info.get("flags"), info.get("entitlements"), sujeitos or "(CMS vazio)"))


if __name__ == "__main__":
    main()
