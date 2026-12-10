#!/usr/bin/env python3
import argparse
import json
import os
import sys
import threading
import time

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PASTA)
import rede  # noqa: E402
from fontes import FONTES, MINIATURA, MINIATURA_COMMONS, conceito_do_wikidata  # noqa: E402
from juizes import JUIZES, juizes_ligados  # noqa: E402

OPENVERSE = ("openverse_hoje", "openverse_filtrado")
WIKIMEDIA = ("commons_p180", "wikidata_p18")
FIOS_DO_OPENVERSE = 8
CAMPOS = ("id", "idioma", "classe", "termo", "frase")
SOBRE = ("Supõe as recomendações ★ de #1041 (a régua) e o conjunto de teste da #1036, ainda sem resposta do dono. "
         "Só as partes grátis do benchmark da foto (#1043).")
GERADO = "@generated por prototipos/benchmark-da-foto/rodar.py. DO NOT EDIT: rode o roteiro de novo."


class Rodada:
    def __init__(self, conceitos, saida, ligados):
        self.conceitos = conceitos
        self.saida = saida
        self.ligados = ligados
        self.gasto = 0.0


def _ler_json(nome):
    with open(os.path.join(PASTA, nome), encoding="utf-8") as f:
        return json.load(f)


def _frases(so):
    frases = [x for x in _ler_json("frases.json")["frases"] if not x.get("retirada")]
    if not so:
        return frases
    return [x for x in frases if x["id"] in so.split(",")]


def _rodar_fonte(nome, frase, conceitos):
    try:
        return FONTES[nome]["fn"](frase, conceitos[frase["id"]])
    except RuntimeError as e:
        return {"candidatas": [], "vistas": 0, "erro": str(e)}


def _rodar_frase(nomes, frase, conceitos, saida):
    for nome in nomes:
        saida[(frase["id"], nome)] = _rodar_fonte(nome, frase, conceitos)
        print(".", end="", flush=True)


def _proxima(fila, trava):
    with trava:
        if fila:
            return fila.pop(0)
    return None


def _operario(fila, trava, conceitos, saida):
    frase = _proxima(fila, trava)
    while frase:
        _rodar_frase(OPENVERSE, frase, conceitos, saida)
        frase = _proxima(fila, trava)


def _wikimedia(frases, conceitos, saida):
    for frase in frases:
        _rodar_frase(WIKIMEDIA, frase, conceitos, saida)


def _buscar_tudo(frases, conceitos):
    saida, fila, trava = {}, list(frases), threading.Lock()
    fios = [threading.Thread(target=_operario, args=(fila, trava, conceitos, saida)) for _ in range(FIOS_DO_OPENVERSE)]
    fios.append(threading.Thread(target=_wikimedia, args=(frases, conceitos, saida)))
    for fio in fios:
        fio.start()
    for fio in fios:
        fio.join()
    print()
    return saida


def _parar_no_teto(rodada, juiz):
    if not JUIZES[juiz]["pago"]:
        return
    if rodada.gasto > float(os.environ["TETO_USD"]):
        sys.exit("Teto de US$ %s atingido: parei." % os.environ["TETO_USD"])


def _julgar(rodada, juiz, frase, candidatas):
    veredito = JUIZES[juiz]["fn"](frase, candidatas, JUIZES[juiz])
    rodada.gasto += veredito.get("custo_usd") or 0.0
    _parar_no_teto(rodada, juiz)
    return veredito


def _fonte_julgada(rodada, frase, nome):
    r = rodada.saida[(frase["id"], nome)]
    r["escolhas"] = {juiz: _julgar(rodada, juiz, frase, r["candidatas"]) for juiz in rodada.ligados}
    return r


def _cartao(rodada, frase):
    conceito = rodada.conceitos[frase["id"]]
    cartao = {campo: frase[campo] for campo in CAMPOS}
    cartao["consulta"] = conceito["consulta"]
    cartao["wikidata"] = conceito["_wd"]
    cartao["fontes"] = {nome: _fonte_julgada(rodada, frase, nome) for nome in FONTES}
    return cartao


def _conta(cartoes, nome):
    return {"cartoes": len(cartoes), "sem_foto": sum(1 for c in cartoes if not c["fontes"][nome]["candidatas"])}


def _por_classe(cartoes, nome):
    classes = list(dict.fromkeys(c["classe"] for c in cartoes))
    return {classe: _conta([c for c in cartoes if c["classe"] == classe], nome) for classe in classes}


def _resumo_da_fonte(cartoes, nome):
    linhas = [c["fontes"][nome] for c in cartoes]
    resumo = _conta(cartoes, nome)
    resumo["erros"] = sum(1 for r in linhas if r.get("erro"))
    resumo["fotos_ao_juiz"] = sum(len(r["candidatas"]) for r in linhas)
    resumo["custo_da_busca_usd"] = 0.0
    resumo["por_classe"] = _por_classe(cartoes, nome)
    return resumo


def _resultado(rodada, cartoes):
    return {
        "_": GERADO,
        "sobre": SOBRE,
        "gerado_em": time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()),
        "miniatura_px": {"openverse": MINIATURA, "commons": MINIATURA_COMMONS},
        "fontes": {n: {"nome": f["nome"], "explica": f["explica"]} for n, f in FONTES.items()},
        "juizes": {n: {"pago": j["pago"], "ligado": n in rodada.ligados} for n, j in JUIZES.items()},
        "gasto_usd": rodada.gasto,
        "pedidos_novos": rede.pedidos,
        "resumo": {nome: _resumo_da_fonte(cartoes, nome) for nome in FONTES},
        "cartoes": cartoes,
    }


def _gravar(resultado):
    with open(os.path.join(PASTA, "resultados.json"), "w", encoding="utf-8") as f:
        json.dump(resultado, f, ensure_ascii=False, indent=1)


def _mostrar(resultado):
    for nome, r in resultado["resumo"].items():
        print("%-20s sem foto em %2d de %d Cartões; %3d fotos iriam ao juiz; erros: %d"
              % (nome, r["sem_foto"], r["cartoes"], r["fotos_ao_juiz"], r["erros"]))
    print("Gasto: US$ %.2f. Pedidos novos: %s" % (resultado["gasto_usd"], rede.pedidos))


def _argumentos():
    ap = argparse.ArgumentParser(description="Benchmark da foto (#1043): só as fontes grátis; juízes pagos desligados.")
    ap.add_argument("--juizes-pagos", default="", help="nomes separados por vírgula; DESLIGADO por padrão (#1042)")
    ap.add_argument("--so", default="", help="ids separados por vírgula, para um teste rápido")
    ap.add_argument("--prazo-s", type=int, default=0, help="segundos; depois disso nenhum pedido novo sai")
    return ap.parse_args()


def _marcar_o_prazo(segundos):
    if segundos:
        rede.PRAZO[0] = time.time() + segundos


def main():
    args = _argumentos()
    _marcar_o_prazo(args.prazo_s)
    ligados = juizes_ligados([nome.strip() for nome in args.juizes_pagos.split(",") if nome.strip()])
    frases = _frases(args.so)
    conceitos = _ler_json("conceitos.json")["conceitos"]
    for frase in frases:
        conceitos[frase["id"]]["_wd"] = conceito_do_wikidata(conceitos[frase["id"]])
    rodada = Rodada(conceitos, _buscar_tudo(frases, conceitos), ligados)
    resultado = _resultado(rodada, [_cartao(rodada, frase) for frase in frases])
    _gravar(resultado)
    _mostrar(resultado)


if __name__ == "__main__":
    main()
