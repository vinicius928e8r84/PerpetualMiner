#!/usr/bin/env python3
"""Pesquisa "a Ponte abre e fecha o Anki", E1 a E4: mede, num Anki de teste (sem tela) da VPS, quanto tempo o Anki leva até a Conexão
responder e até o perfil abrir; o que a segunda instância faz com -p; e o caminho do fecho por SIGTERM.

Uso: python3 e1-a-e4-abrir-e-fechar.py <raiz do worktree> <python do Anki 26.11>
Nada do dono: pasta descartável do harness (anki-de-teste.py), perfil e coleção novos, sem login no AnkiWeb.
"""
import glob
import http.client
import importlib.util
import json
import os
import signal
import subprocess
import sys
import time

RAIZ, PYTHON = sys.argv[1], sys.argv[2]
os.environ["PM_ANKI_PYTHON"] = PYTHON
spec = importlib.util.spec_from_file_location(
    "anki_de_teste_harness", os.path.join(RAIZ, ".agents/skills/verify-perpetualminer/scripts/anki-de-teste.py")
)
h = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h)

resultado = {"python": PYTHON}


def saude(porta):
    ligacao = http.client.HTTPConnection("127.0.0.1", porta, timeout=2)
    try:
        ligacao.request("GET", "/health")
        return json.loads(ligacao.getresponse().read().decode("utf-8"))
    except (OSError, http.client.HTTPException, ValueError):
        return None
    finally:
        ligacao.close()


VIVOS = []


def lancar(anki, extra, log):
    VIVOS.append(None)
    VIVOS[-1] = subprocess.Popen(
        anki.comando() + list(extra), env=anki.ambiente(), stdin=subprocess.DEVNULL,
        stdout=log, stderr=subprocess.STDOUT, start_new_session=True,
    )
    return VIVOS[-1]


def anotar_o_primeiro_health(marcos, s, agora):
    if marcos["health_ok_s"] is not None:
        return
    if s and s.get("ok"):
        marcos["health_ok_s"] = agora
        marcos["perfil_no_primeiro_health"] = s.get("perfil")


def tela_de_perfis_por_20s(marcos, agora):
    """A Conexão responde há mais de 20 s e o perfil não abriu: o Anki ficou na tela de perfis (E4)."""
    if marcos["health_ok_s"] is None:
        return False
    return agora > marcos["health_ok_s"] + 20


def anotar_e_ver_se_acabou(marcos, s, agora, espera_perfil):
    anotar_o_primeiro_health(marcos, s, agora)
    if s and s.get("perfil"):
        marcos["perfil_s"] = agora
        marcos["perfil"] = s.get("perfil")
        return True
    if espera_perfil or not tela_de_perfis_por_20s(marcos, agora):
        return False
    marcos["perfil_depois_de_20s"] = s.get("perfil") if s else None
    return True


def medir_a_abertura(anki, extra, nome, espera_perfil=True):
    log = open(os.path.join(anki.raiz, nome + ".log"), "w")
    t0 = time.monotonic()
    p = lancar(anki, extra, log)
    marcos = {"health_ok_s": None, "perfil_s": None, "perfil": None}
    while time.monotonic() - t0 < 120:
        if p.poll() is not None:
            marcos["saiu_sozinho"] = p.returncode
            break
        if anotar_e_ver_se_acabou(marcos, saude(anki.porta), round(time.monotonic() - t0, 2), espera_perfil):
            break
        time.sleep(0.1)
    return p, log, marcos


def fechar_por_sigterm(anki, p):
    perfil_dir = os.path.join(anki.base, "User 1")
    antes = sorted(glob.glob(os.path.join(perfil_dir, "backups", "*")))
    t0 = time.monotonic()
    os.kill(p.pid, signal.SIGTERM)  # só o processo do Anki, como o conserto do Mac faz
    rc = esperar_a_saida(p, 60)
    dt = round(time.monotonic() - t0, 2)
    depois = sorted(glob.glob(os.path.join(perfil_dir, "backups", "*")))
    return {
        "saiu_em_s": dt,
        "codigo": rc,
        "backups_novos": [os.path.basename(x) for x in depois if x not in antes],
        "wal_sobrou": os.path.exists(os.path.join(perfil_dir, "collection.anki2-wal")),
    }


def esperar_a_saida(p, segundos):
    try:
        return p.wait(segundos)
    except subprocess.TimeoutExpired:
        return None


def e1_primeira_abertura(anki):
    """E1: primeira abertura (pasta nova, sem -p: o Anki cria e carrega "User 1")."""
    p, log, m = medir_a_abertura(anki, [], "e1")
    resultado["E1_primeira_abertura"] = m
    resultado["E1_fecho_sigterm"] = fechar_por_sigterm(anki, p)
    log.close()


def perfis_na_pasta(anki):
    return sorted(x for x in os.listdir(anki.base) if os.path.isdir(os.path.join(anki.base, x)) and x != "addons21")


def e3_segunda_instancia(anki):
    """E3: com o Anki aberto, outra instância com a mesma chave e -p de outro perfil."""
    log3 = open(os.path.join(anki.raiz, "e3.log"), "w")
    t0 = time.monotonic()
    p3 = lancar(anki, ["-p", "Outro"], log3)
    rc3 = esperar_a_saida(p3, 60)
    if rc3 is None:
        p3.kill()
    log3.close()
    with open(os.path.join(anki.raiz, "e3.log"), errors="replace") as f:
        saida3 = [l.strip() for l in f if l.strip()][-5:]
    time.sleep(2)
    s = saude(anki.porta)
    resultado["E3_segunda_instancia"] = {
        "saiu_em_s": round(time.monotonic() - t0 - 2, 2), "codigo": rc3, "ultimas_linhas": saida3,
        "perfil_do_primeiro_depois": s.get("perfil") if s else None,
        "perfis_na_pasta": perfis_na_pasta(anki),
    }


def e2_e_e3(anki):
    """E2: segunda abertura com -p "User 1"; com ela aberta, o E3."""
    p, log, m = medir_a_abertura(anki, ["-p", "User 1"], "e2")
    resultado["E2_abertura_com_p"] = m
    e3_segunda_instancia(anki)
    resultado["E2_fecho_sigterm"] = fechar_por_sigterm(anki, p)
    log.close()


def e4_perfil_que_nao_existe(anki):
    """E4: -p de um perfil que não existe."""
    p, log, m = medir_a_abertura(anki, ["-p", "NaoExiste"], "e4", espera_perfil=False)
    resultado["E4_p_inexistente"] = m
    t0 = time.monotonic()
    os.kill(p.pid, signal.SIGTERM)
    rc = esperar_a_saida(p, 60)
    resultado["E4_fecho_sigterm"] = {"saiu_em_s": round(time.monotonic() - t0, 2), "codigo": rc}
    log.close()


def guardar_o_fim_dos_logs(anki):
    for nome in ("e1", "e2", "e4"):
        caminho = os.path.join(anki.raiz, nome + ".log")
        if os.path.exists(caminho):
            with open(caminho, errors="replace") as f:
                resultado.setdefault("logs", {})[nome] = [l.rstrip() for l in f][-8:]


def main():
    with h.a_vez_do_anki_de_teste():
        anki = h.AnkiDeTeste(h.porta_livre())
        anki.preparar_a_pasta()
        try:
            e1_primeira_abertura(anki)
            e2_e_e3(anki)
            e4_perfil_que_nao_existe(anki)
        finally:
            guardar_o_fim_dos_logs(anki)
            for vivo in VIVOS:
                h._parar_o_grupo(vivo)
            anki.processo = None
            anki.fechar()
    print(json.dumps(resultado, indent=2, ensure_ascii=False))


main()
