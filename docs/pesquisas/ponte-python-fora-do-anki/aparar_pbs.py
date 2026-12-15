"""Tira de uma cópia do Python da python-build-standalone o que a Ponte não usa, e diz quanto sobrou.

Tira: cabeçalhos C, documentação, pip e ensurepip, IDLE, Tk/Tcl, turtledemo e a pasta de configuração da compilação.
Uso: python3 -I aparar_pbs.py <pasta 'python' de uma CÓPIA da PBS>
"""
import glob
import os
import shutil
import sys

raiz = os.path.abspath(sys.argv[1])
lib = glob.glob(os.path.join(raiz, "lib", "python3.*"))[0]


def tamanho(p):
    if os.path.isfile(p) or os.path.islink(p):
        return os.lstat(p).st_size
    return sum(os.lstat(os.path.join(d, f)).st_size for d, _, fs in os.walk(p) for f in fs)


antes = tamanho(raiz)
alvos = [os.path.join(raiz, p) for p in ("include", "share")]
alvos += [os.path.join(lib, p) for p in ("idlelib", "tkinter", "turtledemo", "ensurepip", "site-packages")]
alvos += glob.glob(os.path.join(lib, "config-*"))
alvos += glob.glob(os.path.join(lib, "lib-dynload", "_tkinter*"))
alvos += [p for p in glob.glob(os.path.join(raiz, "lib", "*")) if os.path.basename(p).startswith(("tcl", "tk", "itcl", "thread", "libtcl", "libtk", "pkgconfig"))]
alvos += [p for p in glob.glob(os.path.join(raiz, "bin", "*")) if os.path.basename(p).startswith(("idle", "pip", "pydoc", "python3-config", "python3.1")) and "config" in os.path.basename(p) or os.path.basename(p).startswith(("idle", "pip", "pydoc"))]
for p in sorted(set(alvos)):
    t = tamanho(p)
    if os.path.isdir(p) and not os.path.islink(p):
        shutil.rmtree(p)
    else:
        os.remove(p)
    print("tirado %12d  %s" % (t, os.path.relpath(p, raiz)))
os.makedirs(os.path.join(lib, "site-packages"))
print("antes %d bytes, depois %d bytes" % (antes, tamanho(raiz)))
