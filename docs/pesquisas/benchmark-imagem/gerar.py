#!/usr/bin/env python3
"""Benchmark da imagem gerada (#1044): o mesmo Cartão em cada modelo, lado a lado.

PROTÓTIPO DESCARTÁVEL. Supõe as recomendações ★ de #1041 e #1036, ainda sem
resposta do dono (ver LEIA-ME.md).

Sem argumentos, NÃO chama API nenhuma: só monta dados.js, e a pagina.html
abre com o espaço de cada imagem vazio.

  python3 gerar.py                      # monta a página, nada gerado, nada gasto
  python3 gerar.py --simular            # desenhos falsos locais, para ver a página cheia
  python3 gerar.py --gastar --teto 2.00 # só depois de #1042: chama os modelos 'ligado: true'

Uma chamada paga só sai se as quatro coisas valerem ao mesmo tempo: o modelo
está 'ligado: true' em modelos.json, a chave dele está na variável de ambiente,
veio --gastar, e a soma pelo preço de tabela cabe no --teto.
"""
import argparse
import base64
import hashlib
import json
import os
import statistics
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

AQUI = Path(__file__).resolve().parent
FRASES = AQUI.parent / "conjunto-de-teste" / "frases.json"
MODELOS = AQUI / "modelos.json"
PROMPTS = AQUI / "prompts.json"
SAIDA = AQUI / "saida"
RESULTADOS = SAIDA / "resultados.json"
DADOS = AQUI / "dados.js"

SUPOSICAO = "Supõe as recomendações ★ de #1041 e #1036, ainda sem resposta do dono"

# O motor gera a imagem com o prompt que o texto do Cartão traz (campo de
# imagem). Esse texto é pago, então aqui o prompt é fixo: o de prompts.json
# quando houver um gravado para o Cartão, senão este molde. O mesmo prompt vai
# a todos os modelos.
MOLDE = (
    'A simple, clear picture that shows the meaning of "{termo}" as used in the sentence: '
    '"{frase}" One everyday scene, one main subject, no text, no letters, no captions.'
)


def ler(caminho, padrao=None):
    if not caminho.exists():
        return padrao
    return json.loads(caminho.read_text(encoding="utf-8"))


def cartoes_escolhidos(classes, limite):
    frases = [f for f in ler(FRASES)["frases"] if not f.get("retirada") and f["classe"] in classes]
    return frases[:limite] if limite else frases


def prompt_de(cartao, gravados):
    return gravados.get(cartao["id"]) or MOLDE.format(termo=cartao["termo"], frase=cartao["frase"])


# ---------------------------------------------------------------- adaptadores
# Cada adaptador recebe (modelo, prompt, tamanho, chave) e devolve
# (bytes_da_imagem, extensao, usage_ou_None). Nenhum foi chamado até hoje.

def formato_openai(modelo, prompt, tamanho, chave):
    """/v1/images/generations, o mesmo pedido de engine/openai_http.imagem.
    NÃO TESTADO: nenhuma chamada foi feita (sem chave, sem gasto)."""
    corpo = {"model": modelo["modelo_na_api"], "prompt": prompt, "n": 1, "size": tamanho}
    corpo.update(modelo.get("extras") or {})
    base = modelo.get("base") or "https://api.openai.com"
    pedido = urllib.request.Request(
        base + "/v1/images/generations",
        data=json.dumps(corpo).encode("utf-8"),
        headers={"Authorization": "Bearer " + chave, "Content-Type": "application/json"},
    )
    with urllib.request.urlopen(pedido, timeout=180) as resposta:
        dados = json.loads(resposta.read())
    primeira = (dados.get("data") or [{}])[0]
    if primeira.get("b64_json"):
        return base64.b64decode(primeira["b64_json"]), "png", dados.get("usage")
    with urllib.request.urlopen(primeira["url"], timeout=180) as imagem:
        return imagem.read(), "png", dados.get("usage")


def a_escrever(modelo, prompt, tamanho, chave):
    raise NotImplementedError(
        "adaptador de '%s' (%s) ainda não escrito: espera a chave de #1042 para ler a doc e testar"
        % (modelo["id"], modelo["onde"])
    )


ADAPTADORES = {"formato_openai": formato_openai, "a_escrever": a_escrever}


# ------------------------------------------------------------------ simulação
def desenho_falso(cartao, modelo):
    """Um SVG local, sem rede: só para ver a página cheia. Não diz o modelo."""
    semente = hashlib.sha256((cartao["id"] + modelo["id"]).encode()).digest()
    cor = "hsl(%d 45%% 62%%)" % (semente[0] * 360 // 256)
    cx, cy, r = 200 + semente[1] * 2, 250 + semente[2] * 2, 120 + semente[3] // 2
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">'
        '<rect width="1024" height="1024" fill="%s"/>'
        '<circle cx="%d" cy="%d" r="%d" fill="rgba(255,255,255,.55)"/>'
        '<text x="512" y="960" font-family="sans-serif" font-size="44" text-anchor="middle" '
        'fill="rgba(0,0,0,.45)">imagem simulada</text></svg>' % (cor, cx, cy, r)
    )
    segundos = round(1 + semente[4] / 32, 1)
    return svg.encode("utf-8"), "svg", segundos


# ----------------------------------------------------------------------- roda
def rodar(args):
    tabela = ler(MODELOS)
    modelos, tamanho = tabela["modelos"], tabela["tamanho"]
    cartoes = cartoes_escolhidos(args.classes, args.limite)
    gravados = ler(PROMPTS, {}) or {}
    anteriores = {} if args.do_zero else {(r["cartao"], r["modelo"]): r for r in ler(RESULTADOS, [])}

    a_pagar = [
        m for m in modelos
        if args.gastar and m["ligado"] and os.environ.get(m["chave_env"]) and m["adaptador"] != "a_escrever"
    ]
    previsto = sum(m["usd_por_imagem"] for m in a_pagar) * len(cartoes)
    if args.gastar:
        if args.teto is None:
            sys.exit("--gastar pede --teto <US$>: o teto aprovado em #1042.")
        if previsto > args.teto:
            sys.exit("Previsto US$ %.2f pelo preço de tabela, acima do teto de US$ %.2f. Nada foi chamado." % (previsto, args.teto))
        print("Vai chamar %d modelo(s) em %d Cartões: previsto US$ %.2f (teto US$ %.2f)." % (len(a_pagar), len(cartoes), previsto, args.teto))
    pagos = {m["id"] for m in a_pagar}

    resultados = []
    for cartao in cartoes:
        prompt = prompt_de(cartao, gravados)
        for modelo in modelos:
            chave_do_par = (cartao["id"], modelo["id"])
            feito = anteriores.get(chave_do_par)
            if feito and feito["status"] == "ok":
                resultados.append(feito)
                continue
            linha = {"cartao": cartao["id"], "modelo": modelo["id"], "status": "desligado",
                     "arquivo": None, "segundos": None, "usd": None, "usage": None}
            if modelo["id"] in pagos:
                inicio = time.monotonic()
                try:
                    dados, ext, usage = ADAPTADORES[modelo["adaptador"]](modelo, prompt, tamanho, os.environ[modelo["chave_env"]])
                    linha.update(status="ok", segundos=round(time.monotonic() - inicio, 2),
                                 usd=modelo["usd_por_imagem"], usage=usage, arquivo=gravar(cartao, modelo, dados, ext))
                except Exception as erro:  # o benchmark segue; a falha fica escrita na linha
                    linha.update(status="falhou", segundos=round(time.monotonic() - inicio, 2), erro=str(erro)[:300])
            elif args.simular:
                dados, ext, segundos = desenho_falso(cartao, modelo)
                linha.update(status="simulado", segundos=segundos, usd=modelo["usd_por_imagem"],
                             arquivo=gravar(cartao, modelo, dados, ext))
            resultados.append(linha)
            if linha["status"] in ("ok", "falhou"):
                salvar_resultados(resultados)

    if any(r["status"] != "desligado" for r in resultados):
        salvar_resultados(resultados)
    escrever_dados(tabela, cartoes, gravados, resultados)
    resumo(modelos, resultados, len(cartoes))


def gravar(cartao, modelo, dados, ext):
    pasta = SAIDA / modelo["id"]
    pasta.mkdir(parents=True, exist_ok=True)
    destino = pasta / ("%s.%s" % (cartao["id"], ext))
    destino.write_bytes(dados)
    return destino.relative_to(AQUI).as_posix()


def salvar_resultados(resultados):
    SAIDA.mkdir(parents=True, exist_ok=True)
    RESULTADOS.write_text(json.dumps(resultados, ensure_ascii=False, indent=1), encoding="utf-8")


def escrever_dados(tabela, cartoes, gravados, resultados):
    pagina = {
        "suposicao": SUPOSICAO,
        "gerado_em": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "cambio_brl_por_usd": tabela["cambio_brl_por_usd"],
        "modelos": [{k: m.get(k) for k in ("id", "nome", "onde", "usd_por_imagem", "linha_de_base", "ligado")} for m in tabela["modelos"]],
        "cartoes": [{k: c[k] for k in ("id", "idioma", "classe", "termo", "frase")} for c in cartoes],
        # Par sem linha aqui = espaço vazio na página (adaptador desligado).
        "resultados": [{k: r.get(k) for k in ("cartao", "modelo", "status", "arquivo", "segundos", "usd")}
                       for r in resultados if r["status"] != "desligado"],
    }
    # Compacto de propósito: o gancho de commit barra arquivo acima de 20 KB.
    DADOS.write_text("window.BENCHMARK = " + json.dumps(pagina, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")


def resumo(modelos, resultados, quantos):
    print("%d Cartões x %d modelos. Abra pagina.html." % (quantos, len(modelos)))
    for modelo in modelos:
        linhas = [r for r in resultados if r["modelo"] == modelo["id"]]
        prontas = [r for r in linhas if r["status"] in ("ok", "simulado")]
        tempos = [r["segundos"] for r in prontas]
        print("  %-22s %2d/%d imagens  US$ %.4f  mediana %s  %s" % (
            modelo["id"], len(prontas), len(linhas), sum(r["usd"] or 0 for r in prontas),
            ("%.1fs" % statistics.median(tempos)) if tempos else "-",
            "(simulado)" if any(r["status"] == "simulado" for r in prontas) else ""))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--classes", nargs="+", default=["abstrato", "expressao"],
                   help="classes do conjunto de teste que entram (padrão: abstrato expressao, onde a foto menos serve)")
    p.add_argument("--limite", type=int, default=0, help="só os N primeiros Cartões")
    p.add_argument("--simular", action="store_true", help="desenhos falsos locais; nenhuma rede")
    p.add_argument("--gastar", action="store_true", help="chama as APIs pagas dos modelos ligados (só depois de #1042)")
    p.add_argument("--teto", type=float, default=None, help="teto em US$ aprovado em #1042")
    p.add_argument("--do-zero", action="store_true", help="ignora saida/resultados.json")
    args = p.parse_args()
    if args.simular and args.gastar:
        sys.exit("--simular e --gastar não andam juntos.")
    rodar(args)
