import hashlib
import http.client
import json
import os
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

ARQUIVO_DAS_CHAVES = Path.home() / ".config" / "benchmarks-pm.env"
PASTA_DAS_CHAMADAS = Path(__file__).resolve().parent / "cache"
TEMPERATURE_DO_MOTOR = 0.2
MAXIMO_DE_SAIDA = 1500
MAXIMO_DE_SAIDA_COM_RACIOCINIO = 4000
ESPERA_SEGUNDOS = 120
TENTATIVAS = 4
ESPERA_DO_LIMITE_SEGUNDOS = 30
VOLTA_A_TENTAR = (408, 429, 500, 502, 503, 504)
SEM_CHAVE = "Falta {variavel} em {arquivo} (ou no ambiente). Quem põe a chave é o dono, direto no arquivo (#1042)."
SEM_TETO = "Falta TETO_USD em {arquivo} (ou no ambiente): sem teto aprovado, nada é chamado (#1042)."
TETO_GASTO = "O teto aprovado (TETO_USD = {teto}) já foi gasto nesta chave do OpenRouter (uso até agora: US$ {gasto}): nada foi chamado."


FORA_DA_GUARDA = "fora_da_guarda"


class ErroDaRede(Exception):
    def __init__(self, recado, codigo=None):
        super().__init__(recado)
        self.codigo = codigo


def linhas_do_arquivo():
    if not ARQUIVO_DAS_CHAVES.exists():
        return []
    return [linha.strip() for linha in ARQUIVO_DAS_CHAVES.read_text(encoding="utf-8").splitlines() if "=" in linha]


def ambiente():
    do_arquivo = dict(linha.split("=", 1) for linha in linhas_do_arquivo() if not linha.startswith("#"))
    limpo = {nome.replace("export ", "").strip(): valor.strip().strip("'\"") for nome, valor in do_arquivo.items()}
    return {**limpo, **os.environ}


def credenciais(tabela):
    valores = ambiente()
    return {"chave": valores.get(tabela["variavel_da_chave"]) or None, "teto": float(valores.get("TETO_USD") or 0) or None}


def motivo_para_nao_ligar(tabela, quem):
    if not quem["chave"]:
        return SEM_CHAVE.format(variavel=tabela["variavel_da_chave"], arquivo=ARQUIVO_DAS_CHAVES)
    if not quem["teto"]:
        return SEM_TETO.format(arquivo=ARQUIVO_DAS_CHAVES)
    return None


def instrucao_do_pedido(modelo, instrucao):
    if not modelo["cache_explicito"]:
        return instrucao
    return [{"type": "text", "text": instrucao, "cache_control": {"type": "ephemeral"}}]


def corpo_do_pedido(modelo, pedido):
    raciocina = modelo["raciocinio"] not in (None, {"enabled": False}, {"effort": "none"})
    corpo = {
        "model": modelo["modelo_na_api"],
        "messages": [{"role": "system", "content": instrucao_do_pedido(modelo, pedido["instrucao"])}, {"role": "user", "content": pedido["mensagem"]}],
        "max_tokens": MAXIMO_DE_SAIDA_COM_RACIOCINIO if raciocina else MAXIMO_DE_SAIDA,
        "provider": {"data_collection": "deny"},
    }
    if modelo["temperature"]:
        corpo["temperature"] = pedido.get("temperature", TEMPERATURE_DO_MOTOR)
    if modelo["raciocinio"] is not None:
        corpo["reasoning"] = modelo["raciocinio"]
    if pedido.get("json"):
        corpo["response_format"] = {"type": "json_object"}
    return corpo


def marca_do_pedido(corpo, pedido):
    return hashlib.sha256(json.dumps([corpo, pedido.get("tirada", 1), pedido.get("de_novo", 0)], sort_keys=True).encode("utf-8")).hexdigest()


def erro_legivel(erro):
    if isinstance(erro, urllib.error.HTTPError):
        return f"HTTP {erro.code}: {erro.read().decode('utf-8', 'replace')[:300]}"
    return type(erro).__name__


def vale_tentar_de_novo(erro):
    if isinstance(erro, urllib.error.HTTPError):
        return erro.code in VOLTA_A_TENTAR
    return True


def espera_antes_de_tentar(erro, tentativa):
    limite = isinstance(erro, urllib.error.HTTPError) and erro.code == 429
    return ESPERA_DO_LIMITE_SEGUNDOS * tentativa if limite else 5 * tentativa


def numero(caixa, campo):
    return (caixa or {}).get(campo) or 0


def texto_da_escolha(escolha):
    return (escolha.get("message") or {}).get("content") or ""


def uso_da_resposta(resposta):
    uso = resposta.get("usage") or {}
    da_entrada = uso.get("prompt_tokens_details")
    escolha = next(iter(resposta.get("choices") or []), {})
    return {
        "texto": texto_da_escolha(escolha),
        "entrada": numero(uso, "prompt_tokens"),
        "do_cache": numero(da_entrada, "cached_tokens"),
        "escrita": numero(da_entrada, "cache_write_tokens"),
        "saida": numero(uso, "completion_tokens"),
        "raciocinio": numero(uso.get("completion_tokens_details"), "reasoning_tokens"),
        "cobrado_usd": uso.get("cost"),
        "fim": escolha.get("finish_reason"),
        "provedor": resposta.get("provider"),
    }


class OpenRouter:
    def __init__(self, tabela, chave):
        self.endereco = tabela["endereco"]
        self.chave = chave
        self.so_da_guarda = False
        self.trava = threading.Lock()
        self.guardadas = self.ler_as_guardadas()

    def arquivo(self):
        return PASTA_DAS_CHAMADAS / "chamadas.jsonl"

    def ler_as_guardadas(self):
        if not self.arquivo().exists():
            return {}
        linhas = [json.loads(linha) for linha in self.arquivo().read_text(encoding="utf-8").splitlines() if linha.strip()]
        return {linha["marca"]: linha["uso"] for linha in linhas}

    def guardar(self, marca, uso):
        with self.trava:
            PASTA_DAS_CHAMADAS.mkdir(exist_ok=True)
            with self.arquivo().open("a", encoding="utf-8") as saida:
                saida.write(json.dumps({"marca": marca, "uso": uso}, ensure_ascii=False) + "\n")
            self.guardadas[marca] = uso

    def abrir(self, caminho, corpo):
        dados = None if corpo is None else json.dumps(corpo).encode("utf-8")
        cabecalhos = {"Authorization": "Bearer " + self.chave, "Content-Type": "application/json", "X-Title": "PerpetualMiner benchmark do texto"}
        pedido = urllib.request.Request(self.endereco + caminho, data=dados, headers=cabecalhos)
        with urllib.request.urlopen(pedido, timeout=ESPERA_SEGUNDOS) as resposta:
            return json.loads(resposta.read())

    def enviar(self, caminho, corpo):
        for tentativa in range(1, TENTATIVAS + 1):
            try:
                return self.abrir(caminho, corpo)
            except (OSError, http.client.HTTPException, json.JSONDecodeError) as erro:
                ultima = tentativa == TENTATIVAS
                if ultima or not vale_tentar_de_novo(erro):
                    raise ErroDaRede(erro_legivel(erro), getattr(erro, "code", None)) from None
                time.sleep(espera_antes_de_tentar(erro, tentativa))
        raise ErroDaRede("sem resposta")

    def pedir(self, modelo, pedido):
        corpo = corpo_do_pedido(modelo, pedido)
        marca = marca_do_pedido(corpo, pedido)
        if marca in self.guardadas:
            return {**self.guardadas[marca], "da_guarda": True}
        if self.so_da_guarda:
            raise ErroDaRede("não está na guarda e --so-da-guarda não chama a rede", FORA_DA_GUARDA)
        inicio = time.time()
        uso = {**uso_da_resposta(self.enviar("/chat/completions", corpo)), "segundos": round(time.time() - inicio, 2)}
        self.guardar(marca, uso)
        return uso

    def gasto_da_chave(self):
        try:
            dados = self.enviar("/key", None).get("data") or {}
        except ErroDaRede as erro:
            return {"erro": str(erro)}
        return {campo: dados.get(campo) for campo in ("usage", "limit", "limit_remaining")}
