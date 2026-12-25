import json
import os
import shutil
import sys
import threading
import time
import zipfile

from anki_real import SAIDA, Mundo
from conexao import PACOTES, Conexao
from corrida import LINHAS, REINSTALAR, anotar, arvore, preparar_o_caso, saude_em, tentar

PAUSA_S = 6
OUTRO = "555000111"
ALARGAR = """
import os, sys, time, aqt.addons
original = aqt.addons.AddonManager.deleteAddon
def apagar_e_demorar(gerente, module):
    base = gerente.addonsFolder(module)
    original(gerente, module)
    open(%(marca)r, "w").close()
    %(gravacao)s
    time.sleep(%(pausa)d)
aqt.addons.AddonManager.deleteAddon = apagar_e_demorar
"""
GRAVACAO_FORCADA = ('sys.modules["1108882947.gravacao_de_json"].gravar_json('
                    'os.path.join(base, "user_files", "estado", "forcada.json"), {})')


INSISTIR = """
import os, sys, aqt.addons
base = mw.addonManager.addonsFolder("1108882947")
criar = os.mkdir
faltam, dentro = [3], []
def criar_com_gravacao_antes(caminho, *a, **k):
    do_instalador = sys._getframe(1).f_code.co_filename.endswith("addons.py")
    if do_instalador and faltam[0] and str(caminho) == base:
        faltam[0] -= 1
        dados = os.path.join(base, "user_files", "estado", "forcada.json")
        sys.modules["1108882947.gravacao_de_json"].gravar_json(dados, {})
    return criar(caminho, *a, **k)
os.mkdir = criar_com_gravacao_antes
"""


def arquivos_em(raiz):
    return sorted(os.path.relpath(os.path.join(p, n), raiz).replace(os.sep, "/") for p, _, ns in os.walk(raiz) for n in ns)


def segurar_a_ia(mundo):
    def segurar(_metodo, _autorizacao):
        fim = time.monotonic() + 60
        while not os.path.exists(mundo.arquivo("marca")) and time.monotonic() < fim:
            time.sleep(0.05)
        time.sleep(1)

    ja = len(mundo.openai.pedidos)
    mundo.openai.antes_de_responder = segurar
    mundo.enviar("bring up : Please bring up the topic", esperar=False)
    fim = time.monotonic() + 40
    while len(mundo.openai.pedidos) == ja and time.monotonic() < fim:
        time.sleep(0.05)
    anotar("preparo", "pedido à IA preso antes do botão", len(mundo.openai.pedidos) > ja)


def forcar(mundo, nome, para, natural):
    gravacao = "pass" if natural else GRAVACAO_FORCADA
    mundo.no_anki(ALARGAR % {"marca": mundo.arquivo("marca"), "gravacao": gravacao, "pausa": PAUSA_S})
    if natural:
        segurar_a_ia(mundo)
    with open(mundo.arquivo("ankiweb.json"), "w", encoding="utf-8") as a:
        json.dump({"pacote": PACOTES[para], "mtime": int(time.time())}, a)
    anotar(nome, "resposta ao botão", tentar(lambda: mundo.pedir("POST", "/atualizacao/agora", {})))
    os.remove(mundo.arquivo("ankiweb.json"))
    mundo.openai.antes_de_responder = lambda _metodo, _autorizacao: None
    time.sleep(8)


def reinstalar(mundo, para):
    return tentar(lambda: mundo.no_anki(REINSTALAR % PACOTES[para]))


def instalar_outro_complemento(mundo, nome):
    pacote = mundo.arquivo("outro.ankiaddon")
    with zipfile.ZipFile(pacote, "w") as z:
        z.writestr("__init__.py", "")
    anotar(nome, "instalar outro complemento", tentar(lambda: mundo.no_anki(
        "resultado = repr(mw.addonManager.install(%r, manifest={'package': %r, 'name': 'Outro'}))" % (pacote, OUTRO))))
    reserva = os.path.join(mundo.addons, "files_backup")
    dentro = os.path.join(mundo.addons, OUTRO, "user_files")
    anotar(nome, "depois do outro complemento", "files_backup existe: %s; arquivos da Conexão dentro do outro: %d" % (
        os.path.isdir(reserva), len(arquivos_em(dentro))))
    os.rename(dentro, reserva)
    shutil.rmtree(os.path.join(mundo.addons, OUTRO))


def recuperar_a_mao(mundo, nome, para):
    mundo.fechar(limite=160)
    quebrada = os.path.join(mundo.addons, "1108882947")
    if os.path.isdir(quebrada):
        shutil.move(quebrada, mundo.arquivo("1108882947-quebrada"))
    Mundo.abrir(mundo)
    anotar(nome, "reinstalar pelo código com a pasta quebrada fora de addons21", reinstalar(mundo, para))
    mundo.fechar(limite=160)
    anotar(nome, "Conexão volta", mundo.abrir())


def conferir_a_volta(mundo, nome, antes):
    configuracao, notas, arquivos = antes
    depois = mundo.configuracoes()
    anotar(nome, "configuração igual à de antes", depois == configuracao)
    anotar(nome, "configuração depois", json.dumps(depois, ensure_ascii=False))
    anotar(nome, "Cartões de antes presentes", all(n in mundo.notas() for n in notas))
    anotar(nome, "arquivos de dados que sumiram", sorted(set(arquivos) - set(arquivos_em(mundo.dados))))


def depois_da_quebra(mundo, nome, caso_pedido, antes):
    para, com_outro = caso_pedido
    reserva = os.path.join(mundo.addons, "files_backup")
    anotar(nome, "files_backup existe", os.path.isdir(reserva))
    anotar(nome, "arquivos de antes que faltam em files_backup",
           sorted(set(antes[2]) - set(arquivos_em(reserva)) - {"logs/complemento.log"}))
    anotar(nome, "reinstalar pelo código com a pasta quebrada no lugar", reinstalar(mundo, para))
    if com_outro:
        instalar_outro_complemento(mundo, nome)
    recuperar_a_mao(mundo, nome, para)
    conferir_a_volta(mundo, nome, antes)


def caso(de, para, natural, com_outro):
    nome = "%s->%s %s%s" % (de, para, "IA volta na janela" if natural else "gravação forçada",
                            " + outro complemento" if com_outro else "")
    mundo = Conexao("forcar")
    try:
        configuracao, notas = preparar_o_caso(mundo, de)
        antes = (configuracao, notas, arquivos_em(mundo.dados))
        forcar(mundo, nome, para, natural)
        anotar(nome, "pastas depois", json.dumps(arvore(mundo), ensure_ascii=False))
        anotar(nome, "fechar", tentar(lambda: mundo.fechar(limite=160)))
        Mundo.abrir(mundo)
        saude = saude_em(mundo, 40)
        anotar(nome, "Conexão carrega ao reabrir o Anki", saude or "NÃO")
        if not saude:
            depois_da_quebra(mundo, nome, (para, com_outro), antes)
        else:
            mundo.fechar(limite=160)
            mundo.abrir()
            conferir_a_volta(mundo, nome, antes)
    except Exception as erro:
        anotar(nome, "a prova parou", repr(erro)[:600])
    finally:
        mundo.acabar()


def pedir_a_atualizacao(mundo, nome, rotulo, para):
    with open(mundo.arquivo("ankiweb.json"), "w", encoding="utf-8") as a:
        json.dump({"pacote": PACOTES[para], "mtime": int(time.time())}, a)
    anotar(nome, rotulo, tentar(lambda: mundo.pedir("POST", "/atualizacao/agora", {})))


def insistir(de, para):
    nome = "%s->%s gravação nas três tentativas" % (de, para)
    mundo = Conexao("forcar")
    try:
        configuracao, notas = preparar_o_caso(mundo, de)
        antes = (configuracao, notas, arquivos_em(mundo.dados))
        mundo.no_anki(INSISTIR)
        pedir_a_atualizacao(mundo, nome, "primeiro pedido", para)
        anotar(nome, "pastas depois da falha", json.dumps(arvore(mundo), ensure_ascii=False))
        anotar(nome, "files_backup existe", os.path.isdir(os.path.join(mundo.addons, "files_backup")))
        anotar(nome, "arquivos que sumiram depois da falha", sorted(set(antes[2]) - set(arquivos_em(mundo.dados))))
        pedir_a_atualizacao(mundo, nome, "tentar de novo", para)
        os.remove(mundo.arquivo("ankiweb.json"))
        mundo.fechar(limite=160)
        Mundo.abrir(mundo)
        anotar(nome, "Conexão carrega ao reabrir o Anki", saude_em(mundo, 40) or "NÃO")
        mundo.fechar(limite=160)
        mundo.abrir()
        conferir_a_volta(mundo, nome, antes)
    except Exception as erro:
        anotar(nome, "a prova parou", repr(erro)[:600])
    finally:
        mundo.acabar()


def principal():
    PACOTES["0.4.57"], PACOTES["0.4.58"], PACOTES["conserto"] = (os.path.abspath(a) for a in sys.argv[1:4])
    for de, para, natural, com_outro in (("0.4.58", "0.4.59", False, True), ("0.4.58", "0.4.57", False, False),
                                         ("conserto", "0.4.58", False, False)):
        caso(de, para, natural, com_outro)
    insistir("conserto", "0.4.58")
    os.makedirs(SAIDA, exist_ok=True)
    with open(os.path.join(SAIDA, "forcar.md"), "w", encoding="utf-8") as a:
        a.write("| Caso | O quê | Resultado |\n|---|---|---|\n" + "\n".join(LINHAS) + "\n")


if __name__ == "__main__":
    principal()
