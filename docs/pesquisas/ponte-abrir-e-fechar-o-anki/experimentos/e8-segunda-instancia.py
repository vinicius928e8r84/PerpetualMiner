#!/usr/bin/env python3
"""Pesquisa "a Ponte abre e fecha o Anki", E8: com o Anki de teste aberto num perfil, a pessoa "abre o Anki de novo"
(uma segunda instância com a mesma chave, sem argumentos, como um duplo clique no atalho no Windows ou no Linux).
Um complemento-sonda descartável ouve mw.app.appMsg, o sinal que o Anki emite quando outra instância fala com ele.

Uso: python3 e8-segunda-instancia.py <raiz do worktree> <python do Anki 26.11>
"""
import importlib.util, json, os, subprocess, sys, textwrap, time, http.client
RAIZ, PYTHON = sys.argv[1], sys.argv[2]
os.environ["PM_ANKI_PYTHON"] = PYTHON
spec = importlib.util.spec_from_file_location("h", os.path.join(RAIZ, ".agents/skills/verify-perpetualminer/scripts/anki-de-teste.py"))
h = importlib.util.module_from_spec(spec); spec.loader.exec_module(h)
SONDA = textwrap.dedent('''
    import json, os, time
    from aqt import mw, gui_hooks
    ARQ = os.environ["PM_SONDA_LOG"]
    def anotar(evento, **extra):
        with open(ARQ, "a") as f:
            f.write(json.dumps(dict(t=time.time(), evento=evento, **extra)) + "\\n")
    gui_hooks.profile_did_open.append(lambda: anotar("profile_did_open", estado=mw.state))
    mw.app.appMsg.connect(lambda m: anotar("appMsg", msg=m, estado=mw.state))
''')
def saude(porta):
    c = http.client.HTTPConnection("127.0.0.1", porta, timeout=2)
    try:
        c.request("GET", "/health"); return json.loads(c.getresponse().read().decode())
    except (OSError, http.client.HTTPException, ValueError):
        return None
    finally:
        c.close()
r = {}
with h.a_vez_do_anki_de_teste():
    anki = h.AnkiDeTeste(h.porta_livre())
    segunda = None
    try:
        anki.preparar_a_pasta()
        sonda = os.path.join(anki.base, "addons21", "pm_sonda_1123"); os.makedirs(sonda)
        open(os.path.join(sonda, "__init__.py"), "w").write(SONDA)
        log_sonda = os.path.join(anki.raiz, "sonda.jsonl")
        amb = dict(anki.ambiente(), PM_SONDA_LOG=log_sonda)
        anki.log = open(os.path.join(anki.raiz, "anki.log"), "w")
        t0 = time.time()
        anki.processo = subprocess.Popen(anki.comando(), env=amb, stdin=subprocess.DEVNULL, stdout=anki.log, stderr=subprocess.STDOUT, start_new_session=True)
        while time.time() - t0 < 150:
            s = saude(anki.porta)
            if s and s.get("perfil"):
                break
            time.sleep(0.2)
        r["perfil_s"] = round(time.time() - t0, 2)
        time.sleep(3)
        t1 = time.time()
        segunda = subprocess.run(anki.comando(), env=amb, stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=60)
        r["segunda_saiu_em_s"] = round(time.time() - t1, 2)
        r["segunda_codigo"] = segunda.returncode
        r["segunda_disse"] = [l for l in (segunda.stdout + segunda.stderr).splitlines() if "Already" in l or "Starting" in l]
        time.sleep(3)
        r["sonda"] = [dict(e, t=round(e["t"] - t0, 2)) for e in map(json.loads, open(log_sonda))]
        r["primeira_ainda_aberta"] = anki.processo.poll() is None
    finally:
        anki.fechar()
print(json.dumps(r, indent=2, ensure_ascii=False))
