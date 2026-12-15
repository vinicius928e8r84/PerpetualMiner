"""Tira de uma cópia do Python da python-build-standalone o que a Ponte não usa, e diz quanto sobrou.

Tira: cabeçalhos C, documentação, pip e ensurepip, IDLE, Tk/Tcl, turtledemo e a pasta de configuração da compilação.
Uso: python3 -I aparar_pbs.py <pasta 'python' de uma CÓPIA da PBS>
"""
import glob
import os
import shutil
import sys

PREFIXOS_DA_LIB = ("tcl", "tk", "itcl", "thread", "libtcl", "libtk", "pkgconfig")
FERRAMENTAS_DO_BIN = ("idle", "pip", "pydoc")
CONFIGS_DO_BIN = ("python3-config", "python3.1")


def tamanho_da_pasta(pasta):
    return sum(os.lstat(os.path.join(d, f)).st_size for d, _, arquivos in os.walk(pasta) for f in arquivos)


def tamanho(caminho):
    if os.path.isfile(caminho) or os.path.islink(caminho):
        return os.lstat(caminho).st_size
    return tamanho_da_pasta(caminho)


def com_prefixo(pasta, prefixos):
    return [p for p in glob.glob(os.path.join(pasta, "*")) if os.path.basename(p).startswith(prefixos)]


def eh_ferramenta_do_bin(nome):
    if nome.startswith(FERRAMENTAS_DO_BIN):
        return True
    return nome.startswith(CONFIGS_DO_BIN) and "config" in nome


def alvos_do_bin(raiz):
    pasta = os.path.join(raiz, "bin")
    return [p for p in glob.glob(os.path.join(pasta, "*")) if eh_ferramenta_do_bin(os.path.basename(p))]


def alvos_da_biblioteca(raiz, lib):
    alvos = [os.path.join(lib, p) for p in ("idlelib", "tkinter", "turtledemo", "ensurepip", "site-packages")]
    alvos += glob.glob(os.path.join(lib, "config-*"))
    alvos += glob.glob(os.path.join(lib, "lib-dynload", "_tkinter*"))
    return alvos + com_prefixo(os.path.join(raiz, "lib"), PREFIXOS_DA_LIB)


def alvos_da_ponte(raiz, lib):
    alvos = [os.path.join(raiz, p) for p in ("include", "share")]
    return sorted(set(alvos + alvos_da_biblioteca(raiz, lib) + alvos_do_bin(raiz)))


def remover(caminho):
    if os.path.isdir(caminho) and not os.path.islink(caminho):
        shutil.rmtree(caminho)
    else:
        os.remove(caminho)


def aparar(raiz):
    lib = glob.glob(os.path.join(raiz, "lib", "python3.*"))[0]
    antes = tamanho(raiz)
    for caminho in alvos_da_ponte(raiz, lib):
        peso = tamanho(caminho)
        remover(caminho)
        print("tirado %12d  %s" % (peso, os.path.relpath(caminho, raiz)))
    os.makedirs(os.path.join(lib, "site-packages"))
    print("antes %d bytes, depois %d bytes" % (antes, tamanho(raiz)))


if __name__ == "__main__":
    aparar(os.path.abspath(sys.argv[1]))
