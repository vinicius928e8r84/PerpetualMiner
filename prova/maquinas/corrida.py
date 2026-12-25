import json
import os
import shutil
import sys
import threading
import time

from anki_real import SAIDA, Mundo, diga
from conexao import CHAVE, PACOTES, Conexao
from ida_e_volta import enviar_com_o_download_preso

PAUSA_S = 10
ALARGAR = """
import os, time, aqt.addons
original = aqt.addons.AddonManager.deleteAddon
def apagar_e_demorar(gerente, module):
    base = gerente.addonsFolder(module)
    original(gerente, module)
    time.sleep(%d)
    achado = [os.path.relpath(os.path.join(p, n), base) for p, _, ns in os.walk(base) for n in ns]
    with open(%r, "w", encoding="utf-8") as a:
        a.write("pasta recriada: %%s; arquivos: %%s" %% (os.path.isdir(base), achado[:12]))
aqt.addons.AddonManager.deleteAddon = apagar_e_demorar
"""
REINSTALAR = """
r = mw.addonManager.install(%r, manifest={"package": "1108882947", "name": "PerpetualMiner"})
resultado = repr(r)
"""
LINHAS = []


def arvore(mundo):
    achado = {}
    for nome in sorted(os.listdir(mundo.addons)):
        if nome != "000_prova":
            raiz = os.path.join(mundo.addons, nome)
            arquivos = [os.path.relpath(os.path.join(p, n), raiz) for p, _, ns in os.walk(raiz) for n in ns]
            achado[nome] = {"arquivos": len(arquivos), "tem_codigo": "__init__.py" in arquivos,
                            "no_topo": sorted({a.split(os.sep)[0] for a in arquivos})[:12]}
    return achado


def saude_em(mundo, segundos):
    fim = time.monotonic() + segundos
    while time.monotonic() < fim:
        try:
            return mundo.saude()
        except Exception:
            time.sleep(0.5)
    return None


def tentar(f):
    try:
        return f()
    except Exception as erro:
        return "erro: %r" % (erro,)


def anotar(caso, chave, valor):
    diga(caso, "|", chave, "|", valor)
    LINHAS.append("| %s | %s | %s |" % (caso, chave, str(valor).replace("|", "/").replace("\n", " ")[:600]))


def salvar_um_ajuste(mundo, nome):
    anotar(nome, "salvar o teto no meio da instalação", tentar(lambda: mundo.pedir("POST", "/custos/teto/definir", {"limitUsd": 9})[0]))


def preparar_o_caso(mundo, de):
    mundo.preparar(de)
    mundo.pedir("POST", "/ia/openai/chave", {"chave": CHAVE})
    mundo.pedir("POST", "/custos/teto/definir", {"limitUsd": 7})
    mundo.enviar("gave up : She gave up smoking")
    return mundo.configuracoes(), mundo.notas()


def apertar_o_botao(mundo, nome, para, com_ajuste):
    publicado = mundo.arquivo("ankiweb.json")
    with open(publicado, "w", encoding="utf-8") as a:
        json.dump({"pacote": PACOTES[para], "mtime": int(time.time())}, a)
    ajuste = threading.Timer(PAUSA_S / 2, salvar_um_ajuste, (mundo, nome))
    if com_ajuste:
        ajuste.start()
    anotar(nome, "resposta ao botão", tentar(lambda: mundo.pedir("POST", "/atualizacao/agora", {})))
    anotar(nome, "dentro da janela", tentar(lambda: open(mundo.arquivo("janela.txt"), encoding="utf-8").read()))
    os.remove(publicado)
    time.sleep(8)
    mundo.openverse.baixados.atraso = 0


def reabrir(mundo, nome):
    anotar(nome, "pastas depois", json.dumps(arvore(mundo), ensure_ascii=False))
    anotar(nome, "fechar", tentar(lambda: mundo.fechar(limite=160)))
    Mundo.abrir(mundo)
    saude = saude_em(mundo, 100)
    anotar(nome, "Conexão carrega ao reabrir o Anki", saude or "NÃO")
    return saude


def por_os_dados_de_volta_a_mao(mundo, nome, para):
    mundo.fechar(limite=160)
    pasta = os.path.join(mundo.addons, "1108882947")
    shutil.rmtree(os.path.join(pasta, "user_files"), ignore_errors=True)
    os.makedirs(pasta, exist_ok=True)
    os.rename(os.path.join(mundo.addons, "files_backup"), os.path.join(pasta, "user_files"))
    Mundo.abrir(mundo)
    anotar(nome, "reinstalar depois de mover files_backup à mão", tentar(lambda: mundo.no_anki(REINSTALAR % PACOTES[para])))


def sair_do_buraco(mundo, nome, para, antes):
    anotar(nome, "reinstalar pelo código", tentar(lambda: mundo.no_anki(REINSTALAR % PACOTES[para])))
    anotar(nome, "pastas depois de reinstalar", json.dumps(arvore(mundo), ensure_ascii=False))
    if os.path.isdir(os.path.join(mundo.addons, "files_backup")):
        por_os_dados_de_volta_a_mao(mundo, nome, para)
    mundo.fechar(limite=160)
    anotar(nome, "Conexão volta", mundo.abrir())
    anotar(nome, "configuração depois", json.dumps(mundo.configuracoes(), ensure_ascii=False))
    anotar(nome, "configuração de antes", json.dumps(antes[0], ensure_ascii=False))
    anotar(nome, "Cartões de antes presentes", all(n in mundo.notas() for n in antes[1]))


def caso(de, para, com_ajuste):
    nome = "%s->%s %s" % (de, para, "com ajuste salvo na janela" if com_ajuste else "com Envio")
    mundo = Conexao("corrida")
    try:
        antes = preparar_o_caso(mundo, de)
        mundo.no_anki(ALARGAR % (PAUSA_S, mundo.arquivo("janela.txt")))
        enviar_com_o_download_preso(mundo, "bring up : Please bring up the topic", 6)
        apertar_o_botao(mundo, nome, para, com_ajuste)
        if reabrir(mundo, nome):
            anotar(nome, "versão no disco", tentar(mundo.versao_no_disco))
        else:
            sair_do_buraco(mundo, nome, para, antes)
    except Exception as erro:
        anotar(nome, "a prova parou", repr(erro)[:600])
    finally:
        mundo.acabar()


def principal():
    PACOTES["0.4.57"], PACOTES["0.4.58"] = (os.path.abspath(a) for a in sys.argv[1:3])
    for de, para in (("0.4.58", "0.4.57"), ("0.4.59", "0.4.58"), ("0.4.58", "0.4.59")):
        for com_ajuste in (True, False):
            caso(de, para, com_ajuste)
    os.makedirs(SAIDA, exist_ok=True)
    with open(os.path.join(SAIDA, "corrida.md"), "w", encoding="utf-8") as a:
        a.write("| Caso | O quê | Resultado |\n|---|---|---|\n" + "\n".join(LINHAS) + "\n")


if __name__ == "__main__":
    principal()
