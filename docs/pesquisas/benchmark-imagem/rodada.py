"""O estado de uma rodada do benchmark (#1044): o plano, as imagens e vereditos guardados e o livro de chamadas."""
import json
import threading
from dataclasses import dataclass, field
from pathlib import Path

import regua
from contas import Caixa

AQUI = Path(__file__).resolve().parent
PRONTAS = regua.PRONTOS


@dataclass
class Mundo:
    """Onde uma rodada grava: a de verdade em saida/, a simulada em simulado/. Uma nunca toca a outra."""
    pasta: Path
    status: str

    @property
    def resultados(self):
        return self.pasta / "resultados.json"

    @property
    def vereditos(self):
        return self.pasta / "vereditos.json"

    @property
    def livro(self):
        """Toda chamada paga, uma por linha, nunca reescrito: a fonte do gasto e dos tetos."""
        return self.pasta / "chamadas.jsonl"

REAL = Mundo(AQUI / "saida", "ok")

SIMULADO = Mundo(AQUI / "simulado", "simulado")

def ler(caminho, padrao=None):
    if not caminho.exists():
        return padrao
    return json.loads(caminho.read_text(encoding="utf-8"))

@dataclass
class Plano:
    """O que entra na rodada: os modelos, a régua, os Cartões e quais deles são de controle."""
    tabela: dict
    cartoes: list
    gravados: dict
    controle: list
    so_os_modelos: tuple = ()

    @property
    def todos_os_modelos(self):
        return self.tabela["modelos"]

    @property
    def modelos(self):
        """Os desta rodada: a base e o controle sempre; os candidatos de --modelos, se vierem."""
        fixos = lambda m: m.get("linha_de_base") or m.get("controle")  # noqa: E731
        return [m for m in self.todos_os_modelos if fixos(m) or not self.so_os_modelos or m["id"] in self.so_os_modelos]

    @property
    def base(self):
        return next(m for m in self.todos_os_modelos if m.get("linha_de_base"))

    @property
    def de_controle(self):
        return next((m for m in self.todos_os_modelos if m.get("controle")), None)

    @property
    def idiomas(self):
        return regua.idiomas_de(self.cartoes)

    @property
    def candidatos(self):
        return [m for m in self.modelos if not m.get("linha_de_base") and not m.get("controle")]

    @property
    def calibracao(self):
        """Cartões em que a imagem de hoje sai duas vezes e o juiz compara as duas: o teto do que o juiz dá a qualquer um."""
        return self.tabela["cartoes"].get("calibracao", [])

    @property
    def julgados(self):
        """Quem o juiz forte compara com a imagem de hoje: os candidatos e, se houver calibração, o controle."""
        controle = self.de_controle
        extra = [controle] if controle and self.calibracao and controle in self.modelos else []
        return self.candidatos + extra

    def entra(self, cartao, modelo):
        return not modelo.get("controle") or cartao["id"] in self.controle or cartao["id"] in self.calibracao

    def pares(self):
        return [(c, m) for c in self.cartoes for m in self.modelos if self.entra(c, m)]

@dataclass
class Rodada:
    plano: Plano
    mundo: Mundo
    contas: dict
    caixas: dict = None
    caixa_do_juiz: Caixa = None
    com_juiz: bool = True
    imagens: dict = field(default_factory=dict)
    vereditos: dict = field(default_factory=dict)
    livro: list = field(default_factory=list)
    avisos: list = field(default_factory=list)
    trava: threading.Lock = field(default_factory=threading.Lock)

    def avisar(self, texto):
        if texto not in self.avisos:
            self.avisos.append(texto)

    def pronta(self, cartao_id, modelo_id):
        return self.imagens.get((cartao_id, modelo_id), {}).get("status") in PRONTAS

    def gasto(self, conta=None, tipo=None):
        return sum(l["usd"] for l in self.livro if (conta is None or l["conta"] == conta) and (tipo is None or l["tipo"] == tipo))

def guardadas(caminho, vale):
    return {(linha["cartao"], linha["modelo"]): linha for linha in ler(caminho, []) if vale(linha)}

def imagem_no_disco(linha):
    """Fica a falha (para o relato) e a imagem que ainda está no disco; a falha é tentada de novo."""
    return linha["status"] not in PRONTAS or (AQUI / linha["arquivo"]).exists()

def retomar(rodada):
    """O que já foi pago não é pago de novo: a rodada continua de onde a anterior parou."""
    rodada.imagens = guardadas(rodada.mundo.resultados, imagem_no_disco)
    rodada.vereditos = guardadas(rodada.mundo.vereditos, lambda linha: linha["status"] in PRONTAS)
    rodada.livro = ler_o_livro(rodada)
    for nome, caixa in (rodada.caixas or {}).items():
        caixa.gasto = rodada.gasto(nome)
    if rodada.caixa_do_juiz:
        rodada.caixa_do_juiz.gasto = rodada.gasto(tipo="juiz")

def para_o_livro(linha, tipo, conta):
    return {"tipo": tipo, "conta": conta, "cartao": linha["cartao"], "modelo": linha["modelo"],
            "status": linha["status"], "usd": linha.get("usd") or 0.0, "medido": bool(linha.get("usd_medido"))}

def ler_o_livro(rodada):
    """O livro de chamadas; na primeira vez, nasce das linhas que já existiam (o ensaio de centavos)."""
    caminho = rodada.mundo.livro
    if caminho.exists():
        return [json.loads(l) for l in caminho.read_text(encoding="utf-8").splitlines() if l.strip()]
    linhas = [para_o_livro(l, "imagem", l["conta"]) for l in ler(rodada.mundo.resultados, [])]
    linhas += [para_o_livro(l, "juiz", l["conta"]) for l in ler(rodada.mundo.vereditos, [])]
    if linhas:
        caminho.parent.mkdir(parents=True, exist_ok=True)
        caminho.write_text("".join(json.dumps(l, ensure_ascii=False) + "\n" for l in linhas), encoding="utf-8")
    return linhas

def salvar(rodada):
    rodada.mundo.pasta.mkdir(parents=True, exist_ok=True)
    for caminho, linhas in ((rodada.mundo.resultados, rodada.imagens), (rodada.mundo.vereditos, rodada.vereditos)):
        em_linhas = ",\n".join(json.dumps(linha, ensure_ascii=False) for linha in linhas.values())
        temporario = caminho.with_suffix(".tmp")
        temporario.write_text("[\n%s\n]\n" % em_linhas, encoding="utf-8")
        temporario.replace(caminho)
