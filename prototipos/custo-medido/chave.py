import json
import os
import urllib.error
import urllib.request

from registros import ler_json

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ARQUIVO_DA_CHAVE = os.environ.get("PM_BENCHMARKS_ENV") or os.path.expanduser("~/.config/benchmarks-pm.env")
NOME_DA_CHAVE = "OPENAI_API_KEY"
MODELO_DA_TRIAGEM = "gpt-4o-mini"


def _chave_da_linha(linha):
    nome, _, valor = linha.strip().removeprefix("export ").partition("=")
    return valor.strip().strip('"').strip("'") if nome.strip() == NOME_DA_CHAVE else ""


def ler_a_chave():
    if not os.path.exists(ARQUIVO_DA_CHAVE):
        raise SystemExit("Falta %s com a linha %s=... (a chave do projeto da OpenAI que o dono escolheu)." % (ARQUIVO_DA_CHAVE, NOME_DA_CHAVE))
    if os.stat(ARQUIVO_DA_CHAVE).st_mode & 0o077:
        print("Aviso: %s pode ser lido por outros usuários; o certo é chmod 600." % ARQUIVO_DA_CHAVE)
    with open(ARQUIVO_DA_CHAVE, encoding="utf-8") as arquivo:
        chaves = [chave for chave in map(_chave_da_linha, arquivo) if chave]
    if not chaves:
        raise SystemExit("%s não tem %s." % (ARQUIVO_DA_CHAVE, NOME_DA_CHAVE))
    return chaves[0]


def _modelos_da_chave(chave):
    pedido = urllib.request.Request("https://api.openai.com/v1/models", headers={"Authorization": "Bearer " + chave})
    try:
        with urllib.request.urlopen(pedido, timeout=30) as resposta:
            return {modelo["id"] for modelo in json.load(resposta).get("data", [])}
    except urllib.error.HTTPError as erro:
        raise SystemExit("A OpenAI recusou a chave (HTTP %s). Nada foi gasto." % erro.code) from None
    except OSError as erro:
        raise SystemExit("Sem acesso à OpenAI (%s). Nada foi gasto." % type(erro).__name__) from None


def _modelos_do_motor():
    config = ler_json(os.path.join(RAIZ, "engine", "config.json"))["openai"]
    return {config["chat_model"], config["image_model"], config["image_judge_model"], MODELO_DA_TRIAGEM}


def conferir_a_chave(chave):
    faltam = sorted(_modelos_do_motor() - _modelos_da_chave(chave))
    if faltam:
        print("Aviso: a chave não lista %s; as etapas desses modelos podem falhar." % ", ".join(faltam))


def _arquivos_da_pasta(pasta):
    return [os.path.join(raiz, nome) for raiz, _, nomes in os.walk(pasta) for nome in nomes]


def _tem_a_chave(caminho, chave):
    with open(caminho, "rb") as arquivo:
        return chave.encode("utf-8") in arquivo.read()


def conferir_que_a_chave_nao_vazou(chave, pasta):
    vazou = [caminho for caminho in _arquivos_da_pasta(pasta) if _tem_a_chave(caminho, chave)]
    if vazou:
        raise SystemExit("A CHAVE APARECE EM %s: apague antes de qualquer commit." % vazou)
