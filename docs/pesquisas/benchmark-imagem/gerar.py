#!/usr/bin/env python3
"""Benchmark da imagem gerada (#1044): o mesmo Cartão em cada modelo, pela régua de #1041.

PROTÓTIPO DESCARTÁVEL. Três jeitos de rodar:

  python3 gerar.py                      # monta a página com o que já foi gerado de verdade; não toca a rede
  python3 gerar.py --simular            # roda tudo contra o simulador local: página cheia, dados SIMULADOS
  python3 gerar.py --gastar --fase triagem --teto openrouter=8 --teto fal=8.9
                                        # chama as APIs de verdade, com as chaves de #1042

Uma chamada paga só sai se tudo isto valer ao mesmo tempo: veio --gastar e um --teto para a conta,
o modelo está 'ligado: true' em modelos-<conta>.json, a chave da conta existe (~/.config/benchmarks-pm.env
ou variável de ambiente) e o preço de tabela da chamada (no pior caso conhecido) ainda cabe no teto
daquela conta, já descontado o que as rodadas anteriores gastaram nela.

Duas fases, porque o juiz forte (Opus 5.5) é caro e o chefe pôs o juiz inteiro em até US$ 4:
  triagem     todos os modelos nos 4 Cartões de `cartoes.triagem` (2 por Idioma); o juiz julga todos;
  finalistas  só os modelos de --modelos, em mais 14 Cartões (`cartoes.finalistas`); o juiz julga esses.
A imagem de hoje entra em todo Cartão; a de controle, só nos de `cartoes.controle`.
O prompt de cada Cartão é o que o motor de hoje escreveria (prompts.json, de prompts_do_motor.py).

Imagens de verdade pedem o Pillow (reduzir.py): rode com `uv run --with pillow python3 gerar.py ...`.
"""
import argparse
import shutil
import sys
from pathlib import Path

# roda com python3 -I (sem ambiente nem pasta atual no caminho); a pasta do script entra à mão
sys.path.insert(0, str(Path(__file__).resolve().parent))

import regua  # noqa: E402
import simulador  # noqa: E402
import tabela as tabela_do_benchmark  # noqa: E402
from chamadas import gerar_imagens, julgar_tudo  # noqa: E402
from contas import Caixa, Conta, contas_de, segredos  # noqa: E402
from relato import escrever_dados, preco_de, resumo  # noqa: E402
from rodada import AQUI, REAL, SIMULADO, Plano, Rodada, ler, retomar  # noqa: E402
from teto import conferir_antes_de_gastar, tetos_pedidos  # noqa: E402

FRASES = AQUI.parent / "conjunto-de-teste" / "frases.json"

PROMPTS = AQUI / "prompts.json"

FASES = ("triagem", "finalistas")


def cartoes_da_fase(tabela, fase):
    vivas = {f["id"]: f for f in ler(FRASES)["frases"] if not f.get("retirada") and f.get("medir")}
    ids = [i for nome in FASES[: FASES.index(fase) + 1] for i in tabela["cartoes"][nome]] if fase else \
        [i for nome in FASES for i in tabela["cartoes"][nome]]
    return [vivas[i] for i in ids]

def prompts_gravados():
    """id do Cartão -> o prompt de imagem que o motor escreveu para ele (prompts.json)."""
    return {i: p["prompt"] for i, p in ler(PROMPTS, {"prompts": {}})["prompts"].items() if p.get("prompt")}

def montar_plano(args):
    tabela = tabela_do_benchmark.carregar()
    cartoes = cartoes_da_fase(tabela, args.fase)
    if args.cartoes:
        cartoes = [c for c in cartoes if c["id"] in args.cartoes]
    desconhecidos = set(args.modelos) - {m["id"] for m in tabela["modelos"]}
    if desconhecidos:
        sys.exit("Modelos que não existem em modelos-openrouter.json nem em modelos-fal.json: %s" % ", ".join(sorted(desconhecidos)))
    return Plano(tabela, cartoes, prompts_gravados(), tabela["cartoes"]["controle"], tuple(args.modelos))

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
    do_modelo = {m["id"]: [v for v in rodada.vereditos.values() if v["modelo"] == m["id"]] for m in plano.julgados}
    da_regua, controle = plano.tabela["regua"], (plano.de_controle or {}).get("id")
    do_controle = regua.placar_do_juiz(do_modelo.get(controle, []), plano.idiomas, da_regua)
    cortes = {idioma: regua.corte_do_juiz(do_controle, idioma, da_regua) for idioma in plano.idiomas}
    placares = {m: regua.placar_do_juiz(vereditos, plano.idiomas, da_regua, cortes) for m, vereditos in do_modelo.items()}
    por_idioma = {idioma: {**julgamento_do_idioma(rodada, idioma, placares), "corte": cortes[idioma]} for idioma in plano.idiomas}
    pares = [p for julgamento in por_idioma.values() for p in julgamento.pop("pares")] + pares_de_controle(rodada)
    return {"placares": placares, "por_idioma": por_idioma, "pares": regua.em_ordem_cega(pares)}

def rodada_de_verdade(plano, args):
    guardados = segredos()
    contas = contas_de(plano.tabela["contas"], guardados)
    caixas = {nome: Caixa(teto) for nome, teto in tetos_pedidos(args, guardados, contas).items()} if args.gastar else None
    rodada = Rodada(plano, REAL, contas, caixas, Caixa(plano.tabela["juiz"]["teto_usd"]), com_juiz=not args.sem_juiz)
    retomar(rodada)
    if args.gastar:
        conferir_antes_de_gastar(rodada)
    return rodada

def rodada_simulada(plano, servidor):
    """Sempre do zero, e só dentro de simulado/."""
    shutil.rmtree(SIMULADO.pasta, ignore_errors=True)
    contas = {nome: Conta(nome, "%s/%s" % (servidor.base, nome), "chave-simulada") for nome in plano.tabela["contas"]}
    return Rodada(plano, SIMULADO, contas, {nome: Caixa(float("inf")) for nome in contas}, Caixa(plano.tabela["juiz"]["teto_usd"]))

def rodar(rodada, so_a_pagina=False):
    if not so_a_pagina:
        gerar_imagens(rodada)
        julgar_tudo(rodada)
    julgamento = aplicar_a_regua(rodada)
    escrever_dados(rodada, julgamento)
    resumo(rodada, julgamento)

def argumentos():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--fase", choices=FASES, default=None,
                   help="triagem: os 4 Cartões da triagem; finalistas: os da triagem e mais os 14 (padrão: todos, para a página)")
    p.add_argument("--modelos", nargs="+", default=[], help="só estes candidatos (a imagem de hoje e o controle entram sempre)")
    p.add_argument("--cartoes", nargs="+", default=[], help="só estes Cartões da fase (o ensaio de centavos usa um)")
    p.add_argument("--simular", action="store_true", help="roda contra o simulador local; nenhuma rede de fora, nenhum gasto")
    p.add_argument("--gastar", action="store_true", help="chama as APIs pagas dos modelos ligados, com as chaves de #1042")
    p.add_argument("--teto", action="append", default=[], help="<conta>=<US$>: quanto este benchmark pode gastar naquela conta, somando todas as rodadas")
    p.add_argument("--sem-juiz", action="store_true", help="gera as imagens e não chama o juiz forte")
    args = p.parse_args()
    if args.simular and args.gastar:
        sys.exit("--simular e --gastar não andam juntos.")
    if args.gastar and args.fase == "finalistas" and not args.modelos:
        sys.exit("--fase finalistas pede --modelos: só os que passaram na triagem.")
    return args

def principal():
    args = argumentos()
    plano = montar_plano(args)
    if not args.simular:
        rodar(rodada_de_verdade(plano, args), so_a_pagina=not args.gastar)
        return
    with simulador.no_ar(plano.tabela) as servidor:
        rodar(rodada_simulada(plano, servidor))


if __name__ == "__main__":
    principal()
