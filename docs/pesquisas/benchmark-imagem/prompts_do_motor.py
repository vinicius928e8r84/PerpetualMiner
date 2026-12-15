#!/usr/bin/env python3
"""O prompt de imagem que o motor de hoje escreveria para cada Frase do conjunto de teste (#1044).

O motor não manda a Frase ao modelo de imagem: o texto do Cartão (gpt-4o, o prompt de fábrica do
Nível iniciante, temperatura 0,2) traz uma linha "Image:", e `extract_prompts.card_prompt` tira dela
o prompt (ou, se ela diz "None", a primeira busca de imagem). Este roteiro faz o mesmo caminho, com o
código do próprio motor (parser, mensagem, prompt de fábrica, card_prompt), uma vez por Frase, e grava
`prompts.json`. Todos os modelos de imagem recebem depois o mesmo prompt para o mesmo Cartão.

O texto sai pelo OpenRouter (openai/gpt-4o, o mesmo modelo do motor), com o custo real em usage.cost.
Roda: python3 -I prompts_do_motor.py --gastar --teto 1
"""
import argparse
import json
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[2]
sys.path[:0] = [str(AQUI), str(RAIZ / "engine")]

import extract_prompts  # noqa: E402  (motor)
import generate_cards  # noqa: E402  (motor)
from parser import get_card_jobs, parse_mining_line  # noqa: E402  (motor)

from contas import Caixa, Falhou, contas_de, pedir, segredos  # noqa: E402

FRASES = AQUI.parent / "conjunto-de-teste" / "frases.json"
PROMPTS = AQUI / "prompts.json"
MODELO = "openai/gpt-4o"
TEMPERATURA = 0.2
PRECO_PREVISTO = 0.012


def linha_da_frase(frase):
    """A linha que o Envio manda ao motor, igual à da medição de custo (#1036)."""
    contexto = " [Contexto: %s]" % frase["contexto"] if frase.get("contexto") else ""
    return "%s : %s%s" % (frase["termo"], frase["frase"], contexto)


def pergunta_do_motor(frase):
    """O sistema e a mensagem do texto do Cartão, pelo código do motor, no Nível iniciante."""
    job = get_card_jobs(parse_mining_line(linha_da_frase(frase)))[0]
    sistema = (RAIZ / "engine" / "prompts" / ("%s_iniciante.txt" % frase["idioma"])).read_text(encoding="utf-8").strip()
    mensagem = generate_cards._build_message_ru(job) if frase["idioma"] == "ru" else generate_cards._build_message(job)
    return sistema, mensagem


def texto_do_cartao(conta, sistema, mensagem):
    corpo = {"model": MODELO, "temperature": TEMPERATURA, "provider": {"data_collection": "deny"},
             "messages": [{"role": "system", "content": sistema}, {"role": "user", "content": mensagem}]}
    resposta = pedir(conta.base + "/chat/completions", corpo, {"Authorization": "Bearer " + conta.chave})
    texto = ((resposta.corpo.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
    return texto, (resposta.corpo.get("usage") or {}).get("cost")


def de_onde_veio(texto):
    if extract_prompts._extract_image_prompt(texto):
        return "linha Image"
    return "primeira busca" if extract_prompts._extract_first_search_query(texto) else "nenhum"


def principal():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--gastar", action="store_true")
    p.add_argument("--teto", type=float, required=True, help="US$ que este roteiro pode gastar, somando as rodadas")
    p.add_argument("--limite", type=int, default=0, help="só as N primeiras Frases que faltam")
    p.add_argument("--todas", action="store_true", help="todas as Frases vivas, não só os Cartões do benchmark (ajustes.json)")
    args = p.parse_args()
    frases = [f for f in json.loads(FRASES.read_text(encoding="utf-8"))["frases"] if not f.get("retirada")]
    if not args.todas:
        do_benchmark = json.loads((AQUI / "ajustes.json").read_text(encoding="utf-8"))["cartoes"]
        ids = {i for nome in ("triagem", "finalistas") for i in do_benchmark[nome]}
        frases = [f for f in frases if f["id"] in ids]
    feito = json.loads(PROMPTS.read_text(encoding="utf-8")) if PROMPTS.exists() else {"prompts": {}}
    prontos = feito["prompts"]
    caixa = Caixa(args.teto, sum(p.get("usd") or 0.0 for p in prontos.values()))
    faltam = [f for f in frases if f["id"] not in prontos][: args.limite or None]
    print("faltam %d Frases; já gasto US$ %.4f; teto US$ %.2f" % (len(faltam), caixa.gasto, caixa.teto))
    if not args.gastar:
        for frase in faltam[:2]:
            sistema, mensagem = pergunta_do_motor(frase)
            print("--- %s (sistema com %d letras)\n%s" % (frase["id"], len(sistema), mensagem))
        return
    conta = contas_de({"openrouter": {"base": "https://openrouter.ai/api/v1", "chave_env": "OPENROUTER_API_KEY"}}, segredos())["openrouter"]
    for frase in faltam:
        if not caixa.cabe(PRECO_PREVISTO):
            print("teto alcançado; parei")
            break
        try:
            texto, usd = texto_do_cartao(conta, *pergunta_do_motor(frase))
        except Falhou as erro:
            print("%s falhou: %s" % (frase["id"], erro))
            continue
        caixa.pagar(usd if usd is not None else PRECO_PREVISTO)
        prompt = extract_prompts.card_prompt(texto)
        prontos[frase["id"]] = {"prompt": prompt, "de_onde": de_onde_veio(texto), "usd": usd, "texto_do_cartao": texto}
        print("%s US$ %s %s: %s" % (frase["id"], usd, de_onde_veio(texto), prompt[:110]))
        feito.update(sobre=__doc__.split("\n\n")[0].strip(), modelo=MODELO, temperatura=TEMPERATURA, nivel="iniciante")
        PROMPTS.write_text(json.dumps(feito, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("gasto total dos prompts: US$ %.4f" % caixa.gasto)


if __name__ == "__main__":
    principal()
