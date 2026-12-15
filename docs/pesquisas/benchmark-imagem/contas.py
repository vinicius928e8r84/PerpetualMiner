"""As contas do benchmark (#1042): onde ficam as chaves, como sai um pedido e o caixa do teto.

As chaves ficam fora do repo, em ~/.config/benchmarks-pm.env (OPENROUTER_API_KEY,
FAL_KEY, TETO_USD), postas pelo dono. A variável de ambiente passa na frente do
arquivo. Nenhuma função daqui imprime ou grava o valor de uma chave.
"""
import json
import os
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path

ARQUIVO_DAS_CHAVES = Path.home() / ".config" / "benchmarks-pm.env"
NOMES = ("OPENROUTER_API_KEY", "FAL_KEY", "TETO_USD")
AGENTE = "benchmark-imagem-pm/1 (prototipo #1044)"
TENTATIVAS = 3
PAUSA_MAXIMA = 30
VOLTA_SOZINHO = (429, 502, 503, 504)
CONTA_SEM_ACESSO = (401, 402, 403)


class Falhou(Exception):
    """Este pedido não deu certo; o benchmark anota e segue para o próximo."""


class ContaParada(Falhou):
    """Chave recusada ou crédito no fim: não adianta mandar outro pedido a esta conta."""


def linhas_do_arquivo(caminho):
    if not caminho.exists():
        return {}
    linhas = [linha for linha in caminho.read_text(encoding="utf-8").splitlines() if "=" in linha]
    pares = [linha.split("=", 1) for linha in linhas if not linha.lstrip().startswith("#")]
    return {nome.strip(): valor.strip().strip("\"'") for nome, valor in pares}


def segredos(caminho=ARQUIVO_DAS_CHAVES):
    guardados = {nome: valor for nome, valor in linhas_do_arquivo(caminho).items() if nome in NOMES}
    guardados.update({nome: os.environ[nome] for nome in NOMES if os.environ.get(nome)})
    return guardados


@dataclass
class Conta:
    """Uma conta de API: o endereço e a chave. 'parada' vira o motivo quando ela recusa."""
    nome: str
    base: str
    chave: str
    parada: str = ""

    @property
    def tem_chave(self):
        return bool(self.chave)


def contas_de(tabela, guardados):
    return {nome: Conta(nome, c["base"], guardados.get(c["chave_env"], "")) for nome, c in tabela.items()}


@dataclass
class Resposta:
    corpo: dict
    cabecalhos: dict
    segundos: float


def mensagem_do_erro(erro):
    """O que a API disse, sem o pedido (que leva a chave no cabeçalho)."""
    try:
        corpo = json.loads(erro.read() or b"{}")
    except ValueError:
        return "HTTP %d" % erro.code
    detalhe = corpo.get("error") or corpo.get("detail") or ""
    if isinstance(detalhe, dict):
        detalhe = detalhe.get("message") or ""
    return ("HTTP %d: %s" % (erro.code, detalhe))[:300]


def pausa_pedida(erro, tentativa):
    pedida = erro.headers.get("Retry-After", "")
    segundos = float(pedida) if pedida.replace(".", "", 1).isdigit() else 2.0 * tentativa
    return min(segundos, PAUSA_MAXIMA)


def vale_repetir(erro, tentativa):
    if tentativa >= TENTATIVAS:
        return False
    return erro.code in VOLTA_SOZINHO or erro.headers.get("X-Fal-Needs-Retry") == "1"


def uma_vez(pedido, espera):
    inicio = time.monotonic()
    with urllib.request.urlopen(pedido, timeout=espera) as resposta:
        corpo = json.loads(resposta.read())
        cabecalhos = {nome.lower(): valor for nome, valor in resposta.headers.items()}
        return Resposta(corpo, cabecalhos, round(time.monotonic() - inicio, 2))


def recusa(erro):
    if erro.code in CONTA_SEM_ACESSO:
        return ContaParada(mensagem_do_erro(erro))
    return Falhou(mensagem_do_erro(erro))


def pedir(url, corpo, cabecalhos, espera=180):
    """POST de JSON. Repete sozinho só o que a API diz que é passageiro; o tempo é o da tentativa que deu certo."""
    pedido = urllib.request.Request(
        url, data=json.dumps(corpo).encode("utf-8"),
        headers={"Content-Type": "application/json", "User-Agent": AGENTE, **cabecalhos},
    )
    for tentativa in range(1, TENTATIVAS + 1):
        try:
            return uma_vez(pedido, espera)
        except urllib.error.HTTPError as erro:
            if not vale_repetir(erro, tentativa):
                raise recusa(erro) from None
            time.sleep(pausa_pedida(erro, tentativa))
        except (urllib.error.URLError, TimeoutError, ValueError) as erro:
            raise Falhou("sem resposta: %s" % type(erro).__name__) from None
    raise Falhou("sem resposta depois de %d tentativas" % TENTATIVAS)


def baixar(url, espera=180):
    pedido = urllib.request.Request(url, headers={"User-Agent": AGENTE})
    try:
        with urllib.request.urlopen(pedido, timeout=espera) as resposta:
            return resposta.read(), resposta.headers.get_content_type()
    except (urllib.error.URLError, TimeoutError) as erro:
        raise Falhou("a imagem não baixou: %s" % type(erro).__name__) from None


@dataclass
class Caixa:
    """O teto de uma conta em dólar. Antes de cada pedido pago: reserva o pior caso (há pedidos em
    paralelo). Depois: solta a reserva e soma o que saiu de verdade. Quem chama segura a trava."""
    teto: float
    gasto: float = 0.0
    reservado: float = 0.0

    def cabe(self, previsto):
        return self.gasto + self.reservado + previsto <= self.teto + 1e-9

    def reservar(self, previsto):
        if not self.cabe(previsto):
            return False
        self.reservado += previsto
        return True

    def pagar(self, usd, reservado=0.0):
        self.reservado = max(0.0, self.reservado - reservado)
        self.gasto += usd or 0.0

    @property
    def sobra(self):
        return max(0.0, self.teto - self.gasto - self.reservado)
