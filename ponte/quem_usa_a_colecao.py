import os
import struct
import sys

from . import anki_rodando

BYTE_DAS_TRAVAS_DO_SQLITE = 0x40000000
TAMANHO_DAS_TRAVAS_DO_SQLITE = 512
FALTA_ESPACO_NA_LISTA = 234


class NaoDeuParaSaber(Exception):
    pass


def _trava_no_linux(tipo):
    formato = "hhqqi4x"
    pedido = struct.pack(formato, tipo, os.SEEK_SET, BYTE_DAS_TRAVAS_DO_SQLITE, TAMANHO_DAS_TRAVAS_DO_SQLITE, 0)

    def ler(resposta):
        achado, _, _, _, pid = struct.unpack(formato, resposta)
        return achado, pid

    return pedido, ler


def _trava_no_mac(tipo):
    formato = "qqihh"
    pedido = struct.pack(formato, BYTE_DAS_TRAVAS_DO_SQLITE, TAMANHO_DAS_TRAVAS_DO_SQLITE, 0, tipo, os.SEEK_SET)

    def ler(resposta):
        _, _, pid, achado, _ = struct.unpack(formato, resposta)
        return achado, pid

    return pedido, ler


def _pela_trava(caminho):
    import fcntl

    pedido, ler = (_trava_no_mac if sys.platform == "darwin" else _trava_no_linux)(fcntl.F_WRLCK)
    with open(caminho, "rb") as arquivo:
        achado, pid = ler(fcntl.fcntl(arquivo.fileno(), fcntl.F_GETLK, pedido))
    return [] if achado == fcntl.F_UNLCK else [pid]


def _estruturas_do_restart_manager():
    import ctypes
    from ctypes import wintypes

    class ProcessoUnico(ctypes.Structure):
        _fields_ = [("pid", wintypes.DWORD), ("inicio", wintypes.FILETIME)]

    class InformacaoDoProcesso(ctypes.Structure):
        _fields_ = [
            ("processo", ProcessoUnico), ("programa", wintypes.WCHAR * 256), ("servico", wintypes.WCHAR * 64), ("tipo", ctypes.c_int),
            ("estado", wintypes.ULONG), ("sessao", wintypes.DWORD), ("reiniciavel", wintypes.BOOL),
        ]

    return InformacaoDoProcesso


def _conferido(codigo, chamada):
    if codigo:
        raise NaoDeuParaSaber("%s %d" % (chamada, codigo))


def _pids_da_sessao(rm, sessao):
    import ctypes
    from ctypes import wintypes

    informacao = _estruturas_do_restart_manager()
    precisa, motivo = wintypes.UINT(0), wintypes.DWORD(0)
    lista, quantos = None, wintypes.UINT(0)
    codigo = FALTA_ESPACO_NA_LISTA
    for _ in range(5):
        codigo = rm.RmGetList(sessao, ctypes.byref(precisa), ctypes.byref(quantos), lista, ctypes.byref(motivo))
        if codigo != FALTA_ESPACO_NA_LISTA:
            break
        quantos = wintypes.UINT(precisa.value)
        lista = (informacao * precisa.value)()
    _conferido(codigo, "RmGetList")
    return [lista[i].processo.pid for i in range(quantos.value)]


def _pelo_restart_manager(caminho):
    import ctypes
    from ctypes import wintypes

    rm = ctypes.WinDLL("rstrtmgr")
    sessao = wintypes.DWORD(0)
    _conferido(rm.RmStartSession(ctypes.byref(sessao), 0, ctypes.create_unicode_buffer(64)), "RmStartSession")
    try:
        arquivos = (wintypes.LPCWSTR * 1)(os.path.abspath(caminho))
        _conferido(rm.RmRegisterResources(sessao, 1, arquivos, 0, None, 0, None), "RmRegisterResources")
        return _pids_da_sessao(rm, sessao)
    finally:
        rm.RmEndSession(sessao)


def _no_windows(caminho):
    try:
        rodando = anki_rodando.pids()
    except OSError as erro:
        raise NaoDeuParaSaber(str(erro)) from erro
    return rodando or _pelo_restart_manager(caminho)


def outros_processos(caminho):
    pids = _no_windows(caminho) if os.name == "nt" else _pela_trava(caminho)
    return [pid for pid in pids if pid != os.getpid()]
