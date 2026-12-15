import statistics

import bancada as mesa

POR_MILHAO = 1_000_000
CARTOES_DA_SESSAO = 100
FOLGA_DAS_REPETICOES = 1.15
SAIDA_SUPOSTA = {"en": {"hoje": 240, "enxuta": 160}, "ru": {"hoje": 300, "enxuta": 230}}
SAIDA_SUPOSTA_DO_JUIZ = 500
DE_ONDE_VEM_A_SAIDA = "suposta: 240 e 300 tokens com a instrução de hoje (#1040); 160 e 230 com a enxuta, que não escreve a linha Image nem as buscas"


def media_dos_tokens(textos, contar):
    return round(statistics.mean(contar(texto) for texto in textos))


def mensagens_do_idioma(bancada, idioma):
    return [frase["mensagem"] for frase in bancada["frases"] if frase["idioma"] == idioma]


def medir_os_tokens(bancada, contar):
    return {
        "instrucao": {idioma: {nome: contar(texto) for nome, texto in pares.items()} for idioma, pares in bancada["instrucoes"].items()},
        "mensagem": {idioma: media_dos_tokens(mensagens_do_idioma(bancada, idioma), contar) for idioma in bancada["instrucoes"]},
        "saida": SAIDA_SUPOSTA,
        "de_onde_vem_a_saida": DE_ONDE_VEM_A_SAIDA,
        "rubrica_do_juiz": contar(bancada["rubrica"]),
    }


def medidas(tokens, idioma, nome):
    return {"instrucao": tokens["instrucao"][idioma][nome], "mensagem": tokens["mensagem"][idioma], "saida": tokens["saida"][idioma][nome]}


def preco(modelo, campo):
    return modelo["entrada"] if modelo.get(campo) is None else modelo[campo]


def custo_do_uso(modelo, uso):
    cheia = uso["entrada"] - uso["do_cache"] - uso["escrita"]
    entrada = cheia * modelo["entrada"] + uso["do_cache"] * preco(modelo, "cache") + uso["escrita"] * preco(modelo, "escrita")
    return (entrada + uso["saida"] * modelo["saida"]) / POR_MILHAO


def uso_sem_cache(tamanhos):
    return {"entrada": tamanhos["instrucao"] + tamanhos["mensagem"], "do_cache": 0, "escrita": 0, "saida": tamanhos["saida"]}


def a_instrucao_entra_no_cache(modelo, tamanhos):
    if modelo["cache"] is None:
        return False
    return tamanhos["instrucao"] >= modelo["minimo_do_cache"]


def cartao_com_cache(modelo, tamanhos):
    if not a_instrucao_entra_no_cache(modelo, tamanhos):
        return None
    frio = {**uso_sem_cache(tamanhos), "escrita": tamanhos["instrucao"] if modelo["escrita"] is not None else 0}
    quente = {**uso_sem_cache(tamanhos), "do_cache": tamanhos["instrucao"]}
    return (custo_do_uso(modelo, frio) + (CARTOES_DA_SESSAO - 1) * custo_do_uso(modelo, quente)) / CARTOES_DA_SESSAO


def projecao(modelo, tamanhos):
    return {"sem_cache": custo_do_uso(modelo, uso_sem_cache(tamanhos)), "com_cache": cartao_com_cache(modelo, tamanhos)}


def projecoes(bancada, tokens, config):
    modelo, nome = config
    return {idioma: projecao(modelo, medidas(tokens, idioma, nome)) for idioma in bancada["instrucoes"]}


def frases_do_idioma(bancada, idioma):
    return sum(1 for frase in bancada["frases"] if frase["idioma"] == idioma)


def previsto_dos_cartoes(bancada, tokens):
    total = 0.0
    for config in mesa.configuracoes(bancada):
        por_idioma = projecoes(bancada, tokens, config)
        total += sum(frases_do_idioma(bancada, idioma) * por_idioma[idioma]["sem_cache"] for idioma in por_idioma)
    return total * FOLGA_DAS_REPETICOES


def uso_suposto_do_juiz(juiz, tokens):
    medido = juiz.get("medido_por_par")
    if medido:
        return {"entrada": medido["entrada"], "do_cache": medido["do_cache"], "escrita": 0, "saida": medido["saida"]}
    saida_media = statistics.mean(SAIDA_SUPOSTA[idioma]["hoje"] for idioma in SAIDA_SUPOSTA)
    return {"entrada": tokens["rubrica_do_juiz"] + 2 * saida_media + 80, "do_cache": 0, "escrita": 0, "saida": SAIDA_SUPOSTA_DO_JUIZ}


def pares_previstos(bancada):
    candidatos = [mesa.chave_da_configuracao(modelo, nome) for modelo, nome in mesa.configuracoes(bancada) if mesa.chave_da_configuracao(modelo, nome) != mesa.chave_da_base(bancada)]
    pares = sum(mesa.no_escopo(bancada, config, frase) for config in candidatos for frase in bancada["frases"])
    controle = sum(mesa.controle_no_escopo(bancada, frase) for frase in bancada["frases"]) if bancada["controle"] else 0
    return (pares + controle) * (2 if bancada["dois_lados"] else 1)


def previsto_do_juiz(bancada, tokens):
    juiz = bancada["juiz"]
    pares = pares_previstos(bancada)
    um_par = custo_do_uso(juiz, uso_suposto_do_juiz(juiz, tokens))
    return {"pares": pares, "usd": pares * um_par}


def previsao_da_rodada(bancada, tokens):
    juiz = previsto_do_juiz(bancada, tokens)
    cartoes = previsto_dos_cartoes(bancada, tokens)
    return {"cartoes_usd": cartoes, "juiz_usd": juiz["usd"], "pares_do_juiz": juiz["pares"], "total_usd": cartoes + juiz["usd"]}
