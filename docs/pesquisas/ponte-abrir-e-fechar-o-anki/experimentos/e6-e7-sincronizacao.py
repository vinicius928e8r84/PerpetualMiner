#!/usr/bin/env python3
"""Pesquisa "a Ponte abre e fecha o Anki", E6 e E7: a sincronização ao abrir e ao fechar, num Anki de teste
(sem tela) da VPS, contra o servidor de sincronização que vem no próprio Anki (python -m anki.syncserver),
em 127.0.0.1. Nada de AnkiWeb nem de conta de ninguém: usuário e senha de teste, tudo em pasta descartável.

E6: abre com -p Teste (sincronização automática ligada), espera a sincronização da abertura, grava uma nota
    (por um complemento-sonda descartável, como a Ponte gravaria), fecha com SIGTERM e confere se a nota
    chegou ao servidor.
E7: o mesmo, mas o servidor é parado antes do fecho (o "sem internet" mais rápido: conexão recusada).
Nos dois, depois do fecho, lê o `usn` das notas na coleção local (só leitura, immutable=1): no cliente, -1 quer dizer
"ainda não foi para o servidor".

Uso: python3 e6-e7-sincronizacao.py <raiz do worktree> <python do Anki 26.11>
"""
import http.client
import importlib.util
import json
import os
import pickle
import random
import signal
import sqlite3
import subprocess
import sys
import textwrap
import time

RAIZ, PYTHON = sys.argv[1], sys.argv[2]
os.environ["PM_ANKI_PYTHON"] = PYTHON
spec = importlib.util.spec_from_file_location("h", os.path.join(RAIZ, ".agents/skills/verify-perpetualminer/scripts/anki-de-teste.py"))
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)

USUARIO, SENHA = "teste", "senha-de-teste"

SONDA = textwrap.dedent('''
    import json, os, time
    from aqt import mw, gui_hooks
    from aqt.qt import QTimer, QApplication
    ARQ, GATILHO = os.environ["PM_SONDA_LOG"], os.environ["PM_SONDA_GATILHO"]
    def anotar(evento, **extra):
        with open(ARQ, "a") as f:
            f.write(json.dumps(dict(t=time.time(), evento=evento, **extra)) + "\\n")
    gui_hooks.profile_did_open.append(lambda: anotar("profile_did_open"))
    gui_hooks.sync_will_start.append(lambda: anotar("sync_will_start"))
    gui_hooks.sync_did_finish.append(lambda: anotar("sync_did_finish"))
    gui_hooks.profile_will_close.append(lambda: anotar("profile_will_close"))
    gui_hooks.media_sync_did_start_or_stop.append(lambda rodando: anotar("media_sync", rodando=rodando))
    ultimo = [None]
    def olhar():
        vis = sorted("%s|%s" % (type(w).__name__, w.windowTitle()) for w in QApplication.topLevelWidgets() if w.isVisible())
        if vis != ultimo[0]:
            ultimo[0] = vis
            anotar("janelas", visiveis=vis)
        if os.path.exists(GATILHO) and mw.col:
            os.remove(GATILHO)
            nota = mw.col.new_note(mw.col.models.by_name("Basic"))
            nota["Front"], nota["Back"] = "frente de teste", "verso de teste"
            mw.col.add_note(nota, 1)
            anotar("escreveu", notas=mw.col.note_count())
    relogio = QTimer(mw)
    relogio.timeout.connect(olhar)
    relogio.start(100)
''')

PREPARAR_A_COLECAO = textwrap.dedent('''
    import json, sys
    from anki.collection import Collection
    caminho, endpoint, usuario, senha = sys.argv[1:5]
    col = Collection(caminho)
    auth = col.sync_login(usuario, senha, endpoint)
    out = col.sync_collection(auth, False)
    col.close_for_full_sync()
    col.full_upload_or_download(auth=auth, server_usn=None, upload=True)
    col.reopen(after_full_sync=True)
    col.close()
    print(json.dumps({"hkey": auth.hkey, "primeira_sincronizacao_pediu": int(out.required)}))
''')


def saude(porta):
    c = http.client.HTTPConnection("127.0.0.1", porta, timeout=2)
    try:
        c.request("GET", "/health")
        return json.loads(c.getresponse().read().decode())
    except (OSError, http.client.HTTPException, ValueError):
        return None
    finally:
        c.close()


def preparar_os_perfis(base, hkey, endpoint):
    agora = int(time.time())
    meta = dict(ver=0, updates=False, created=agora, id=random.randrange(0, 2 ** 63), lastMsg=0, suppressUpdate=True,
                firstRun=False, defaultLang="en_US", last_loaded_profile_name="Teste")
    perfil = dict(mainWindowGeom=None, mainWindowState=None, numBackups=50, lastOptimize=agora, searchHistory=[],
                  syncKey=hkey, syncUser=USUARIO, customSyncUrl=endpoint, syncMedia=True, autoSync=True,
                  allowHTML=False, importMode=1, lastColour="#00f", stripHTML=True, deleteMedia=False)
    db = sqlite3.connect(os.path.join(base, "prefs21.db"))
    db.execute("create table if not exists profiles (name text primary key collate nocase, data blob not null)")
    db.execute("insert into profiles values ('_global', ?)", (pickle.dumps(meta, protocol=4),))
    db.execute("insert into profiles values ('Teste', ?)", (pickle.dumps(perfil, protocol=4),))
    db.commit()
    db.close()


def notas_no_servidor(pasta):
    caminho = os.path.join(pasta, USUARIO, "collection.anki2")
    if not os.path.exists(caminho):
        return None
    db = sqlite3.connect("file:%s?mode=ro" % caminho, uri=True)
    try:
        return db.execute("select count() from notes").fetchone()[0]
    except sqlite3.OperationalError as e:
        return "não deu para ler com o servidor aberto (%s)" % e
    finally:
        db.close()


def usn_das_notas_locais(base):
    caminho = os.path.join(base, "Teste", "collection.anki2")
    db = sqlite3.connect("file:%s?mode=ro&immutable=1" % caminho, uri=True)
    try:
        return [linha[0] for linha in db.execute("select usn from notes order by id")]
    finally:
        db.close()


def eventos(arquivo, t0):
    if not os.path.exists(arquivo):
        return []
    with open(arquivo) as f:
        return [dict(json.loads(l), t=round(json.loads(l)["t"] - t0, 2)) for l in f if l.strip()]


class ServidorDeTeste:
    """O servidor de sincronização do próprio Anki, com o usuário de teste, numa pasta do Anki de teste."""

    def __init__(self, anki):
        self.pasta = os.path.join(anki.raiz, "servidor")
        porta = h.porta_livre()
        self.endpoint = "http://127.0.0.1:%d/" % porta
        self.log = open(os.path.join(anki.raiz, "servidor.log"), "w")
        self.processo = subprocess.Popen([PYTHON, "-m", "anki.syncserver"], stdout=self.log, stderr=subprocess.STDOUT,
                                         env=dict(os.environ, SYNC_USER1="%s:%s" % (USUARIO, SENHA), SYNC_BASE=self.pasta,
                                                  SYNC_HOST="127.0.0.1", SYNC_PORT=str(porta)), start_new_session=True)
        time.sleep(3)

    def notas(self):
        return notas_no_servidor(self.pasta)

    def rodando(self):
        return self.processo.poll() is None

    def parar(self):
        os.killpg(self.processo.pid, signal.SIGTERM)
        self.processo.wait(15)


def instalar_a_sonda(anki):
    sonda = os.path.join(anki.base, "addons21", "pm_sonda_1123")
    os.makedirs(sonda)
    with open(os.path.join(sonda, "__init__.py"), "w") as f:
        f.write(SONDA)


def preparar_a_colecao(anki, servidor):
    """Cria a coleção do perfil "Teste", entra no servidor de teste e sobe a coleção vazia. Devolve o que o script imprimiu."""
    os.makedirs(os.path.join(anki.base, "Teste"))
    return subprocess.run([PYTHON, "-I", "-c", PREPARAR_A_COLECAO, os.path.join(anki.base, "Teste", "collection.anki2"),
                           servidor.endpoint, USUARIO, SENHA], capture_output=True, text=True, timeout=120,
                          env=dict(os.environ, HOME=os.path.join(anki.raiz, "home")))


def log_da_sonda(anki):
    return os.path.join(anki.raiz, "sonda.jsonl")


def gatilho(anki):
    return os.path.join(anki.raiz, "escrever")


def abrir_o_anki_com_a_sonda(anki):
    ambiente = dict(anki.ambiente(), PM_SONDA_LOG=log_da_sonda(anki), PM_SONDA_GATILHO=gatilho(anki))
    anki.log = open(os.path.join(anki.raiz, "anki.log"), "w")
    anki.processo = subprocess.Popen(anki.comando() + ["-p", "Teste"], env=ambiente, stdin=subprocess.DEVNULL,
                                     stdout=anki.log, stderr=subprocess.STDOUT, start_new_session=True)


def esperar_o_perfil(anki, t0):
    perfil_s = None
    while time.time() - t0 < 120 and perfil_s is None:
        s = saude(anki.porta)
        if s and s.get("perfil") == "Teste":
            perfil_s = round(time.time() - t0, 2)
        time.sleep(0.1)
    return perfil_s


def esperar_o_evento(anki, t0, evento, segundos):
    fim = time.time() + segundos
    while time.time() < fim and not any(e["evento"] == evento for e in eventos(log_da_sonda(anki), t0)):
        time.sleep(0.1)


def abrir_sincronizar_e_gravar(anki, t0):
    """Abre com -p Teste, espera a sincronização ao abrir e, 2 s depois, pede à sonda que grave uma nota."""
    abrir_o_anki_com_a_sonda(anki)
    perfil_s = esperar_o_perfil(anki, t0)
    esperar_o_evento(anki, t0, "sync_did_finish", 60)
    time.sleep(2)
    open(gatilho(anki), "w").close()
    esperar_o_evento(anki, t0, "escreveu", 20)
    return perfil_s


def fechar_por_sigterm(anki, t0):
    r = {}
    t_fecho = time.time()
    r["sigterm_em_s"] = round(t_fecho - t0, 2)
    os.kill(anki.processo.pid, signal.SIGTERM)
    try:
        r["codigo_de_saida"] = anki.processo.wait(90)
        r["fechou_em_s"] = round(time.time() - t_fecho, 2)
    except subprocess.TimeoutExpired:
        r["codigo_de_saida"] = "ainda aberto depois de 90 s"
    return r


def ultimas_linhas_do_anki(anki):
    anki.log.flush()
    with open(os.path.join(anki.raiz, "anki.log"), errors="replace") as f:
        return [l.rstrip() for l in f if "Qt warning" not in l and l.strip()][-14:]


def medir_com_o_servidor_ligado(anki, servidor, parar_o_servidor_antes_de_fechar):
    r = {}
    preparo = preparar_a_colecao(anki, servidor)
    if preparo.returncode:
        return {"erro_ao_preparar": preparo.stderr[-800:]}
    preparo = json.loads(preparo.stdout.strip().splitlines()[-1])
    r["primeira_sincronizacao_da_colecao_nova_pediu"] = preparo["primeira_sincronizacao_pediu"]
    preparar_os_perfis(anki.base, preparo["hkey"], servidor.endpoint)
    r["notas_no_servidor_antes"] = servidor.notas()
    t0 = time.time()
    r["health_com_perfil_s"] = abrir_sincronizar_e_gravar(anki, t0)
    r["notas_no_servidor_antes_de_fechar"] = servidor.notas()
    if parar_o_servidor_antes_de_fechar:
        servidor.parar()
    time.sleep(1)
    r.update(fechar_por_sigterm(anki, t0))
    if servidor.rodando():
        time.sleep(1)
        servidor.parar()
    r["notas_no_servidor_depois"] = servidor.notas()
    r["usn_das_notas_locais_depois"] = usn_das_notas_locais(anki.base)
    r["linha_do_tempo"] = eventos(log_da_sonda(anki), t0)
    r["log_do_anki"] = ultimas_linhas_do_anki(anki)
    return r


def um_caso(nome, parar_o_servidor_antes_de_fechar):
    anki = h.AnkiDeTeste(h.porta_livre())
    servidor = None
    try:
        anki.preparar_a_pasta()
        instalar_a_sonda(anki)
        servidor = ServidorDeTeste(anki)
        return dict(caso=nome, **medir_com_o_servidor_ligado(anki, servidor, parar_o_servidor_antes_de_fechar))
    finally:
        if servidor is not None and servidor.rodando():
            h._parar_o_grupo(servidor.processo)
        anki.fechar()


resultado = []
with h.a_vez_do_anki_de_teste():
    resultado.append(um_caso("E6_fecho_com_servidor", False))
    resultado.append(um_caso("E7_fecho_sem_servidor", True))
print(json.dumps(resultado, indent=2, ensure_ascii=False))
