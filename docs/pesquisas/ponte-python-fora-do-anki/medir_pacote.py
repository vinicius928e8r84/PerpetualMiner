"""Mede uma Ponte montada: soma os arquivos de várias pastas e o tamanho de um .zip (deflate 9) com elas.

Não grava o zip em disco: conta os bytes num arquivo descartável em memória. Links simbólicos entram como links.
Uso: python3 -I medir_pacote.py <pasta> [<pasta> ...]
"""
import io
import os
import sys
import zipfile

total = 0
buf = io.BytesIO()
with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for pasta in sys.argv[1:]:
        base = os.path.basename(os.path.normpath(pasta))
        for d, _, fs in os.walk(pasta):
            for f in fs:
                p = os.path.join(d, f)
                nome = os.path.join(base, os.path.relpath(p, pasta))
                if os.path.islink(p):
                    info = zipfile.ZipInfo(nome)
                    info.external_attr = 0o120777 << 16
                    z.writestr(info, os.readlink(p))
                    total += len(os.readlink(p))
                else:
                    z.write(p, nome)
                    total += os.path.getsize(p)
print("arquivos: %d bytes; zip: %d bytes" % (total, buf.tell()))
