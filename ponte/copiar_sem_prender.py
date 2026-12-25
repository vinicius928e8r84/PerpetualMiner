import os
import shutil

LER = 0x80000000
DEIXAR_LER_GRAVAR_E_TROCAR = 0x1 | 0x2 | 0x4
SO_SE_JA_EXISTE = 3
ARQUIVO_COMUM = 0x80


def _aberto_no_windows(caminho):
    import ctypes
    import msvcrt
    from ctypes import wintypes

    abrir = ctypes.WinDLL("kernel32", use_last_error=True).CreateFileW
    abrir.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD, wintypes.LPVOID, wintypes.DWORD, wintypes.DWORD, wintypes.HANDLE]
    abrir.restype = wintypes.HANDLE
    alca = abrir(caminho, LER, DEIXAR_LER_GRAVAR_E_TROCAR, None, SO_SE_JA_EXISTE, ARQUIVO_COMUM, None)
    if alca == wintypes.HANDLE(-1).value:
        raise ctypes.WinError(ctypes.get_last_error())
    return os.fdopen(msvcrt.open_osfhandle(alca, os.O_RDONLY | os.O_BINARY), "rb")


def aberto(caminho):
    return _aberto_no_windows(caminho) if os.name == "nt" else open(caminho, "rb")


def copiar(origem, destino):
    with aberto(origem) as lido, open(destino, "wb") as gravado:
        shutil.copyfileobj(lido, gravado, 1 << 20)
