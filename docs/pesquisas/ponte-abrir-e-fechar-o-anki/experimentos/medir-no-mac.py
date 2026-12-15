#!/usr/bin/env python3
"""Pesquisa "a Ponte abre e fecha o Anki": o que a pessoa vê no Mac quando o Anki é aberto em segundo plano.

Roda no Mac pelo no-mac.sh (a trava do Mac). Só a biblioteca padrão (o Python 3.9 do macOS).

Para cada jeito de abrir, o script abre o Anki.app instalado com uma pasta base descartável (-b, dentro do
TMPDIR da execução) e um perfil "Teste" novo, sem conta do AnkiWeb, e anota a cada 0,25 s: o app da frente
(lsappinfo front), se o Anki está escondido, e quando a coleção do perfil abre (lsof). Depois fecha o Anki
com SIGTERM, como o conserto faz, e mede quanto ele leva para sair.

Uso: python3 medir-no-mac.py [--so-conferir]   (--so-conferir só testa as sondas, sem abrir nada)

Proteções:
- não roda se algum Anki já está aberto (o Anki 24.11 tem a chave de instância única fixa: abrir outro só
  traria o Anki da pessoa para a frente);
- não roda se alguém mexeu no Mac nos últimos 120 s (HIDIdleTime);
- a pasta Anki2 da pessoa: só a contagem e um hash de nomes, tamanhos e datas, antes e depois; nada dela
  é impresso.
"""
import hashlib
import json
import os
import pickle
import random
import re
import signal
import sqlite3
import subprocess
import sys
import time

APP = os.environ.get("PM_ANKI_APP", "/Applications/Anki.app")
OCIOSO_MINIMO_S = 120
ESPERA_DO_PERFIL_S = 90
OLHAR_DEPOIS_S = 8
# As duas chaves do Qt que puxam o app para a frente: ao terminar de abrir (QCocoaApplicationDelegate,
# applicationDidFinishLaunching) e a cada raise_() de janela visível (QCocoaWindow::raise).
SEM_PUXAR = ["QT_MAC_DISABLE_FOREGROUND_APPLICATION_TRANSFORM=1", "QT_MAC_SET_RAISE_PROCESS=0"]
JEITOS = [
    ("A_open_-n_-g", ["-n", "-g"], []),
    ("B_open_-n_-g_sem_puxar", ["-n", "-g"], SEM_PUXAR),
    ("C_open_-n_-g_-j_sem_puxar", ["-n", "-g", "-j"], SEM_PUXAR),
    ("D_open_-n_-g_-j", ["-n", "-g", "-j"], []),
]


def rodar(*cmd):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=10).stdout
    except (OSError, subprocess.TimeoutExpired):
        return ""


def ocioso_s():
    m = re.search(r'"HIDIdleTime" = (\d+)', rodar("/usr/sbin/ioreg", "-c", "IOHIDSystem", "-d", "4"))
    return int(m.group(1)) / 1e9 if m else None


def anki_rodando():
    return [l for l in rodar("/bin/ps", "-axww", "-o", "pid=,command=").splitlines() if "/Anki.app/Contents/MacOS/" in l]


def app_da_frente():
    asn = rodar("/usr/bin/lsappinfo", "front").strip()
    if not asn:
        return None
    m = re.search(r'"LSDisplayName"="([^"]*)"', rodar("/usr/bin/lsappinfo", "info", "-only", "name", asn))
    return m.group(1) if m else asn


def anki_escondido(pid):
    asn = rodar("/usr/bin/lsappinfo", "find", "pid=%d" % pid).strip() if pid else ""
    m = re.search(r'"Hidden"=(\w+)', rodar("/usr/bin/lsappinfo", "info", "-only", "hidden", asn)) if asn else None
    return m.group(1) if m else None


def soma_da_pasta_da_pessoa():
    pasta = os.path.expanduser("~/Library/Application Support/Anki2")
    h, n = hashlib.sha256(), 0
    for raiz, _, arquivos in os.walk(pasta):
        for nome in sorted(arquivos):
            caminho = os.path.join(raiz, nome)
            try:
                st = os.lstat(caminho)
            except OSError:
                continue
            n += 1
            h.update(("%s\0%d\0%d\n" % (caminho, st.st_size, int(st.st_mtime))).encode())
    return {"arquivos": n, "soma": h.hexdigest()[:12]}


def preparar_a_base(base):
    """prefs21.db sem "primeira vez" (o Anki não pergunta o idioma) e com um perfil só, "Teste"."""
    os.makedirs(base)
    agora = int(time.time())
    meta = dict(ver=0, updates=False, created=agora, id=random.randrange(0, 2 ** 63), lastMsg=0,
                suppressUpdate=True, firstRun=False, defaultLang="en_US",
                # as chaves que o Anki 24.11 e o 26.11 leem (profiles.py: check_for_updates, check_for_addon_updates)
                check_for_updates=False, check_for_addon_updates=False)
    perfil = dict(mainWindowGeom=None, mainWindowState=None, numBackups=50, lastOptimize=agora, searchHistory=[],
                  syncKey=None, syncMedia=True, autoSync=True, allowHTML=False, importMode=1,
                  lastColour="#00f", stripHTML=True, deleteMedia=False)
    db = sqlite3.connect(os.path.join(base, "prefs21.db"))
    db.execute("create table if not exists profiles (name text primary key collate nocase, data blob not null)")
    db.execute("insert into profiles values ('_global', ?)", (pickle.dumps(meta, protocol=4),))
    db.execute("insert into profiles values ('Teste', ?)", (pickle.dumps(perfil, protocol=4),))
    db.commit()
    db.close()


def pid_do_nosso_anki(base):
    for linha in anki_rodando():
        if base in linha:
            return int(linha.split()[0])
    return None


def colecao_aberta_por(base, pid):
    saida = rodar("/usr/sbin/lsof", "-t", os.path.join(base, "Teste", "collection.anki2"))
    return pid is not None and str(pid) in saida.split()


def comando_do_jeito(opcoes, ambiente, base):
    comando = ["/usr/bin/open"] + opcoes
    for v in ambiente:
        comando += ["--env", v]
    return comando + ["-a", APP, "--args", "-b", base, "-p", "Teste"]


class Observacao:
    """O que se vê a cada 0,25 s, do open até OLHAR_DEPOIS_S depois de a coleção abrir."""

    def __init__(self, base):
        self.base, self.pid, self.aberta_em, self.ultimo = base, None, None, None
        self.linha_do_tempo = []

    def anotar_a_tela(self, agora):
        estado = (app_da_frente(), anki_escondido(self.pid))
        if estado != self.ultimo:
            self.linha_do_tempo.append({"s": agora, "frente": estado[0], "anki_escondido": estado[1]})
            self.ultimo = estado

    def anotar_a_colecao(self, agora):
        if self.aberta_em is None and colecao_aberta_por(self.base, self.pid):
            self.aberta_em = agora
            self.linha_do_tempo.append({"s": agora, "evento": "colecao_aberta"})

    def ja_viu_o_bastante(self, agora):
        if self.aberta_em is None:
            return False
        return agora > self.aberta_em + OLHAR_DEPOIS_S

    def olhar(self, t0):
        while time.monotonic() - t0 < ESPERA_DO_PERFIL_S:
            agora = round(time.monotonic() - t0, 2)
            self.pid = self.pid or pid_do_nosso_anki(self.base)
            self.anotar_a_tela(agora)
            self.anotar_a_colecao(agora)
            if self.ja_viu_o_bastante(agora):
                break
            time.sleep(0.25)


def backups(base):
    pasta = os.path.join(base, "Teste", "backups")
    return set(os.listdir(pasta)) if os.path.isdir(pasta) else set()


def fechar_por_sigterm(base, pid):
    """Fecha como o conserto do Mac fecha (SIGTERM) e mede a saída; se o Anki de teste não sai em 60 s, SIGKILL."""
    fecho = {"pid": True}
    antes_b = backups(base)
    t1 = time.monotonic()
    os.kill(pid, signal.SIGTERM)
    while time.monotonic() - t1 < 60 and pid_do_nosso_anki(base):
        time.sleep(0.25)
    fecho["saiu_em_s"] = round(time.monotonic() - t1, 2) if not pid_do_nosso_anki(base) else None
    fecho["backup_novo"] = len(backups(base) - antes_b)
    fecho["frente_depois"] = app_da_frente()
    if pid_do_nosso_anki(base):
        os.kill(pid, signal.SIGKILL)
        fecho["precisou_de_kill"] = True
    return fecho


def um_jeito(nome, opcoes, ambiente, base):
    t0 = time.monotonic()
    comando = comando_do_jeito(opcoes, ambiente, base)
    antes = app_da_frente()
    subprocess.run(comando, timeout=30)
    vista = Observacao(base)
    vista.olhar(t0)
    fecho = fechar_por_sigterm(base, vista.pid) if vista.pid else {"pid": False}
    return {"jeito": nome, "comando": " ".join(c if base not in c else "<base>" for c in comando),
            "frente_antes": antes, "colecao_aberta_s": vista.aberta_em, "linha_do_tempo": vista.linha_do_tempo, "fecho": fecho}


def main():
    r = {"macos": rodar("/usr/bin/sw_vers", "-productVersion").strip(),
         "anki": rodar("/usr/bin/defaults", "read", os.path.join(APP, "Contents", "Info.plist"), "CFBundleShortVersionString").strip()}
    ocioso = ocioso_s()
    r["ocioso_s"] = round(ocioso, 1) if ocioso is not None else None
    if "--so-conferir" in sys.argv:
        finder = rodar("/usr/bin/pgrep", "-x", "Finder").split()
        r["conferir"] = {"ankis_abertos": len(anki_rodando()), "frente": app_da_frente(),
                         "finder_escondido": anki_escondido(int(finder[0])) if finder else None}
    elif anki_rodando():
        r["parou"] = "já havia um Anki aberto: nada foi aberto"
    elif ocioso is None:
        r["parou"] = "não deu para ler o tempo ocioso (ioreg): nada foi aberto"
    elif ocioso < OCIOSO_MINIMO_S:
        r["parou"] = "alguém usou o Mac há menos de %d s: nada foi aberto" % OCIOSO_MINIMO_S
    else:
        r["pasta_da_pessoa_antes"] = soma_da_pasta_da_pessoa()
        tmp = os.environ.get("TMPDIR") or "/private/tmp"
        r["jeitos"] = []
        for i, (nome, opcoes, ambiente) in enumerate(JEITOS):
            base = os.path.join(tmp, "pm-ponte-1123-base-%d" % i)
            preparar_a_base(base)
            r["jeitos"].append(um_jeito(nome, opcoes, ambiente, base))
            time.sleep(3)
        r["pasta_da_pessoa_depois"] = soma_da_pasta_da_pessoa()
        r["sobrou_anki"] = len(anki_rodando())
    print(json.dumps(r, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    sys.exit(main())
