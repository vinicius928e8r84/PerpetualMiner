#!/usr/bin/env python3
"""Pesquisa "a Ponte abre e fecha o Anki", E9: fechar o Anki "por dentro", com mw.close() na thread principal (o mesmo
caminho do botão de fechar e do Cmd+Q), nos dois estados em que a Ponte pode encontrar o Anki que ela abriu:
  E9a: com o perfil aberto;
  E9b: parado na tela de perfis (-p de um perfil que não existe), onde o SIGTERM é ignorado (E5).
Um complemento-sonda descartável olha um arquivo-gatilho a cada 0,2 s e, quando ele aparece, chama mw.close().

Uso: python3 e9-fechar-por-dentro.py <raiz do worktree> <python do Anki 26.11>
"""
import importlib.util, json, os, subprocess, sys, textwrap, time, http.client
RAIZ, PYTHON = sys.argv[1], sys.argv[2]
os.environ["PM_ANKI_PYTHON"] = PYTHON
os.environ["PYTHONUNBUFFERED"] = "1"
spec = importlib.util.spec_from_file_location("h", os.path.join(RAIZ, ".agents/skills/verify-perpetualminer/scripts/anki-de-teste.py"))
h = importlib.util.module_from_spec(spec); spec.loader.exec_module(h)
SONDA = textwrap.dedent('''
    import json, os, time
    from aqt import mw, gui_hooks
    from aqt.qt import QTimer
    ARQ, GATILHO = os.environ["PM_SONDA_LOG"], os.environ["PM_SONDA_GATILHO"]
    def anotar(evento, **extra):
        with open(ARQ, "a") as f:
            f.write(json.dumps(dict(t=time.time(), evento=evento, **extra)) + "\\n")
    def olhar():
        if os.path.exists(GATILHO):
            os.remove(GATILHO)
            anotar("mw.close", estado=mw.state)
            mw.close()
    gui_hooks.profile_will_close.append(lambda: anotar("profile_will_close"))
    _t = QTimer(mw)
    _t.timeout.connect(olhar)
    _t.start(200)
''')


def saude(porta):
    c = http.client.HTTPConnection("127.0.0.1", porta, timeout=2)
    try:
        c.request("GET", "/health"); return json.loads(c.getresponse().read().decode())
    except (OSError, http.client.HTTPException, ValueError):
        return None
    finally:
        c.close()


def anki_no_estado_do_caso(resposta, espera_perfil):
    """O caso começa com o perfil aberto (E9a) ou com a Conexão respondendo na tela de perfis (E9b)."""
    if not resposta:
        return False
    return bool(resposta.get("perfil")) or not espera_perfil


def esperar_o_estado_do_caso(anki, espera_perfil):
    t0 = time.time()
    while time.time() - t0 < 150:
        s = saude(anki.porta)
        if anki_no_estado_do_caso(s, espera_perfil):
            break
        time.sleep(0.2)
    return s


def eventos_da_sonda_desde(anki, t1):
    with open(log_da_sonda(anki)) as f:
        return [dict(e, t=round(e["t"] - t1, 2)) for e in map(json.loads, f) if e["t"] >= t1 - 0.5]


def puxar_o_gatilho_e_medir(anki):
    r = {}
    t1 = time.time()
    open(gatilho(anki), "w").close()
    try:
        r["codigo"] = anki.processo.wait(60)
        r["saiu_em_s"] = round(time.time() - t1, 2)
    except subprocess.TimeoutExpired:
        r["codigo"] = "ainda aberto depois de 60 s"
    r["sonda"] = eventos_da_sonda_desde(anki, t1)
    return r


def um_caso(anki, extra, espera_perfil):
    amb = dict(anki.ambiente(), PM_SONDA_LOG=log_da_sonda(anki), PM_SONDA_GATILHO=gatilho(anki))
    log = open(os.path.join(anki.raiz, "e9.log"), "a")
    p = subprocess.Popen(anki.comando() + extra, env=amb, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT, start_new_session=True)
    anki.processo = p
    try:
        health_antes = esperar_o_estado_do_caso(anki, espera_perfil)
        time.sleep(4)
        return dict(health_antes=health_antes, **puxar_o_gatilho_e_medir(anki))
    finally:
        h._parar_o_grupo(p)
        anki.processo = None
        log.close()


def log_da_sonda(anki):
    return os.path.join(anki.raiz, "sonda.jsonl")


def gatilho(anki):
    return os.path.join(anki.raiz, "fechar.gatilho")


def instalar_a_sonda(anki):
    sonda = os.path.join(anki.base, "addons21", "pm_sonda_1123")
    os.makedirs(sonda)
    with open(os.path.join(sonda, "__init__.py"), "w") as f:
        f.write(SONDA)


def ultimas_linhas_do_log(anki):
    with open(os.path.join(anki.raiz, "e9.log"), errors="replace") as f:
        return [l.rstrip() for l in f if "Qt warning" not in l and l.strip()][-10:]


r = {}
with h.a_vez_do_anki_de_teste():
    anki = h.AnkiDeTeste(h.porta_livre())
    try:
        anki.preparar_a_pasta()
        instalar_a_sonda(anki)
        # a primeira abertura tira a pasta da "primeira vez" (nela o -p é ignorado) e já serve de E9a
        r["E9a_com_o_perfil_aberto"] = um_caso(anki, [], True)
        r["E9b_na_tela_de_perfis"] = um_caso(anki, ["-p", "NaoExiste"], False)
        r["log"] = ultimas_linhas_do_log(anki)
    finally:
        anki.fechar()
print(json.dumps(r, indent=2, ensure_ascii=False))
