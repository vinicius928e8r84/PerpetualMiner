import ntpath

TODOS_OS_PROCESSOS = 0x2
SO_O_BASICO = 0x1000
PASTA_DO_LANCADOR = "ankiprogramfiles"


def e_o_anki(programa):
    partes = programa.lower().split("\\")
    return partes[-1] == "anki.exe" or PASTA_DO_LANCADOR in partes[:-1]


def pids():
    return [pid for pid, programa in _programas() if e_o_anki(programa)]


def _estrutura_do_processo():
    import ctypes
    from ctypes import wintypes

    class Processo(ctypes.Structure):
        _fields_ = [
            ("tamanho", wintypes.DWORD), ("uso", wintypes.DWORD), ("pid", wintypes.DWORD), ("pilha", ctypes.c_size_t), ("modulo", wintypes.DWORD),
            ("linhas", wintypes.DWORD), ("pai", wintypes.DWORD), ("prioridade", wintypes.LONG), ("opcoes", wintypes.DWORD), ("nome", wintypes.WCHAR * 260),
        ]

    return Processo


def _kernel():
    import ctypes
    from ctypes import wintypes

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateToolhelp32Snapshot.restype = wintypes.HANDLE
    kernel.OpenProcess.restype = wintypes.HANDLE
    for funcao in (kernel.Process32FirstW, kernel.Process32NextW):
        funcao.argtypes = [wintypes.HANDLE, ctypes.c_void_p]
    kernel.QueryFullProcessImageNameW.argtypes = [wintypes.HANDLE, wintypes.DWORD, wintypes.LPWSTR, ctypes.POINTER(wintypes.DWORD)]
    kernel.CloseHandle.argtypes = [wintypes.HANDLE]
    return kernel


def _programas():
    import ctypes
    from ctypes import wintypes

    kernel, processo = _kernel(), _estrutura_do_processo()()
    processo.tamanho = ctypes.sizeof(processo)
    foto = kernel.CreateToolhelp32Snapshot(TODOS_OS_PROCESSOS, 0)
    if foto == wintypes.HANDLE(-1).value:
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        tem = kernel.Process32FirstW(foto, ctypes.byref(processo))
        while tem:
            yield processo.pid, _caminho(kernel, processo.pid) or processo.nome
            tem = kernel.Process32NextW(foto, ctypes.byref(processo))
    finally:
        kernel.CloseHandle(foto)


def _caminho(kernel, pid):
    import ctypes
    from ctypes import wintypes

    aberto = kernel.OpenProcess(SO_O_BASICO, False, pid)
    if not aberto:
        return ""
    try:
        tamanho = wintypes.DWORD(1024)
        texto = ctypes.create_unicode_buffer(tamanho.value)
        return texto.value if kernel.QueryFullProcessImageNameW(aberto, 0, texto, ctypes.byref(tamanho)) else ""
    finally:
        kernel.CloseHandle(aberto)
