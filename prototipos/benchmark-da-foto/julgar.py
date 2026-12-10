#!/usr/bin/env python3
import argparse
import hashlib
import json
import os
import sys
import time

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PASTA)
import juizes  # noqa: E402
import simulado  # noqa: E402
from juizes import CONFIG, NOTA_MINIMA, USD_DA_IMAGEM_GERADA  # noqa: E402
from regua import candidatas, foto_escolhida  # noqa: E402

GERADO = "@generated por prototipos/benchmark-da-foto/julgar.py. DO NOT EDIT: rode o roteiro de novo."
SEM_CANDIDATA = {"escolha": None, "nota": 0, "serviu": False, "usd": 0.0}
TETO_DESTA_RODADA = 5.0
PAROU = ("Teto de US$ %.2f atingido: parei. As respostas já pagas ficaram em cache/juiz e não são pagas de novo. "
         "Desligue juízes em juizes.json (a ordem de corte está na #1042) ou suba --teto.")


class Rodada:
    def __init__(self, motor, chaves, teto):
        self.motor = motor
        self.chave = chaves.get(CONFIG["chave"])
        self.teto = teto
        self.gasto = 0.0
        self.feitos = {}

    def pagar(self, pedir, *argumentos):
        if self.gasto >= self.teto:
            sys.exit(PAROU % self.teto)
        resposta = pedir(*argumentos, self.chave)
        self.gasto += resposta["usd"]
        print(".", end="", flush=True)
        return resposta


def _ler_json(nome):
    with open(os.path.join(PASTA, nome), encoding="utf-8") as f:
        return json.load(f)


def _id(fonte, juiz, fotos):
    return "%s | %s | até %d fotos" % (fonte, juiz, fotos)


def _entra(juiz, fotos):
    return fotos in CONFIG["juizes"][juiz].get("so_com_fotos", [fotos])


def combinacoes(nomes_dos_juizes):
    cortes = [(fonte, fotos) for fonte, lista in CONFIG["fotos_por_fonte"].items() for fotos in lista]
    return [{"id": _id(fonte, juiz, fotos), "fonte": fonte, "juiz": juiz, "fotos": fotos}
            for fonte, fotos in cortes for juiz in nomes_dos_juizes if _entra(juiz, fotos)]


def _veredito(rodada, combo, cartao):
    fotos = candidatas(combo, cartao)
    if not fotos:
        return dict(SEM_CANDIDATA)
    chave = (combo["juiz"],) + tuple(c["miniatura"] for c in fotos)
    if chave not in rodada.feitos:
        pedido = {"juiz": combo["juiz"], "fonte": combo["fonte"], "cartao": cartao, "candidatas": fotos}
        rodada.feitos[chave] = rodada.pagar(rodada.motor.veredito, pedido)
    return rodada.feitos[chave]


def _a_de_hoje_vai_na_frente(cartao, barata):
    return int(hashlib.sha1((cartao["id"] + barata["miniatura"]).encode()).hexdigest(), 16) % 2 == 0


def _comparar(rodada, cartao, hoje, barata):
    if not rodada.forte_ligado:
        return {"voto": None, "usd": 0.0, "erro": "juiz forte desligado"}
    na_frente = _a_de_hoje_vai_na_frente(cartao, barata)
    par = (hoje, barata) if na_frente else (barata, hoje)
    lado = {"a": "hoje", "b": "barata"} if na_frente else {"a": "barata", "b": "hoje"}
    r = rodada.pagar(rodada.motor.comparacao, cartao, *par)
    de_quem = {lado[letra]: bool(r.get("erro_grave_" + letra)) for letra in "ab"}
    voto = lado.get(r["voto"], r["voto"])
    return {"voto": voto, "erro_grave": de_quem["barata"], "erro_grave_hoje": de_quem["hoje"],
            "motivo": r.get("motivo", ""), "usd": r["usd"], "erro": r.get("erro")}


def _voto_do_forte(rodada, cartao, hoje, barata):
    if hoje is None or barata is None:
        return None
    if hoje["miniatura"] == barata["miniatura"]:
        return {"voto": "iguais", "mesma_foto": True, "usd": 0.0}
    chave = ("forte", cartao["id"], hoje["miniatura"], barata["miniatura"])
    if chave not in rodada.feitos:
        rodada.feitos[chave] = _comparar(rodada, cartao, hoje, barata)
    return rodada.feitos[chave]


def _votos(rodada, base, combo, cartoes):
    if combo is base:
        return {}
    pares = [(c, foto_escolhida(base, c), foto_escolhida(combo, c)) for c in cartoes]
    return {c["id"]: _voto_do_forte(rodada, c, hoje, barata) for c, hoje, barata in pares}


def _quantos(itens, vale):
    return len(list(filter(vale, itens)))


def _passou(empata_ou_ganha, comparados):
    return comparados > 0 and empata_ou_ganha >= CONFIG["regua"]["empata_ou_ganha"] * comparados


def _resumo_do_forte(votos):
    feitos = list(filter(None, votos.values()))
    validos = [v for v in feitos if v["voto"]]
    empata_ou_ganha = _quantos(validos, lambda v: v["voto"] != "hoje")
    return {
        "comparados": len(validos),
        "mesma_foto": _quantos(validos, lambda v: v.get("mesma_foto")),
        "ganha": _quantos(validos, lambda v: v["voto"] == "barata"),
        "empata_ou_ganha": empata_ou_ganha,
        "erros_graves": _quantos(validos, lambda v: v.get("erro_grave")),
        "sem_voto": len(feitos) - len(validos),
        "passou": _passou(empata_ou_ganha, len(validos)),
    }


def _resumo(combo):
    vereditos = list(combo["escolhas"].values())
    cartoes, usd = len(vereditos), sum(v["usd"] for v in vereditos)
    sem_foto = _quantos(vereditos, lambda v: not v["serviu"])
    falhas = _quantos(vereditos, lambda v: v.get("erro"))
    return {
        "cartoes": cartoes,
        "sem_foto": sem_foto,
        "sem_candidata": _quantos(vereditos, lambda v: v["escolha"] is None) - falhas,
        "falhas_do_juiz": falhas,
        "usd_do_juiz_por_cartao": usd / cartoes,
        "usd_por_cartao_com_a_geracao": (usd + sem_foto * USD_DA_IMAGEM_GERADA) / cartoes,
    }


def _julgar_tudo(rodada, combos, cartoes):
    for combo in combos:
        combo["escolhas"] = {c["id"]: _veredito(rodada, combo, c) for c in cartoes}
        combo["resumo"] = _resumo(combo)
    base = next((c for c in combos if c["id"] == _id(**CONFIG["linha_de_base"])), None)
    for combo in combos:
        combo["votos_do_forte"] = _votos(rodada, base, combo, cartoes) if base else {}
        combo["forte"] = _resumo_do_forte(combo["votos_do_forte"])
    print()
    return combos


def _resultado(rodada, combos, cartoes):
    return {
        "_": GERADO,
        "simulado": rodada.motor is simulado,
        "gerado_em": time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()),
        "cartoes": len(cartoes),
        "nota_minima": NOTA_MINIMA,
        "usd_da_imagem_gerada": USD_DA_IMAGEM_GERADA,
        "regua": CONFIG["regua"],
        "linha_de_base": _id(**CONFIG["linha_de_base"]),
        "juiz_forte": CONFIG["juiz_forte"]["nome"],
        "gasto_usd": 0.0 if rodada.motor is simulado else rodada.gasto,
        "gasto_estimado_usd": rodada.gasto if rodada.motor is simulado else None,
        "combinacoes": combos,
    }


def _gravar(resultado):
    combos = resultado.pop("combinacoes")
    cabeca = json.dumps(resultado, ensure_ascii=False, indent=1)[:-2]
    linhas = ",\n".join(json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in combos)
    with open(os.path.join(PASTA, "julgamentos.json"), "w", encoding="utf-8") as f:
        f.write('%s,\n "combinacoes": [\n%s\n]}\n' % (cabeca, linhas))
    resultado["combinacoes"] = combos


def _corte(combo, base):
    if combo["id"] == base:
        return "a linha de base"
    forte = combo["forte"]
    return "juiz forte: %d/%d, %s" % (forte["empata_ou_ganha"], forte["comparados"], "passa" if forte["passou"] else "cai")


def _linha(combo, base):
    r = combo["resumo"]
    return "%-78s sem foto %2d/%d  US$ %.5f/Cartão (com a geração %.5f)  %s" % (
        combo["id"], r["sem_foto"], r["cartoes"], r["usd_do_juiz_por_cartao"], r["usd_por_cartao_com_a_geracao"], _corte(combo, base))


def _mostrar(resultado):
    for combo in sorted(resultado["combinacoes"], key=lambda c: c["resumo"]["usd_por_cartao_com_a_geracao"]):
        print(_linha(combo, resultado["linha_de_base"]))
    if resultado["simulado"]:
        print("SIMULADO: nenhum juiz foi chamado. Notas e votos sorteados; custo estimado pela tabela: US$ %.2f. Gasto: US$ 0."
              % resultado["gasto_estimado_usd"])
    else:
        print("Gasto desta rodada (com o que já estava em cache): US$ %.4f" % resultado["gasto_usd"])


def _pedidos_do_juiz(nome, combos, cartoes):
    listas = {tuple(c["miniatura"] for c in candidatas(combo, cartao)) for combo in combos if combo["juiz"] == nome for cartao in cartoes}
    return [lista for lista in listas if lista]


def _pares_do_forte_no_maximo(combos, cartoes):
    base = CONFIG["linha_de_base"]["fonte"]
    com_foto = lambda fonte, cartao: bool(cartao["fontes"][fonte]["candidatas"])
    baratas = [combo for combo in combos if combo["id"] != _id(**CONFIG["linha_de_base"])]
    return sum(1 for combo in baratas for c in cartoes if com_foto(base, c) and com_foto(combo["fonte"], c))


def _plano(cartoes):
    combos = combinacoes(list(CONFIG["juizes"]))
    total = 0.0
    for nome, juiz in CONFIG["juizes"].items():
        pedidos = _pedidos_do_juiz(nome, combos, cartoes)
        usd = sum(simulado.usd_estimado(juiz, len(lista)) for lista in pedidos)
        total += usd
        print("%-45s %4d pedidos  ~US$ %.2f  (%s)" % (nome, len(pedidos), usd, "ligado" if juiz["ligado"] else "desligado"))
    forte, pares = CONFIG["juiz_forte"], _pares_do_forte_no_maximo(combos, cartoes)
    print("%d combinações em %d Cartões. Pela tabela de preço: juízes ~US$ %.2f; juiz forte (%s) até ~US$ %.2f, se nenhum dos %d pares repetir a foto."
          % (len(combos), len(cartoes), total, forte["nome"], pares * simulado.usd_estimado_do_forte(), pares))
    print("Nada foi chamado nem gasto. Use --simular (dados de mentira, grátis) ou --gastar (pago: pede as chaves e o teto da #1042).")


def _argumentos():
    ap = argparse.ArgumentParser(description="Benchmark da foto (#1043): cada juiz escolhe entre as fotos guardadas em resultados.json.")
    ap.add_argument("--simular", action="store_true", help="sorteia notas e votos, sem rede e sem gasto; a página avisa que é simulado")
    ap.add_argument("--gastar", action="store_true", help="chama os juízes com 'ligado': true em juizes.json (pago)")
    ap.add_argument("--teto", type=float, default=TETO_DESTA_RODADA, help="US$; a rodada para ao chegar nele (nunca passa do TETO_USD)")
    ap.add_argument("--so", default="", help="ids de Cartões separados por vírgula, para um teste rápido")
    return ap.parse_args()


def _rodada_paga(teto):
    chaves = juizes.ler_chaves()
    ligados = [nome for nome, juiz in CONFIG["juizes"].items() if juiz["ligado"]]
    falta = juizes.o_que_falta(chaves, ligados)
    if falta:
        sys.exit(falta)
    rodada = Rodada(juizes, chaves, min(teto, float(chaves["TETO_USD"])))
    rodada.forte_ligado = CONFIG["juiz_forte"]["ligado"]
    return rodada, ligados


def _rodada_simulada():
    rodada = Rodada(simulado, {}, float("inf"))
    rodada.forte_ligado = True
    return rodada, list(CONFIG["juizes"])


def main():
    args = _argumentos()
    cartoes = [c for c in _ler_json("resultados.json")["cartoes"] if not args.so or c["id"] in args.so.split(",")]
    if not (args.simular or args.gastar):
        return _plano(cartoes)
    rodada, nomes = _rodada_paga(args.teto) if args.gastar else _rodada_simulada()
    resultado = _resultado(rodada, _julgar_tudo(rodada, combinacoes(nomes), cartoes), cartoes)
    _gravar(resultado)
    _mostrar(resultado)


if __name__ == "__main__":
    main()
