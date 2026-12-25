import hashlib
import json
import os
import subprocess
import sys
import tempfile
import time
import zipfile

from anki_real import RAIZ, diga
from conexao import Conexao
from placar import conferir, falhas, publicar_o_resumo

from complemento.test_pareamento_de_mentira import semear

NOVA = "4a20da1e98052c73574281238a12dbd9c8886cd3f85d132e9b81d4d5a149e8ef"
BAIXAR = "import sys; sys.path.insert(0, 'complemento'); import empacotar; open(sys.argv[1], 'wb').write(empacotar.arquivo_do_ankiweb('1108882947')[1])"


def rodar(*comando, pasta=RAIZ, **ambiente):
    return subprocess.run(comando, cwd=pasta, env={**os.environ, **ambiente}, capture_output=True, check=True).stdout


def gravar(nome, dados):
    caminho = os.path.join(tempfile.mkdtemp(), nome)
    with open(caminho, "wb") as arquivo:
        arquivo.write(dados)
    return caminho


def antes_de_publicar():
    antiga = gravar("0.4.57.ankiaddon", rodar("git", "show", "d9775492:conexao/perpetualminer.ankiaddon"))
    servida = os.path.join(tempfile.mkdtemp(), "servida.ankiaddon")
    rodar(sys.executable, "-c", BAIXAR, servida)
    return antiga, 1790000000, servida


def depois_de_publicar():
    fonte = tempfile.mkdtemp()
    rodar("git", "archive", "-o", os.path.join(fonte, "fonte.tar"), "5e0ea9fc")
    rodar("tar", "-xf", "fonte.tar", pasta=fonte)
    antiga = os.path.join(fonte, "0.4.58.ankiaddon")
    rodar(sys.executable, "complemento/empacotar.py", antiga, pasta=fonte, PM_COMMIT_VERDE="ignorar")
    nova = os.path.join(RAIZ, "conexao", "perpetualminer.ankiaddon")
    with open(nova, "rb") as arquivo:
        assert hashlib.sha256(arquivo.read()).hexdigest() == NOVA, "o pacote do ramo não é o revisado"
    return antiga, 1797194595, nova


def diferentes(mundo, pacote):
    with zipfile.ZipFile(pacote) as z:
        nomes = [n for n in z.namelist() if n != "manifest.json"]
        return [n for n in nomes if instalado(mundo, n) != z.read(n)]


def instalado(mundo, nome):
    caminho = os.path.join(mundo.complemento, *nome.split("/"))
    if not os.path.exists(caminho):
        return None
    with open(caminho, "rb") as arquivo:
        return arquivo.read()


def preparar(pacote, mod):
    mundo = Conexao("depois")
    mundo.instalar(pacote, mod=mod)
    os.makedirs(mundo.dados, exist_ok=True)
    semear(os.path.join(mundo.dados, "pareamento.json"))
    with open(os.path.join(mundo.dados, "meu-arquivo.txt"), "w", encoding="utf-8") as arquivo:
        arquivo.write("arquivo da pessoa\n")
    mundo.abrir()
    mundo.pedir("POST", "/custos/teto/definir", {"limitUsd": 7})
    return mundo


def esperar_a_versao(mundo, versao):
    fim = time.monotonic() + 180
    while time.monotonic() < fim:
        try:
            if mundo.versao_no_disco() == versao:
                return True
        except (OSError, StopIteration):
            pass
        time.sleep(1)
    return False


def atualizar(mundo, versao, esperado):
    teto = mundo.pedir("POST", "/custos/teto", {})[1]
    diga("pedido de atualizar:", mundo.pedir("POST", "/atualizacao/agora", {}))
    conferir("o Anki baixou do AnkiWeb e instalou a %s" % versao, esperar_a_versao(mundo, versao), mundo.fim_do_log())
    time.sleep(5)
    mundo.fechar()
    saude = mundo.abrir()
    conferir("reabre na %s" % versao, mundo.versao_no_disco() == versao, saude)
    ruins = diferentes(mundo, esperado)
    conferir("os arquivos instalados são os do pacote esperado", not ruins, ruins[:8])
    conferir("o arquivo da pessoa continua", instalado(mundo, "user_files/meu-arquivo.txt") is not None, mundo.dados)
    conferir("o teto continua", mundo.pedir("POST", "/custos/teto", {})[1] == teto, teto)


def principal():
    no_ar = json.loads(rodar(sys.executable, "scripts/ci/versao_no_ankiweb.py"))["versao"]
    diga("o AnkiWeb serve", no_ar)
    antiga, mod, esperado = antes_de_publicar() if no_ar == "0.4.58" else depois_de_publicar()
    os.environ["PM_PROVA_ANKIWEB_DE_VERDADE"] = "1"
    atualizar(preparar(antiga, mod), no_ar, esperado)
    publicar_o_resumo()
    sys.exit(1 if falhas() else 0)


if __name__ == "__main__":
    principal()
