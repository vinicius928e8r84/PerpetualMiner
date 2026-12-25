"""PROTÓTIPO: a janelinha de Permitir só com o que o sistema já traz, sem biblioteca de janelas.

  python permitir.py <navegador> <segundos até vencer>     escreve permitir, nao ou venceu
"""
import ctypes
import subprocess
import sys

TITULO = "Conexão com o Anki"
PERGUNTA = "Permitir que o PerpetualMiner do %s use a Conexão com o Anki?"
DETALHE = "Só permita se você acabou de clicar em conectar. Sem resposta, vale Não permitir."
PERMITIR, NAO = 101, 102


def no_mac(navegador, vence_s):
    roteiro = '''on run argv
tell current application to activate
set r to display dialog (item 1 of argv) with title (item 2 of argv) buttons {"Permitir", "Não permitir"} default button "Não permitir" giving up after ((item 3 of argv) as integer)
if gave up of r then return "venceu"
return button returned of r
end run'''
    r = subprocess.run(["/usr/bin/osascript", "-e", roteiro, (PERGUNTA % navegador) + "\n\n" + DETALHE, TITULO, str(vence_s)], capture_output=True, text=True)
    if r.returncode:
        return "nao (" + r.stderr.strip() + ")"
    return {"venceu": "venceu", "Permitir": "permitir"}.get(r.stdout.strip(), "nao")


def no_windows(navegador, vence_s):
    from ctypes import wintypes as w
    chamada = ctypes.WINFUNCTYPE(ctypes.c_long, w.HWND, w.UINT, ctypes.c_size_t, ctypes.c_ssize_t, ctypes.c_ssize_t)

    class Botao(ctypes.Structure):
        _pack_, _layout_ = 1, "ms"
        _fields_ = [("id", ctypes.c_int), ("texto", w.LPCWSTR)]

    class Janela(ctypes.Structure):
        _pack_, _layout_ = 1, "ms"
        _fields_ = [
            ("cbSize", w.UINT), ("pai", w.HWND), ("instancia", w.HINSTANCE), ("flags", w.UINT), ("comuns", w.UINT), ("titulo", w.LPCWSTR),
            ("icone", ctypes.c_void_p), ("pergunta", w.LPCWSTR), ("detalhe", w.LPCWSTR), ("cBotoes", w.UINT), ("botoes", ctypes.POINTER(Botao)),
            ("padrao", ctypes.c_int), ("cRadios", w.UINT), ("radios", ctypes.c_void_p), ("radio", ctypes.c_int), ("verificacao", w.LPCWSTR),
            ("mais", w.LPCWSTR), ("abrir", w.LPCWSTR), ("fechar", w.LPCWSTR), ("iconeDoPe", ctypes.c_void_p), ("pe", w.LPCWSTR),
            ("aviso", chamada), ("dado", ctypes.c_ssize_t), ("largura", w.UINT),
        ]

    usuario = ctypes.WinDLL("user32")
    usuario.SetWindowPos.argtypes = [w.HWND, w.HWND, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, w.UINT]
    usuario.SendMessageW.argtypes = [w.HWND, w.UINT, ctypes.c_size_t, ctypes.c_ssize_t]
    venceu = []

    @chamada
    def aviso(janela, mensagem, valor, _, __):
        if mensagem == 0:
            usuario.SetWindowPos(janela, w.HWND(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0040)
        if mensagem == 4 and valor >= vence_s * 1000 and not venceu:
            venceu.append(1)
            usuario.SendMessageW(janela, 0x0400 + 102, NAO, 0)
        return 0

    botoes = (Botao * 2)(Botao(PERMITIR, "Permitir"), Botao(NAO, "Não permitir"))
    config = Janela(flags=0x8 | 0x800, titulo=TITULO, pergunta=PERGUNTA % navegador, detalhe=DETALHE, cBotoes=2, botoes=botoes, padrao=NAO, aviso=aviso)
    config.cbSize = ctypes.sizeof(Janela)
    clicado = ctypes.c_int()
    erro = ctypes.WinDLL("comctl32").TaskDialogIndirect(ctypes.byref(config), ctypes.byref(clicado), None, None)
    if erro:
        return "nao (TaskDialogIndirect 0x%08x)" % (erro & 0xFFFFFFFF)
    return "venceu" if venceu else "permitir" if clicado.value == PERMITIR else "nao"


if __name__ == "__main__":
    resposta = (no_windows if sys.platform == "win32" else no_mac)(sys.argv[1], int(sys.argv[2]))
    if len(sys.argv) > 3:
        with open(sys.argv[3], "w", encoding="utf-8") as saida:
            saida.write(resposta)
    else:
        print(resposta)
