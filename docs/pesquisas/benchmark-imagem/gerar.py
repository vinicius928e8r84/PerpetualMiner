#!/usr/bin/env python3
"""Benchmark da imagem gerada (#1044): o mesmo Cartão em cada modelo, pela régua de #1041.

PROTÓTIPO DESCARTÁVEL, só biblioteca padrão. Três jeitos de rodar:

  python3 gerar.py                   # monta a página com o que já foi gerado de verdade; não toca a rede
  python3 gerar.py --simular         # roda tudo contra o simulador local: página cheia, dados SIMULADOS
  python3 gerar.py --gastar --teto 12   # chama as APIs de verdade, com as chaves de #1042

Uma chamada paga só sai se tudo isto valer ao mesmo tempo: veio --gastar e --teto,
o modelo está 'ligado: true' em modelos.json, a chave da conta dele existe
(~/.config/benchmarks-pm.env ou variável de ambiente) e o preço de tabela da
chamada ainda cabe no teto, já descontado o que as rodadas anteriores gastaram.

A rodada: gera a imagem de cada Cartão em cada modelo, o juiz forte compara cada
candidato com a de hoje, e a régua escolhe os finalistas e os pares cegos do dono.
"""
import argparse
import json
import shutil
import sys
from dataclasses import dataclass, field
from pathlib import Path

import regua
import simulador
from adaptadores import ADAPTADORES
from contas import Caixa, Conta, ContaParada, contas_de, segredos
from juiz import julgar
from relato import escrever_dados, preco_de, prontas_de, resumo

AQUI = Path(__file__).resolve().parent
FRASES = AQUI.parent / "conjunto-de-teste" / "frases.json"
MODELOS = AQUI / "modelos.json"
PROMPTS = AQUI / "prompts.json"
PRONTAS = regua.PRONTOS
MOLDE = (
    'A simple, clear picture that shows the meaning of "{termo}" as used in the sentence: '
    '"{frase}" One everyday scene, one main subject, no text, no letters, no captions.'
)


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

    @property
    def modelos(self):
        return self.tabela["modelos"]

    @property
    def base(self):
        return next(m for m in self.modelos if m.get("linha_de_base"))

    @property
    def de_controle(self):
        return next((m for m in self.modelos if m.get("controle")), None)

    @property
    def idiomas(self):
        return regua.idiomas_de(self.cartoes)

    @property
    def candidatos(self):
        return [m for m in self.modelos if not m.get("linha_de_base") and not m.get("controle")]

    def entra(self, cartao, modelo):
        return not modelo.get("controle") or cartao["id"] in self.controle

    def pares(self):
        """Cartão a Cartão: uma rodada que para no meio deixa Cartões inteiros, não modelos inteiros."""
        return [(c, m) for c in self.cartoes for m in self.modelos if self.entra(c, m)]


@dataclass
class Rodada:
    plano: Plano
    mundo: Mundo
    contas: dict
    caixa: Caixa = None
    com_juiz: bool = True
    imagens: dict = field(default_factory=dict)
    vereditos: dict = field(default_factory=dict)
    avisos: list = field(default_factory=list)

    def avisar(self, texto):
        if texto not in self.avisos:
            self.avisos.append(texto)

    def pronta(self, cartao_id, modelo_id):
        return self.imagens.get((cartao_id, modelo_id), {}).get("status") in PRONTAS

    def gasto(self):
        return sum(linha.get("usd") or 0.0 for linha in [*self.imagens.values(), *self.vereditos.values()])


def cartoes_escolhidos(classes, limite):
    vivas = [f for f in ler(FRASES)["frases"] if not f.get("retirada")]
    return [f for f in vivas if f["classe"] in classes][: limite or None]


def montar_plano(args):
    tabela = ler(MODELOS)
    cartoes = cartoes_escolhidos(args.classes, args.limite)
    return Plano(tabela, cartoes, ler(PROMPTS, {}), regua.cartoes_de_controle(cartoes, tabela["regua"]))


def prompt_de(cartao, gravados):
    return gravados.get(cartao["id"]) or MOLDE.format(termo=cartao["termo"], frase=cartao["frase"])


# ------------------------------------------------------------ o que já existe
def guardadas(caminho, vale):
    return {(linha["cartao"], linha["modelo"]): linha for linha in ler(caminho, []) if vale(linha)}


def imagem_no_disco(linha):
    return linha["status"] in PRONTAS and (AQUI / linha["arquivo"]).exists()


def retomar(rodada):
    """O que já foi pago não é pago de novo: a rodada continua de onde a anterior parou."""
    rodada.imagens = guardadas(rodada.mundo.resultados, imagem_no_disco)
    rodada.vereditos = guardadas(rodada.mundo.vereditos, lambda linha: linha["status"] in PRONTAS)
    if rodada.caixa:
        rodada.caixa.gasto = rodada.gasto()


def salvar(rodada):
    rodada.mundo.pasta.mkdir(parents=True, exist_ok=True)
    for caminho, linhas in ((rodada.mundo.resultados, rodada.imagens), (rodada.mundo.vereditos, rodada.vereditos)):
        em_linhas = ",\n".join(json.dumps(linha, ensure_ascii=False) for linha in linhas.values())
        caminho.write_text("[\n%s\n]\n" % em_linhas, encoding="utf-8")


# ------------------------------------------------------------- quem pode gastar
def tem_como_chamar(rodada, item):
    conta = rodada.contas[item["conta"]]
    return bool(rodada.caixa) and item["ligado"] and conta.tem_chave and not conta.parada


def pode_chamar(rodada, item, previsto):
    if not tem_como_chamar(rodada, item):
        return False
    if rodada.caixa.cabe(previsto):
        return True
    rodada.avisar("O teto de US$ %.2f não cobre tudo: parte das chamadas não saiu. Rode de novo com um teto maior para continuar de onde parou." % rodada.caixa.teto)
    return False


def reserva(modelo):
    """Quanto o teto separa para uma imagem: o pior caso conhecido, se o modelo tiver um."""
    return modelo.get("usd_no_pior_caso", modelo["usd_por_imagem"])


def anotar_a_falha(rodada, item, erro):
    if isinstance(erro, ContaParada):
        rodada.contas[item["conta"]].parada = str(erro)
        rodada.avisar("A conta %s recusou e não foi mais chamada: %s" % (item["conta"], erro))
    return str(erro)[:300] or type(erro).__name__


def depois_de_pagar(rodada, linha):
    rodada.caixa.pagar(linha.get("usd"))
    salvar(rodada)


# -------------------------------------------------------------------- imagens
def gravar(rodada, linha, imagem):
    pasta = rodada.mundo.pasta / linha["modelo"]
    pasta.mkdir(parents=True, exist_ok=True)
    destino = pasta / ("%s.%s" % (linha["cartao"], imagem.extensao))
    destino.write_bytes(imagem.dados)
    return destino.relative_to(AQUI).as_posix()


def chamar_o_modelo(rodada, cartao, modelo):
    """A única função que paga por imagem. A falha fica escrita na linha e o benchmark segue."""
    linha = {"cartao": cartao["id"], "modelo": modelo["id"], "status": "falhou", "arquivo": None, "usd": 0.0}
    try:
        imagem = ADAPTADORES[modelo["adaptador"]](modelo, prompt_de(cartao, rodada.plano.gravados), rodada.contas[modelo["conta"]])
    except Exception as erro:
        linha["erro"] = anotar_a_falha(rodada, modelo, erro)
        return linha
    usd = imagem.usd if imagem.usd_medido else modelo["usd_por_imagem"]
    linha.update(status=rodada.mundo.status, arquivo=gravar(rodada, linha, imagem), segundos=imagem.segundos,
                 usd=usd, usd_medido=imagem.usd_medido, usage=imagem.usage)
    return linha


def gerar_imagens(rodada):
    for cartao, modelo in rodada.plano.pares():
        chave = (cartao["id"], modelo["id"])
        if chave in rodada.imagens or not pode_chamar(rodada, modelo, reserva(modelo)):
            continue
        rodada.imagens[chave] = chamar_o_modelo(rodada, cartao, modelo)
        depois_de_pagar(rodada, rodada.imagens[chave])


# ----------------------------------------------------------------------- juiz
def comparacoes(rodada):
    base = rodada.plano.base["id"]
    todas = [(c, m["id"]) for c in rodada.plano.cartoes for m in rodada.plano.candidatos]
    return [(c, m) for c, m in todas if rodada.pronta(c["id"], m) and rodada.pronta(c["id"], base)]


def chamar_o_juiz(rodada, cartao, modelo_id):
    """A única função que paga pelo juiz forte."""
    juiz = rodada.plano.tabela["juiz"]
    linha = {"cartao": cartao["id"], "modelo": modelo_id, "idioma": cartao["idioma"], "status": "falhou", "usd": 0.0}
    caminhos = {quem: AQUI / rodada.imagens[(cartao["id"], dono)]["arquivo"] for quem, dono in (("hoje", rodada.plano.base["id"]), ("candidato", modelo_id))}
    try:
        veredito = julgar(juiz, rodada.contas[juiz["conta"]], {"cartao": cartao, "modelo": modelo_id, **caminhos})
    except Exception as erro:
        linha["erro"] = anotar_a_falha(rodada, juiz, erro)
        return linha
    medido = veredito["usd"] is not None
    linha.update(veredito, status=rodada.mundo.status, usd=veredito["usd"] if medido else juiz["usd_por_par"], usd_medido=medido)
    return linha


def julgar_tudo(rodada):
    juiz = rodada.plano.tabela["juiz"]
    for cartao, modelo_id in comparacoes(rodada) if rodada.com_juiz else []:
        chave = (cartao["id"], modelo_id)
        if chave in rodada.vereditos or not pode_chamar(rodada, juiz, juiz["usd_por_par"]):
            continue
        rodada.vereditos[chave] = chamar_o_juiz(rodada, cartao, modelo_id)
        depois_de_pagar(rodada, rodada.vereditos[chave])


# ---------------------------------------------------------------------- régua
def com_as_duas(rodada, modelo_id, idioma):
    """Os Cartões do Idioma que têm a imagem de hoje e a deste modelo, fora os de controle."""
    plano, base = rodada.plano, rodada.plano.base["id"]
    livres = [c for c in regua.embaralhados(plano.cartoes, "pares do dono") if c["idioma"] == idioma and c["id"] not in plano.controle]
    return [c for c in livres if rodada.pronta(c["id"], modelo_id) and rodada.pronta(c["id"], base)]


def julgamento_do_idioma(rodada, idioma, placares):
    plano, tabela = rodada.plano, rodada.plano.tabela["regua"]
    livres = {m["id"]: com_as_duas(rodada, m["id"], idioma) for m in plano.candidatos}
    fila = [m["id"] for m in sorted(plano.candidatos, key=lambda m: preco_de(rodada, m)) if livres[m["id"]]]
    do_idioma = regua.finalistas_do_idioma(idioma, fila, placares, tabela)
    quantos = tabela["pares_do_dono"] // len(plano.idiomas)
    return {**do_idioma, "pares": regua.pares_do_idioma(do_idioma["finalistas"], livres, quantos)}


def pares_de_controle(rodada):
    plano, modelo = rodada.plano, rodada.plano.de_controle
    if modelo is None:
        return []
    prontos = [c for c in plano.cartoes if c["id"] in plano.controle and rodada.pronta(c["id"], modelo["id"]) and rodada.pronta(c["id"], plano.base["id"])]
    return [regua.par(cartao, modelo["id"], "controle") for cartao in prontos]


def aplicar_a_regua(rodada):
    plano = rodada.plano
    do_modelo = {m["id"]: [v for v in rodada.vereditos.values() if v["modelo"] == m["id"]] for m in plano.candidatos}
    placares = {m: regua.placar_do_juiz(vereditos, plano.idiomas, plano.tabela["regua"]) for m, vereditos in do_modelo.items()}
    por_idioma = {idioma: julgamento_do_idioma(rodada, idioma, placares) for idioma in plano.idiomas}
    pares = [p for julgamento in por_idioma.values() for p in julgamento.pop("pares")] + pares_de_controle(rodada)
    return {"placares": placares, "por_idioma": por_idioma, "pares": regua.em_ordem_cega(pares)}


# ---------------------------------------------------------------- as 3 rodadas
def imagens_que_faltam(rodada):
    """Os modelos, um por imagem que ainda vai ser pedida nesta rodada."""
    feitas = rodada.imagens
    return [m for c, m in rodada.plano.pares() if (c["id"], m["id"]) not in feitas and tem_como_chamar(rodada, m)]


def pares_que_faltam(rodada):
    """Quantos pares o juiz forte ainda vai julgar, contando os candidatos que esta rodada vai gerar."""
    juiz = rodada.plano.tabela["juiz"]
    if not rodada.com_juiz or not tem_como_chamar(rodada, juiz):
        return 0
    julgaveis = [m for m in rodada.plano.candidatos if tem_como_chamar(rodada, m) or prontas_de(rodada, m)]
    return max(0, len(julgaveis) * len(rodada.plano.cartoes) - len(rodada.vereditos))


def previsto(rodada):
    """Pelo preço de tabela, no pior caso conhecido: o que falta gerar e o que falta julgar."""
    faltam, pares = imagens_que_faltam(rodada), pares_que_faltam(rodada)
    return {"imagens": sum(reserva(m) for m in faltam), "chamadas": len(faltam),
            "juiz": pares * rodada.plano.tabela["juiz"]["usd_por_par"], "pares": pares}


def teto_pedido(args, guardados):
    if args.teto is None:
        sys.exit("--gastar pede --teto <US$>: a parte deste benchmark no teto de #1042.")
    teto_do_dono = float(guardados.get("TETO_USD") or "inf")
    if args.teto > teto_do_dono:
        sys.exit("--teto %.2f passa do TETO_USD do arquivo de chaves (%.2f). Nada foi chamado." % (args.teto, teto_do_dono))
    return args.teto


def conferir_antes_de_gastar(rodada):
    """Sai sem chamar nada se não há chave ou se o previsto, somado ao já gasto, passa do teto."""
    if not any(conta.tem_chave for conta in rodada.contas.values()):
        sys.exit("Sem chave: faltam OPENROUTER_API_KEY e FAL_KEY (arquivo de #1042 ou ambiente). Nada foi chamado.")
    conta, caixa = previsto(rodada), rodada.caixa
    total = conta["imagens"] + conta["juiz"]
    texto = "%d imagens (US$ %.2f) + %d pares do juiz (US$ %.2f), já gasto US$ %.2f, teto US$ %.2f" % (
        conta["chamadas"], conta["imagens"], conta["pares"], conta["juiz"], caixa.gasto, caixa.teto)
    if not caixa.cabe(total):
        sys.exit("Previsto pelo preço de tabela (no pior caso conhecido): %s. Passa do teto; nada foi chamado. Use --limite, --sem-juiz ou desligue modelos." % texto)
    print("Vai chamar: %s." % texto)


def rodada_de_verdade(plano, args):
    guardados = segredos()
    caixa = Caixa(teto_pedido(args, guardados)) if args.gastar else None
    rodada = Rodada(plano, REAL, contas_de(plano.tabela["contas"], guardados), caixa, com_juiz=not args.sem_juiz)
    retomar(rodada)
    if args.gastar:
        conferir_antes_de_gastar(rodada)
    return rodada


def rodada_simulada(plano, servidor):
    """Sempre do zero, e só dentro de simulado/."""
    shutil.rmtree(SIMULADO.pasta, ignore_errors=True)
    contas = {nome: Conta(nome, "%s/%s" % (servidor.base, nome), "chave-simulada") for nome in plano.tabela["contas"]}
    return Rodada(plano, SIMULADO, contas, Caixa(float("inf")))


def rodar(rodada):
    gerar_imagens(rodada)
    julgar_tudo(rodada)
    julgamento = aplicar_a_regua(rodada)
    escrever_dados(rodada, julgamento)
    resumo(rodada, julgamento)


def argumentos():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--classes", nargs="+", default=["abstrato", "expressao"],
                   help="classes do conjunto de teste que entram (padrão: abstrato expressao, onde a foto menos serve)")
    p.add_argument("--limite", type=int, default=0, help="só os N primeiros Cartões")
    p.add_argument("--simular", action="store_true", help="roda contra o simulador local; nenhuma rede de fora, nenhum gasto")
    p.add_argument("--gastar", action="store_true", help="chama as APIs pagas dos modelos ligados, com as chaves de #1042")
    p.add_argument("--teto", type=float, default=None, help="quanto este benchmark pode gastar, em US$, somando todas as rodadas")
    p.add_argument("--sem-juiz", action="store_true", help="gera as imagens e não chama o juiz forte")
    args = p.parse_args()
    if args.simular and args.gastar:
        sys.exit("--simular e --gastar não andam juntos.")
    return args


def principal():
    args = argumentos()
    plano = montar_plano(args)
    if not args.simular:
        rodar(rodada_de_verdade(plano, args))
        return
    with simulador.no_ar(plano.tabela) as servidor:
        rodar(rodada_simulada(plano, servidor))


if __name__ == "__main__":
    principal()
