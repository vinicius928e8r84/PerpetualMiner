import datetime
import json
import os


def ler_json(caminho):
    with open(caminho, encoding="utf-8") as arquivo:
        return json.load(arquivo)


def ler_json_se_houver(caminho):
    return ler_json(caminho) if os.path.exists(caminho) else None


def ler_jsonl(caminho):
    if not os.path.exists(caminho):
        return []
    with open(caminho, encoding="utf-8") as arquivo:
        return [json.loads(linha) for linha in arquivo if linha.strip()]


def gravar_json(caminho, dados):
    provisorio = caminho + ".novo"
    with open(provisorio, "w", encoding="utf-8") as arquivo:
        json.dump(dados, arquivo, ensure_ascii=False, indent=2)
    os.replace(provisorio, caminho)


def acrescentar_linha(caminho, registro):
    with open(caminho, "a", encoding="utf-8") as arquivo:
        arquivo.write(json.dumps(registro, ensure_ascii=False) + "\n")


def agora_utc():
    return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()
