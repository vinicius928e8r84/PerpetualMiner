# 7. Não provado, e o roteiro do Windows (para o chief)

Parte da pesquisa [Como a Ponte se atualiza sozinha sem o Anki abrir](../ponte-atualizacao.md).

## O que não foi provado

- **O que prende a pasta de uma Ponte viva no Windows** (W1): a pasta de trabalho e os arquivos abertos, e não o código importado. A leitura sustenta isso (a doc da Microsoft, o CPython, #502, #539). Só o Windows prova.
- **Quanto tempo a porta leva para passar de uma Ponte para a outra no Windows** (W2), sem `SO_REUSEADDR`, como o servidor da Conexão faz lá.
- **Se uma Ponte lançada com `DETACHED_PROCESS` segue viva depois que a velha sai** (W3).
- **Fechar o Anki no meio de uma instalação deixa o complemento pela metade.** Foi lido no código do Anki e na doc do Python ([parte 1](1-pelo-complemento-quando-o-anki-abre.md)), não reproduzido. Reproduzir pede um Anki de verdade, e o ganho é pouco: a regra "não fechar o Anki enquanto ele instala" sai barata de qualquer jeito.
- **A Chrome Web Store aceitar que a extensão entregue a Ponte que traz** ([parte 4](4-a-extensao-entrega-a-ponte.md)). É leitura das políticas, não resposta da loja.
- **Os termos do AnkiWeb proibirem a via 2** ([parte 2](2-baixar-do-ankiweb-fora-do-anki.md)). É leitura do texto, não parecer jurídico.
- **O Defender ou o Gatekeeper reagirem a um processo que baixa `.py` e os roda** (via 3). Isso é assunto de [#1121](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1121).
- **O Ed25519 corrigido.** Só o código do RFC como está foi medido. A versão corrigida não foi escrita.
- **Quantas pessoas estudam só no celular**, para quem a via 1 quase nunca anda. Isto é **não medido**: não há dado, e esta pesquisa não usou dado de ninguém.

O Mac não foi usado. O `rename`, o `unlink` e o `SO_REUSEADDR` seguem o POSIX no Mac como no Linux, então os resultados do Linux devem valer lá. Ainda assim, no Mac eles estão **não provados**. Nada da recomendação depende de algo que só o Mac tem.

## O roteiro W (para o chief, no Windows)

**O que ele faz.** Só usa a biblioteca padrão. Ele não abre o Anki e não toca em nada fora de uma pasta temporária `ponte-1124-…`, que ele mesmo cria e apaga no fim. Ele leva poucos segundos. Só se a porta demorar a voltar (W2) ele espera mais, até 5 minutos.

**Como rodar.** Salve o bloco abaixo como `roteiro_w.py` numa pasta vazia, fora de qualquer pasta do Anki. Rode-o com o Python do Anki, ou com qualquer Python 3.9 ou mais novo, sempre com `-I`. No Anki de hoje, o Python fica em `%LOCALAPPDATA%\AnkiProgramFiles\.venv\Scripts\python.exe`:

```bat
"%LOCALAPPDATA%\AnkiProgramFiles\.venv\Scripts\python.exe" -I roteiro_w.py
```

**O que mandar de volta:** o JSON que ele imprime.

```python
# Roteiro W da pesquisa #1124: trocar a pasta de uma Ponte viva e passar a porta.
# Só biblioteca padrão. Não abre o Anki, não toca em nada fora de uma pasta temporária, que sai no fim.
import json, os, shutil, socket, subprocess, sys, tempfile, time

raiz = tempfile.mkdtemp(prefix="ponte-1124-")
neutra = os.path.join(raiz, "neutra")
os.makedirs(neutra)
resultado = {"python": sys.version.split()[0], "sistema": sys.platform}


def versao(nome):
    pasta = os.path.join(raiz, nome)
    os.makedirs(os.path.join(pasta, "ponte"))
    with open(os.path.join(pasta, "ponte", "__init__.py"), "w") as f:
        f.write("from . import rotas\n")
    with open(os.path.join(pasta, "ponte", "rotas.py"), "w") as f:
        f.write("VERSAO = %r\n" % nome)
    return pasta


def filho(codigo, cwd):
    p = subprocess.Popen([sys.executable, "-I", "-c", codigo], cwd=cwd, stdout=subprocess.PIPE, text=True)
    p.stdout.readline()  # espera a linha "pronta"
    return p


def tentar(acao):
    try:
        acao()
        return "ok"
    except OSError as e:
        return "%s: %s" % (type(e).__name__, e)


def importar_e_esperar(pasta, abrir_log=False):
    log = "open(%r, 'a')\n" % os.path.join(pasta, "ponte.log") if abrir_log else ""
    return "import sys, time\nsys.path.insert(0, %r)\nimport ponte\n%sprint('pronta', flush=True)\ntime.sleep(60)\n" % (pasta, log)


casos = [("W1a pasta de trabalho fora, nada aberto", "a", "neutra", False),
         ("W1b pasta de trabalho dentro da versão", "b", "dentro", False),
         ("W1c um log aberto dentro da versão", "c", "neutra", True)]
for titulo, nome, onde, log in casos:
    pasta = versao(nome)
    p = filho(importar_e_esperar(pasta, log), pasta if onde == "dentro" else neutra)
    resultado[titulo] = {"renomear": tentar(lambda: os.rename(pasta, pasta + "-velha"))}
    alvo = pasta + "-velha" if os.path.exists(pasta + "-velha") else pasta
    resultado[titulo]["apagar"] = tentar(lambda: shutil.rmtree(alvo))
    p.kill(); p.wait()

pasta = versao("d")
p = filho(importar_e_esperar(pasta), neutra)
novo = os.path.join(raiz, "rotas-novo.py")
with open(novo, "w") as f:
    f.write("VERSAO = 'nova'\n")
resultado["W1d sobrescrever um .py já importado"] = tentar(lambda: os.replace(novo, os.path.join(pasta, "ponte", "rotas.py")))
p.kill(); p.wait()

s = socket.socket(); s.bind(("127.0.0.1", 0)); porta = s.getsockname()[1]; s.close()
ouvir = ("import os, socket\ns = socket.socket()\nif os.name != 'nt': s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)\ns.bind(('127.0.0.1', %d))\ns.listen()\nprint('pronta', flush=True)\n"
         "c, _ = s.accept()\nc.sendall(b'velha')\nc.close()\n" % porta)
p = filho(ouvir, neutra)
c = socket.create_connection(("127.0.0.1", porta)); c.recv(10); c.close()
p.wait()
# como o servidor da Conexão: SO_REUSEADDR só fora do Windows (complemento/servidor.py)
t = time.monotonic()
primeira = None
while True:
    s = socket.socket()
    if os.name != "nt":
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    r = tentar(lambda: s.bind(("127.0.0.1", porta)))
    s.close()
    primeira = primeira or r
    if r == "ok" or time.monotonic() - t > 300:
        break
    time.sleep(1)
resultado["W2 a nova ouve na porta logo depois que a velha sai"] = primeira
resultado["W2 segundos até ouvir"] = round(time.monotonic() - t, 1) if r == "ok" else "não ouviu em 300 s"

pidfile = os.path.join(raiz, "neta.pid")
neta = "import os, time\nopen(%r, 'w').write(str(os.getpid()))\ntime.sleep(30)\n" % pidfile
flags = "creationflags=0x00000008 | 0x00000200" if os.name == "nt" else "start_new_session=True"
mae = ("import subprocess, sys\nsubprocess.Popen([sys.executable, '-I', '-c', %r], %s, close_fds=True)\n"
       "print('pronta', flush=True)\n" % (neta, flags))
p = filho(mae, neutra)
p.wait()
for _ in range(50):
    if os.path.exists(pidfile) and open(pidfile).read():
        break
    time.sleep(0.1)
pid = int(open(pidfile).read())
if os.name == "nt":
    viva = str(pid) in subprocess.run(["tasklist", "/FI", "PID eq %d" % pid], capture_output=True, text=True).stdout
else:
    viva = tentar(lambda: os.kill(pid, 0)) == "ok"
resultado["W3 a nova, lançada pela velha, segue viva depois que a velha sai"] = viva
if os.name == "nt":
    subprocess.run(["taskkill", "/F", "/PID", str(pid)], capture_output=True)
else:
    os.kill(pid, 9)
time.sleep(0.5)
shutil.rmtree(raiz, ignore_errors=True)
resultado["pasta temporária removida"] = not os.path.exists(raiz)
print(json.dumps(resultado, ensure_ascii=False, indent=1))
```

## O que se espera no Windows, e o que cada resultado muda

- **W1a** (pasta de trabalho fora, nada aberto): `renomear` e `apagar` dão `ok`.
  - Se falharem, algo além da pasta de trabalho e dos arquivos abertos prende a pasta, e a [parte 6](6-trocar-os-arquivos-e-voltar.md) cai.
  - Nesse caso, a pasta velha fica para a subida seguinte, ou para depois do próximo reinício do computador.
- **W1b** (pasta de trabalho dentro da versão): `renomear` e `apagar` falham com `WinError 5` ou `WinError 32`, como no #539. Isso confirma a regra "a pasta de trabalho fora de `versoes/`".
- **W1c** (um log aberto dentro da versão): `apagar` falha com `WinError 32`, como no #502, e `renomear` provavelmente também falha. Isso confirma a regra "o log fora de `versoes/`".
- **W1d** (sobrescrever um `.py` já importado): `ok`. Isso confirma que o Python não prende o código importado, e que sobrescrever a pasta viva misturaria versões sem aviso.
- **W2** (a porta passa da velha para a nova):
  - Se `W2 segundos até ouvir` der poucos segundos, o prazo de 5 s do `/health` basta.
  - Se der perto de um minuto, como deu no Linux sem `SO_REUSEADDR`, o prazo de 5 s é curto. A Ponte nova tem de tentar a porta por esse tempo antes de desistir, ou o desenho da passagem da porta muda. Isso cruza com [#1125 (o dono da porta e dos dados)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1125).
- **W3** (a nova, lançada pela velha, segue viva): `true`.
  - Se der `false`, a nova morre junto com a velha.
  - Então a troca precisa de outro jeito de lançar a nova: o item de login, ou o `pythonw.exe` por um atalho.
