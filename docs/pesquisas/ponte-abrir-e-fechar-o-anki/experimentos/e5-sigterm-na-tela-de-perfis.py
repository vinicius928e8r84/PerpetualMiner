#!/usr/bin/env python3
"""Pesquisa "a Ponte abre e fecha o Anki", E5: o Anki de teste parado na tela de perfis (-p de um perfil que não existe)
recebe SIGTERM. Antes, uma abertura normal, para a pasta deixar de ser "primeira vez" (nela o Anki ignora o -p).

Uso: python3 e5-sigterm-na-tela-de-perfis.py <raiz do worktree> <python do Anki 26.11>
"""
import importlib.util, json, os, signal, subprocess, sys, time
RAIZ, PYTHON = sys.argv[1], sys.argv[2]
os.environ["PM_ANKI_PYTHON"] = PYTHON
os.environ["PYTHONUNBUFFERED"] = "1"
spec = importlib.util.spec_from_file_location("h", os.path.join(RAIZ, ".agents/skills/verify-perpetualminer/scripts/anki-de-teste.py"))
h = importlib.util.module_from_spec(spec); spec.loader.exec_module(h)
r = {}
with h.a_vez_do_anki_de_teste():
    anki = h.AnkiDeTeste(h.porta_livre())
    anki.preparar_a_pasta()
    # primeiro uma abertura normal, para a pasta deixar de ser "primeira vez" (firstRun ignora o -p)
    p0 = subprocess.Popen(anki.comando(), env=anki.ambiente(), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT, start_new_session=True)
    anki.processo = p0
    r["primeira_abertura"] = anki.esperar_a_conexao(120) or "respondeu"
    time.sleep(8)
    os.kill(p0.pid, signal.SIGTERM)
    r["primeira_fechou"] = p0.wait(60)
    h._parar_o_grupo(p0)
    caminho = os.path.join(anki.raiz, "e5.log")
    log = open(caminho, "w")
    p = subprocess.Popen(anki.comando() + ["-p", "NaoExiste"], env=anki.ambiente(), stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    try:
        erro = None
        anki.processo = p
        erro = anki.esperar_a_conexao(120)
        r["conexao"] = erro or "respondeu"
        time.sleep(5)
        import http.client
        c = http.client.HTTPConnection("127.0.0.1", anki.porta, timeout=3); c.request("GET", "/health")
        r["health_antes_do_sinal"] = json.loads(c.getresponse().read().decode()); c.close()
        t0 = time.monotonic()
        os.kill(p.pid, signal.SIGTERM)
        try:
            r["codigo"] = p.wait(30)
        except subprocess.TimeoutExpired:
            r["codigo"] = "ainda aberto depois de 30 s"
        r["espera_s"] = round(time.monotonic() - t0, 2)
        log.flush()
        with open(caminho, errors="replace") as f:
            r["log"] = [l.rstrip() for l in f if "Qt warning" not in l][-6:]
    finally:
        h._parar_o_grupo(p)
        anki.processo = None
        log.close()
        anki.fechar()
print(json.dumps(r, indent=2, ensure_ascii=False))
