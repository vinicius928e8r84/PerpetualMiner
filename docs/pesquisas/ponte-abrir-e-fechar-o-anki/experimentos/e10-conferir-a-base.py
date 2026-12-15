#!/usr/bin/env python3
"""Pesquisa "a Ponte abre e fecha o Anki", E10: confere, com o Anki 26.11 na VPS, a base descartável que o
fazer-a-base.py faz para os roteiros do Mac e do Windows. A pergunta é se o Anki abre direto no perfil "Teste",
sem tela de perfis nem pergunta de idioma, com os avisos de atualização do Anki e das extensões desligados
e sem sincronização (não há conta).
Um complemento-sonda descartável anota o estado no profile_did_open e fecha o Anki com mw.close() 1,5 s depois.

Uso: python3 e10-conferir-a-base.py <raiz do worktree> <python do Anki 26.11>
"""
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

RAIZ, PYTHON = sys.argv[1], sys.argv[2]
os.environ["PM_ANKI_PYTHON"] = PYTHON
spec = importlib.util.spec_from_file_location("h", os.path.join(RAIZ, ".agents/skills/verify-perpetualminer/scripts/anki-de-teste.py"))
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)
AQUI = os.path.dirname(os.path.abspath(__file__))

SONDA = r'''
import json, os
from aqt import mw, gui_hooks
def anotar(**d):
    with open(os.environ["PM_SONDA_LOG"], "a") as f:
        f.write(json.dumps(d) + "\n")
def abriu():
    anotar(evento="profile_did_open", perfil=mw.pm.name, estado=mw.state,
           check_for_updates=mw.pm.check_for_updates(), check_for_addon_updates=mw.pm.check_for_addon_updates(),
           can_auto_sync=mw.can_auto_sync())
    mw.progress.single_shot(1500, mw.close, False)
gui_hooks.profile_did_open.append(abriu)
'''

raiz = tempfile.mkdtemp(prefix="pesq1123-base-")
try:
    base = os.path.join(raiz, "base")
    subprocess.run([sys.executable, "-I", os.path.join(AQUI, "fazer-a-base.py"), base], check=True, stdout=subprocess.DEVNULL)
    os.makedirs(os.path.join(base, "addons21", "pm_sonda_base"))
    with open(os.path.join(base, "addons21", "pm_sonda_base", "__init__.py"), "w") as f:
        f.write(SONDA)
    os.makedirs(os.path.join(raiz, "home"))
    log = os.path.join(raiz, "sonda.jsonl")
    ambiente = dict(os.environ, ANKI_BASE=base, ANKI_SINGLE_INSTANCE_KEY="so-" + os.path.basename(raiz),
                    HOME=os.path.join(raiz, "home"), QT_QPA_PLATFORM="offscreen",
                    QTWEBENGINE_CHROMIUM_FLAGS="--no-sandbox --disable-gpu", PM_SONDA_LOG=log)
    libs = h.bibliotecas_de_tela()
    if os.path.isdir(libs):
        ambiente["LD_LIBRARY_PATH"] = libs + os.pathsep + ambiente.get("LD_LIBRARY_PATH", "")
    with h.a_vez_do_anki_de_teste():
        t0 = time.time()
        p = subprocess.run([PYTHON, "-c", "import aqt, sys; sys.argv = ['anki', '-p', 'Teste']; aqt.run()"], env=ambiente,
                           capture_output=True, text=True, timeout=120)
    r = {"codigo": p.returncode, "abriu_e_fechou_em_s": round(time.time() - t0, 2),
         "sonda": [json.loads(l) for l in open(log)] if os.path.exists(log) else [],
         "na_base_depois": sorted(n for n in os.listdir(base) if n != "addons21"),
         "colecao_do_teste_criada": os.path.exists(os.path.join(base, "Teste", "collection.anki2"))}
    print(json.dumps(r, indent=2, ensure_ascii=False))
finally:
    shutil.rmtree(raiz, ignore_errors=True)
