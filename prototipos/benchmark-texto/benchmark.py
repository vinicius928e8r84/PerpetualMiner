#!/usr/bin/env python3
import argparse
import hashlib
import itertools
import json
import os
import sys
import time
import urllib.request
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parent.parent
sys.path.insert(0, str(RAIZ / "engine"))
import generate_cards as motor  # noqa: E402
import parser as leitor  # noqa: E402

ADAPTADORES_LIGADOS = False
DESLIGADO = "Desligado: as chaves e o teto de gasto ainda não foram aprovados (#1042). Nada foi chamado."
SUPOSICAO = "Supõe as recomendações ★ de #1041 e #1036, ainda sem resposta do dono"
INSTRUCOES = {
    "hoje": RAIZ / "engine" / "prompts" / "en_iniciante.txt",
    "enxuta": AQUI / "instrucoes" / "en_iniciante_enxuta.txt",
}
MINIMO_DO_CACHE = 1024
TEMPERATURE_DO_MOTOR = 0.2
CARTOES_DA_CONTA = 100
POR_MILHAO = 1_000_000


def contador():
    try:
        import tiktoken
    except ImportError:
        return (lambda texto: round(len(texto) / 4)), "caracteres / 4 (ESTIMADO: instale tiktoken)"
    codificador = tiktoken.get_encoding("o200k_base")
    return (lambda texto: len(codificador.encode(texto))), "tiktoken o200k_base (medido)"


def ler(nome):
    return json.loads((AQUI / nome).read_text(encoding="utf-8"))


def media(valores):
    return round(sum(valores) / len(valores))


def trabalho_da_frase(linha):
    return leitor.get_card_jobs(leitor.parse_mining_line(linha))[0]


def o_motor_aceita(texto, job):
    return motor._card_fits_the_keyword(texto, job)


def custo_fora_da_instrucao(modelo, medidas):
    return (medidas["mensagem"] * modelo["entrada"] + medidas["saida"] * modelo["saida"]) / POR_MILHAO


def custo_sem_cache(modelo, medidas):
    return medidas["instrucao"] * modelo["entrada"] / POR_MILHAO + custo_fora_da_instrucao(modelo, medidas)


def a_instrucao_entra_no_cache(modelo, medidas):
    return modelo["cache"] is not None and medidas["instrucao"] >= MINIMO_DO_CACHE


def custo_do_envio_com_cache(modelo, medidas):
    if not a_instrucao_entra_no_cache(modelo, medidas):
        return None
    resto = custo_fora_da_instrucao(modelo, medidas)
    primeiro = medidas["instrucao"] * modelo["entrada"] * modelo["escrita"] / POR_MILHAO + resto
    seguinte = medidas["instrucao"] * modelo["cache"] / POR_MILHAO + resto
    return primeiro + (CARTOES_DA_CONTA - 1) * seguinte


def conta_de_100_cartoes(modelo, medidas):
    return {
        "sem_cache_100": CARTOES_DA_CONTA * custo_sem_cache(modelo, medidas),
        "com_cache_100": custo_do_envio_com_cache(modelo, medidas),
    }


def enviar(url, cabecalhos, corpo):
    pedido = urllib.request.Request(url, data=json.dumps(corpo).encode(), headers={"Content-Type": "application/json", **cabecalhos})
    with urllib.request.urlopen(pedido, timeout=60) as resposta:
        return json.loads(resposta.read())


def tokens_lidos_do_cache(uso):
    detalhes = uso.get("prompt_tokens_details") or {}
    return detalhes.get("cached_tokens") or uso.get("prompt_cache_hit_tokens") or 0


def pedir_no_formato_da_openai(modelo, chave, instrucao, mensagem):
    corpo = {
        "model": modelo["modelo_na_api"],
        "messages": [{"role": "system", "content": instrucao}, {"role": "user", "content": mensagem}],
        **modelo.get("extra", {}),
    }
    if not modelo.get("sem_temperature"):
        corpo["temperature"] = TEMPERATURE_DO_MOTOR
    resposta = enviar(modelo["url"] + "/chat/completions", {"Authorization": "Bearer " + chave}, corpo)
    uso = resposta.get("usage", {})
    return {
        "texto": resposta["choices"][0]["message"]["content"],
        "entrada": uso.get("prompt_tokens", 0),
        "do_cache": tokens_lidos_do_cache(uso),
        "saida": uso.get("completion_tokens", 0),
    }


def pedir_no_formato_da_anthropic(modelo, chave, instrucao, mensagem):
    corpo = {
        "model": modelo["modelo_na_api"],
        "max_tokens": 1024,
        "temperature": TEMPERATURE_DO_MOTOR,
        "system": [{"type": "text", "text": instrucao, "cache_control": {"type": "ephemeral"}}],
        "messages": [{"role": "user", "content": mensagem}],
    }
    resposta = enviar(modelo["url"] + "/messages", {"x-api-key": chave, "anthropic-version": "2023-06-01"}, corpo)
    uso = resposta.get("usage", {})
    lido = uso.get("cache_read_input_tokens", 0)
    return {
        "texto": "".join(bloco.get("text", "") for bloco in resposta["content"]),
        "entrada": uso.get("input_tokens", 0) + lido + uso.get("cache_creation_input_tokens", 0),
        "do_cache": lido,
        "saida": uso.get("output_tokens", 0),
    }


ADAPTADORES = {"openai": pedir_no_formato_da_openai, "anthropic": pedir_no_formato_da_anthropic}


def custo_do_pedido(modelo, uso):
    preco_do_cache = modelo["cache"] or modelo["entrada"]
    fora_do_cache = uso["entrada"] - uso["do_cache"]
    return (fora_do_cache * modelo["entrada"] + uso["do_cache"] * preco_do_cache + uso["saida"] * modelo["saida"]) / POR_MILHAO


def cartao_com_a_repeticao_do_motor(modelo, chave, instrucao, job):
    pedir = ADAPTADORES[modelo["forma"]]
    mensagem = motor._build_message(job)
    inicio = time.time()
    uso = pedir(modelo, chave, instrucao, mensagem)
    custo, pedidos = custo_do_pedido(modelo, uso), 1
    recusada_na_primeira = not o_motor_aceita(uso["texto"], job)
    if recusada_na_primeira:
        uso = pedir(modelo, chave, instrucao, motor._retry_message(mensagem, uso["texto"], job))
        custo, pedidos = custo + custo_do_pedido(modelo, uso), 2
    return {**uso, "pedidos": pedidos, "recusada_na_primeira": recusada_na_primeira, "custo_usd": custo, "segundos": round(time.time() - inicio, 2)}


def modelos_com_chave(modelos):
    return [modelo for modelo in modelos if os.environ.get(modelo["chave"])]


def chamar_os_modelos(bancada, teto_usd):
    respostas, gasto = [], 0.0
    for modelo, nome, frase in itertools.product(modelos_com_chave(bancada["modelos"]), bancada["instrucoes"], bancada["frases"]):
        if gasto >= teto_usd:
            print(f"Teto de US$ {teto_usd} atingido: parei.")
            break
        cartao = cartao_com_a_repeticao_do_motor(modelo, os.environ[modelo["chave"]], bancada["instrucoes"][nome], bancada["jobs"][frase["id"]])
        gasto += cartao["custo_usd"]
        respostas.append({"frase": frase["id"], "instrucao": nome, "modelo": modelo["id"], "origem": modelo["nome"], **cartao})
    return respostas, gasto


def montar_a_bancada():
    tabela = ler("modelos.json")
    frases = ler("frases.json")["frases"]
    jobs = {frase["id"]: trabalho_da_frase(frase["linha"]) for frase in frases}
    return {
        "modelos": tabela["modelos"],
        "cambio": tabela["cambio_brl_por_usd"],
        "frases": frases,
        "jobs": jobs,
        "mensagens": {identificador: motor._build_message(job) for identificador, job in jobs.items()},
        "instrucoes": {nome: caminho.read_text(encoding="utf-8") for nome, caminho in INSTRUCOES.items()},
        "fixas": ler("respostas_fixas.json")["respostas"],
    }


def saida_media_das_fixas_aceitas(bancada, contar, nome):
    return media([
        contar(resposta["texto"])
        for resposta in bancada["fixas"]
        if resposta["instrucao"] == nome and o_motor_aceita(resposta["texto"], bancada["jobs"][resposta["frase"]])
    ])


def medir_os_tokens(bancada, contar):
    return {
        "instrucao": {nome: contar(texto) for nome, texto in bancada["instrucoes"].items()},
        "mensagem_media": media([contar(mensagem) for mensagem in bancada["mensagens"].values()]),
        "saida_media": {nome: saida_media_das_fixas_aceitas(bancada, contar, nome) for nome in bancada["instrucoes"]},
        "minimo_do_cache": MINIMO_DO_CACHE,
    }


def medidas_da_instrucao(tokens, nome):
    return {"instrucao": tokens["instrucao"][nome], "mensagem": tokens["mensagem_media"], "saida": tokens["saida_media"][nome]}


def conta_do_modelo(modelo, tokens):
    linha = {
        "id": modelo["id"],
        "nome": modelo["nome"],
        "base": bool(modelo.get("base")),
        "nota": modelo.get("nota", ""),
        "chave_no_ambiente": bool(os.environ.get(modelo["chave"])),
    }
    for nome in INSTRUCOES:
        linha[nome] = conta_de_100_cartoes(modelo, medidas_da_instrucao(tokens, nome))
    return linha


def anotar_as_respostas(respostas, bancada, contar):
    for resposta in respostas:
        resposta["tokens_de_saida"] = resposta.get("saida") or contar(resposta["texto"])
        resposta["aceita_pelo_motor"] = o_motor_aceita(resposta["texto"], bancada["jobs"][resposta["frase"]])
        resposta["letra"] = hashlib.sha256((resposta["frase"] + resposta["origem"]).encode()).hexdigest()


def recusas_por_origem(respostas):
    recusas = {}
    for resposta in respostas:
        par = recusas.setdefault(resposta["origem"] + " · instrução " + resposta["instrucao"], {"respostas": 0, "recusadas": 0})
        par["respostas"] += 1
        par["recusadas"] += int(not resposta["aceita_pelo_motor"])
    return recusas


def em_dolar(valor):
    return "—" if valor is None else f"{valor:.4f}"


def imprimir(resultado):
    tokens = resultado["tokens"]
    print(resultado["suposicao"])
    print(f"Modo: {resultado['modo']} (gasto: US$ {resultado['gasto_usd']:.4f})")
    print(f"Tokens ({resultado['como_contou_os_tokens']}): instrução {tokens['instrucao']}; mensagem {tokens['mensagem_media']}; saída {tokens['saida_media']}")
    if tokens["instrucao"]["enxuta"] < MINIMO_DO_CACHE:
        print(f"ATENÇÃO: a enxuta ficou abaixo de {MINIMO_DO_CACHE} tokens e perde o cache da OpenAI e da Qwen")
    print(f"{'US$ por 100 Cartões':38} {'hoje':>9} {'hoje+cache':>11} {'enxuta':>9} {'enxuta+cache':>13}")
    for conta in resultado["contas"]:
        colunas = [conta["hoje"]["sem_cache_100"], conta["hoje"]["com_cache_100"], conta["enxuta"]["sem_cache_100"], conta["enxuta"]["com_cache_100"]]
        print(f"{conta['nome']:38} {em_dolar(colunas[0]):>9} {em_dolar(colunas[1]):>11} {em_dolar(colunas[2]):>9} {em_dolar(colunas[3]):>13}")
    for origem, par in resultado["recusas_do_motor"].items():
        print(f"Validação do motor · {origem}: {par['recusadas']} recusada(s) de {par['respostas']}")
    print(f"Página: {AQUI / 'pagina.html'}")


def argumentos():
    leitor_de_argumentos = argparse.ArgumentParser(description="Benchmark do texto do Cartão (#1045). Sem --ligar, nada é chamado.")
    leitor_de_argumentos.add_argument("--ligar", action="store_true", help="chama as APIs pagas; só com ADAPTADORES_LIGADOS = True e as chaves no ambiente")
    leitor_de_argumentos.add_argument("--teto-usd", type=float, default=1.0, help="para quando o gasto somado chegar aqui")
    return leitor_de_argumentos.parse_args()


def main():
    pedido = argumentos()
    if pedido.ligar and not ADAPTADORES_LIGADOS:
        sys.exit(DESLIGADO)
    contar, como_contou = contador()
    bancada = montar_a_bancada()
    tokens = medir_os_tokens(bancada, contar)
    respostas, gasto = chamar_os_modelos(bancada, pedido.teto_usd) if pedido.ligar else (bancada["fixas"], 0.0)
    anotar_as_respostas(respostas, bancada, contar)
    resultado = {
        "suposicao": SUPOSICAO,
        "modo": "APIs chamadas" if pedido.ligar else "nenhuma API chamada: só respostas fixas, escritas à mão",
        "gasto_usd": gasto,
        "respostas_sao_fixas": not pedido.ligar,
        "como_contou_os_tokens": como_contou,
        "cambio_brl_por_usd": bancada["cambio"],
        "tokens": tokens,
        "contas": [conta_do_modelo(modelo, tokens) for modelo in bancada["modelos"]],
        "recusas_do_motor": recusas_por_origem(respostas),
        "frases": [{**frase, "mensagem": bancada["mensagens"][frase["id"]]} for frase in bancada["frases"]],
        "respostas": respostas,
        "instrucao_enxuta": bancada["instrucoes"]["enxuta"],
    }
    (AQUI / "dados.js").write_text("window.DADOS = " + json.dumps(resultado, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    imprimir(resultado)


if __name__ == "__main__":
    main()
