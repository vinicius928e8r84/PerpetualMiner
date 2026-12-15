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
CSMAGIC_ENTITLEMENTS = 0xFADE7171
CPU = {0x01000007: "x86_64", 0x0100000C: "arm64"}


def fatias(dados):
    if struct.unpack(">I", dados[:4])[0] != FAT_MAGIC:
        yield "fino", dados
        return
    n = struct.unpack(">I", dados[4:8])[0]
    for i in range(n):
        cpu, _sub, deslocamento, tamanho, _alinh = struct.unpack(">iiIII", dados[8 + 20 * i: 28 + 20 * i])
        yield CPU.get(cpu & 0xFFFFFFFF, hex(cpu)), dados[deslocamento: deslocamento + tamanho]


def comandos_de_carga(macho):
    ncmds = struct.unpack("<I", macho[16:20])[0]
    pos = 32
    for _ in range(ncmds):
        cmd, tamanho = struct.unpack("<II", macho[pos: pos + 8])
        yield cmd, macho[pos: pos + tamanho]
        pos += tamanho


def assinatura(macho):
    if struct.unpack("<I", macho[:4])[0] != MH_MAGIC_64:
        return None
    for cmd, corpo in comandos_de_carga(macho):
        if cmd == LC_CODE_SIGNATURE:
            dataoff, datasize = struct.unpack("<II", corpo[8:16])
            return macho[dataoff: dataoff + datasize]
    return None


def blobs_da_assinatura(blob):
    magic, _tam, contagem = struct.unpack(">III", blob[:12])
    assert magic == CSMAGIC_EMBEDDED_SIGNATURE, hex(magic)
    for i in range(contagem):
        _tipo, deslocamento = struct.unpack(">II", blob[12 + 8 * i: 20 + 8 * i])
        m, t = struct.unpack(">II", blob[deslocamento: deslocamento + 8])
        yield m, blob[deslocamento: deslocamento + t]


def texto_em(corpo, deslocamento):
    return corpo[deslocamento: corpo.index(b"\0", deslocamento)].decode()


def diretorio_de_codigo(corpo):
    versao, flags = struct.unpack(">II", corpo[8:16])
    ident_off = struct.unpack(">I", corpo[20:24])[0]
    achado = {"ident": texto_em(corpo, ident_off), "flags": hex(flags)}
    if versao >= 0x20200:
        team_off = struct.unpack(">I", corpo[48:52])[0]
        achado["team"] = texto_em(corpo, team_off) if team_off else None
    return achado


def direitos(corpo):
    chaves = re.findall(r"<key>([^<]+)</key>", corpo[8:].decode("utf-8", "replace"))
    return sorted(set(chaves))


def ler(blob):
    resultado = {"cms": None}
    for m, corpo in blobs_da_assinatura(blob):
        if m == CSMAGIC_CODEDIRECTORY and "ident" not in resultado:
            resultado.update(diretorio_de_codigo(corpo))
        elif m == CSMAGIC_ENTITLEMENTS:
            resultado["entitlements"] = direitos(corpo)
        elif m == CSMAGIC_BLOBWRAPPER:
            resultado["cms"] = corpo[8:]
    return resultado


def sujeitos_do_cms(cms):
    if not cms:
        return "ad hoc (sem CMS)"
    saida = subprocess.run(["openssl", "pkcs7", "-inform", "DER", "-print_certs", "-noout"], input=cms, capture_output=True)
    linhas = saida.stdout.decode().splitlines()
    return " | ".join(l.strip() for l in linhas if l.startswith("subject"))


def relatar(caminho, arquitetura, macho):
    blob = assinatura(macho)
    if blob is None:
        print("%s [%s]: sem assinatura" % (caminho, arquitetura))
        return
    info = ler(blob)
    certs = sujeitos_do_cms(info["cms"]) or "(CMS vazio)"
    campos = (caminho, arquitetura, info.get("ident"), info.get("team"), info.get("flags"), info.get("entitlements"), certs)
    print("%s [%s]: ident=%s team=%s flags=%s entitlements=%s certs=%s" % campos)


def main():
    for caminho in sys.argv[1:]:
        with open(caminho, "rb") as arquivo:
            dados = arquivo.read()
        for arquitetura, macho in fatias(dados):
            relatar(caminho, arquitetura, macho)


if __name__ == "__main__":
    main()
