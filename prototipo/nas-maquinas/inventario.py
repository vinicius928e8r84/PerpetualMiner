"""PROTÓTIPO: o inventário da máquina, feito por fora da prova, para comparar antes e depois.

  python inventario.py tirar <saida.json>
  python inventario.py comparar <antes.json> <depois.json>

Só reprova por diferença nas seções EXATAS, ou por qualquer linha nova com a cara da prova em qualquer seção.
As outras seções mudam sozinhas numa máquina ligada: toda diferença delas é escrita, nenhuma é escondida.
"""
import codecs
import json
import os
import re
import subprocess
import sys

MAC = sys.platform == "darwin"
CASA = os.path.expanduser("~")
DA_PROVA = re.compile(r"perpetualminer|prova[ -]?113[23]|1873[23]|pm-prova|pm-ponte|\\python-3\.14\.11-embed", re.I)
FORA = {"work", "actions-runner", ".ssh", "hostedtoolcache"}


def rodar(*comando):
    r = subprocess.run(comando, capture_output=True)
    if r.returncode:
        return ["(o comando %s falhou: %s)" % (comando[0], r.stderr.decode("utf-8", "replace").strip()[:200])]
    return r.stdout.decode("utf-8", "replace").splitlines()


def atalho_de_pasta(caminho):
    """No Windows, `Application Data` aponta para a pasta que a contém: entrar nela é andar em círculo."""
    try:
        return bool(getattr(os.lstat(caminho), "st_reparse_tag", 0))
    except OSError:
        return False


def arvore(raiz, datas):
    linhas = []
    for pasta, pastas, arquivos in os.walk(raiz):
        if pasta == CASA:
            pastas[:] = [p for p in pastas if p not in FORA]
        linhas += [os.path.join(pasta, p) + os.sep for p in pastas]
        pastas[:] = [p for p in pastas if not atalho_de_pasta(os.path.join(pasta, p))]
        for nome in arquivos:
            caminho = os.path.join(pasta, nome)
            try:
                s = os.lstat(caminho)
                linhas.append("%s|%d%s" % (caminho, s.st_size, "|%d" % s.st_mtime_ns if datas else ""))
            except OSError:
                linhas.append(caminho + "|(sumiu ou não abre)")
    return linhas


def listar(pasta):
    return [os.path.join(pasta, n) for n in os.listdir(pasta)] if os.path.isdir(pasta) else ["(não existe) " + pasta]


def no_mac():
    apoio = os.path.join(CASA, "Library/Application Support")
    dominio = "gui/%d" % os.getuid()
    exatas = {
        "arquivos do Anki": arvore(os.path.join(apoio, "Anki2"), True),
        "programa do Anki": arvore("/Applications/Anki.app", True),
        "início com o computador (LaunchAgents e LaunchDaemons)": sum((arvore(p, True) for p in (os.path.join(CASA, "Library/LaunchAgents"), "/Library/LaunchAgents", "/Library/LaunchDaemons")), []),
        "launchd: ligados e desligados": rodar("launchctl", "print-disabled", dominio),
    }
    outras = {
        "Application Support": listar(apoio),
        "launchd: carregados": [linha.split("\t")[-1] for linha in rodar("launchctl", "list")],
        "Itens de Início do sistema (sfltool)": rodar("sudo", "-n", "sfltool", "dumpbtm"),
        "portas": sorted({" ".join((c[0], c[-2])) for c in (linha.split() for linha in rodar("lsof", "-nP", "-iTCP", "-sTCP:LISTEN")) if len(c) > 2}),
        "pasta temporária": listar("/private/tmp"),
    }
    return exatas, outras


def registro(chave, raiz):
    import winreg
    linhas = []
    try:
        with winreg.OpenKey(raiz, chave) as aberta:
            sub, valores, _ = winreg.QueryInfoKey(aberta)
            for i in range(valores):
                nome, valor, _ = winreg.EnumValue(aberta, i)
                linhas.append("%s\\%s=%s" % (chave, nome, valor.hex() if isinstance(valor, bytes) else valor))
            nomes = [winreg.EnumKey(aberta, i) for i in range(sub)]
    except OSError:
        return linhas
    for nome in nomes:
        linhas += registro((chave + "\\" + nome).lstrip("\\"), raiz)
    return linhas


def no_windows():
    import winreg
    aparencia, local = os.environ["APPDATA"], os.environ["LOCALAPPDATA"]
    menu = r"Microsoft\Windows\Start Menu\Programs\Startup"
    atual = r"Software\Microsoft\Windows\CurrentVersion"
    inicio = []
    for raiz, sigla in ((winreg.HKEY_CURRENT_USER, "HKCU "), (winreg.HKEY_LOCAL_MACHINE, "HKLM ")):
        for chave in ("Run", "RunOnce", r"Explorer\StartupApproved"):
            inicio += [sigla + linha for linha in registro(atual + "\\" + chave, raiz)]
    exatas = {
        "arquivos do Anki": arvore(os.path.join(aparencia, "Anki2"), True),
        "programa do Anki": arvore(os.environ["PASTA_DO_ANKI"], True),
        "início com o computador (pasta Inicializar)": arvore(os.path.join(aparencia, menu), True) + arvore(os.path.join(os.environ["PROGRAMDATA"], menu), True),
        "início com o computador (registro)": inicio,
    }
    outras = {
        "tarefas agendadas": [linha.split('","')[0] for linha in rodar("schtasks", "/query", "/fo", "csv", "/nh")],
        "registro do usuário inteiro (HKCU)": registro("", winreg.HKEY_CURRENT_USER),
        "AppData Local": listar(local),
        "portas": sorted({c[1] for c in (linha.split() for linha in rodar("netstat", "-ano", "-p", "TCP")) if len(c) > 3 and c[2].endswith(":0")}),
        "pasta temporária": listar(os.path.join(local, "Temp")),
    }
    return exatas, outras


def tirar(saida):
    exatas, outras = no_mac() if MAC else no_windows()
    outras["todos os arquivos do usuário"] = arvore(CASA, False)
    dados = {"exatas": {k: sorted(set(v)) for k, v in exatas.items()}, "outras": {k: sorted(set(v)) for k, v in outras.items()}}
    with open(saida, "w", encoding="utf-8") as arquivo:
        json.dump(dados, arquivo, ensure_ascii=False, indent=0)


def da_prova(linha):
    return DA_PROVA.search(linha) or DA_PROVA.search(codecs.encode(linha, "rot13"))


def comparar(antes, depois):
    a, d = (json.load(open(c, encoding="utf-8")) for c in (antes, depois))
    ruim = False
    for tipo in ("exatas", "outras"):
        for secao, linhas in a[tipo].items():
            sumiu, veio = sorted(set(linhas) - set(d[tipo][secao])), sorted(set(d[tipo][secao]) - set(linhas))
            restos = [linha for linha in veio if da_prova(linha)]
            igual = not sumiu and not veio
            print("%s  %s: %d linhas antes, %d depois%s" % ("IDÊNTICA" if igual else "MUDOU   ", secao, len(linhas), len(d[tipo][secao]), "  <-- RESTO DA PROVA" if restos else ""))
            for sinal, mudou in (("-", sumiu), ("+", veio)):
                for linha in [x for x in mudou if x in restos] + [x for x in mudou if x not in restos][:40]:
                    print("    %s %s" % (sinal, linha[:220]))
            if any(linha.startswith("(o comando") for linha in linhas):
                print("    ATENÇÃO: esta seção não foi lida:", linhas[0][:200])
            ruim = ruim or bool(restos) or (tipo == "exatas" and not igual)
    print("INVENTÁRIO:", "DIFERENTE onde não podia" if ruim else "nada da prova ficou, e o que tinha de ser idêntico é idêntico")
    return ruim


sys.stdout.reconfigure(encoding="utf-8")
sys.exit(tirar(sys.argv[2]) if sys.argv[1] == "tirar" else comparar(*sys.argv[2:4]))
