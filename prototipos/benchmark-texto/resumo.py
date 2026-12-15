import hashlib
import json

import amostra
import bancada as mesa
import custo
import juiz

FINALISTAS_COM_PARES = 3
A_REPETIR_DO_IDIOMA = 3
A_REPETIR_DE_HOJE = 2
MEDIAS = ("pago_usd", "tabela_usd", "saida", "raciocinio", "segundos")


def cartoes_de(cartoes, config, idioma):
    return [cartao for cartao in cartoes if (cartao["config"], cartao["idioma"], cartao["tirada"]) == (config, idioma, 1)]


def total(cartoes, campo):
    return sum(cartao[campo] for cartao in cartoes)


def medido(cartoes):
    respondidos = [cartao for cartao in cartoes if cartao["pedidos"]]
    if not respondidos:
        return None
    medias = {campo: round(total(respondidos, campo) / len(respondidos), 6) for campo in MEDIAS}
    return {
        "cartoes": len(cartoes),
        "pedidos": total(respondidos, "pedidos"),
        "recusadas_na_primeira": total(respondidos, "recusada_na_primeira"),
        "sem_cartao": len([cartao for cartao in cartoes if cartao["falha"]]),
        "sem_resposta": len(cartoes) - len(respondidos),
        "lido_do_cache": round(total(respondidos, "do_cache") / max(1, total(respondidos, "entrada")), 4),
        **medias,
    }


def medido_antes(bancada, chave, idioma, cartoes):
    anterior = (bancada["guardados"]["medido"].get(chave) or {}).get(idioma)
    return anterior if anterior and anterior["cartoes"] == len(cartoes) else None


def medido_no_idioma(bancada, cartoes, chave, idioma):
    daqui = cartoes_de(cartoes, chave, idioma)
    if daqui and all(cartao.get("da_rodada_anterior") for cartao in daqui):
        return medido_antes(bancada, chave, idioma, daqui)
    return medido(daqui)


def linha_da_configuracao(bancada, config, medicoes):
    modelo, nome = config
    chave = mesa.chave_da_configuracao(modelo, nome)
    return {
        "chave": chave,
        "modelo": modelo["id"],
        "nome": modelo["nome"],
        "instrucao": nome,
        "base": chave == mesa.chave_da_base(bancada),
        "substituto": bool(modelo.get("substituto")),
        "nota": modelo["nota"],
        "projecao": custo.projecoes(bancada, medicoes["tokens"], config),
        "medido": {idioma: medido_no_idioma(bancada, medicoes["cartoes"], chave, idioma) for idioma in mesa.IDIOMAS},
        "placar": {idioma: medicoes["placares"].get((chave, idioma)) for idioma in mesa.IDIOMAS},
    }


def custo_no_idioma(linha, idioma):
    return linha["medido"][idioma]["pago_usd"]


def passou_no_juiz(linha, idioma):
    placar = linha["placar"][idioma]
    return bool(placar) and placar["passou"]


def finalistas(linhas, idioma):
    passaram = [linha for linha in linhas if passou_no_juiz(linha, idioma)]
    return [linha["chave"] for linha in sorted(passaram, key=lambda linha: custo_no_idioma(linha, idioma))]


def substituto(linhas, idioma):
    oficiais = [linha for linha in linhas if linha["substituto"] and linha["medido"][idioma]]
    if not oficiais:
        return None
    return min(oficiais, key=lambda linha: custo_no_idioma(linha, idioma))["chave"]


def indice_dos_aceitos(cartoes):
    return {(cartao["config"], cartao["frase"], cartao["tirada"]): indice for indice, cartao in enumerate(cartoes) if not cartao["falha"]}


def par_do_dono(cartoes, aceitos, origem, visto):
    frase, rodada = visto
    lado = "esquerdo" if mesa.sorte("dono", origem["config"], frase["id"]) < 0.5 else "direito"
    do_candidato = aceitos[(origem["config"], frase["id"], origem["tirada"])]
    da_base = aceitos[(origem["base"], frase["id"], 1)]
    esquerdo, direito = (do_candidato, da_base) if lado == "esquerdo" else (da_base, do_candidato)
    return {
        "id": f"{origem['tipo']}|{origem['config']}|{frase['id']}|{assinatura([cartoes[esquerdo]['texto'], cartoes[direito]['texto']])[:8]}",
        "tipo": origem["tipo"],
        "idioma": frase["idioma"],
        "config": origem["config"],
        "frase": frase["id"],
        "esquerdo": esquerdo,
        "direito": direito,
        "candidato": lado,
        "rodada": rodada,
        "ordem": mesa.sorte("ordem", origem["config"], frase["id"]),
    }


def com_os_dois_cartoes(bancada, aceitos, origem, idioma):
    tem = lambda frase, config, tirada: (config, frase["id"], tirada) in aceitos
    return [frase for frase in mesa.frases_de(bancada, idioma) if tem(frase, origem["config"], origem["tirada"]) and tem(frase, origem["base"], 1)]


def pares_do_finalista(bancada, cartoes, config, idioma):
    aceitos = indice_dos_aceitos(cartoes)
    origem = {"tipo": "finalista", "config": config, "tirada": 1, "base": mesa.chave_da_base(bancada)}
    frases = mesa.sorteadas(com_os_dois_cartoes(bancada, aceitos, origem, idioma), mesa.PARES_POR_IDIOMA, ("dono", config))
    return [par_do_dono(cartoes, aceitos, origem, visto) for visto in zip(frases, range(len(frases)))]


def pares_de_controle(bancada, cartoes, idioma):
    aceitos = indice_dos_aceitos(cartoes)
    base = mesa.chave_da_base(bancada)
    origem = {"tipo": "controle", "config": base, "tirada": mesa.TIRADA_DO_CONTROLE, "base": base}
    escolhidas = mesa.frases_do_controle(bancada)
    frases = [frase for frase in com_os_dois_cartoes(bancada, aceitos, origem, idioma) if frase["id"] in escolhidas]
    salto = max(1, mesa.PARES_POR_IDIOMA // max(1, len(frases)))
    return [par_do_dono(cartoes, aceitos, origem, visto) for visto in zip(frases, range(0, mesa.PARES_POR_IDIOMA, salto))]


def quem_o_dono_julga(bancada, por_idioma):
    if bancada["finalistas"]:
        return {idioma: list(bancada["finalistas"]) for idioma in mesa.IDIOMAS}
    return {idioma: configs[:FINALISTAS_COM_PARES] for idioma, configs in por_idioma.items()}


def pares_do_dono(bancada, cartoes, para_o_dono):
    pares = [par for idioma in mesa.IDIOMAS for par in pares_de_controle(bancada, cartoes, idioma)]
    for idioma, configs in para_o_dono.items():
        for config in configs:
            pares += pares_do_finalista(bancada, cartoes, config, idioma)
    return pares


def frase_da_pagina(frase):
    return {campo: frase.get(campo) for campo in ("id", "idioma", "classe", "termo", "termo_enviado", "frase", "contexto", "mensagem")}


def cartao_da_pagina(cartao):
    return {campo: cartao[campo] for campo in ("frase", "config", "tirada", "texto", "falha", "recusada_na_primeira", "pedidos", "pago_usd", "fim", "provedor")}


def assinatura(conteudo):
    return hashlib.sha256(json.dumps(conteudo, ensure_ascii=False, sort_keys=True).encode("utf-8")).hexdigest()[:16]


def fora_do_pareo(placar):
    if placar["abaixo_do_controle"] is None:
        return placar["fora_do_alcance"]
    return placar["abaixo_do_controle"]


def erra_o_idioma_mais_que_o_de_hoje(placar):
    da_base = [erro for erro in placar["erros_da_base"] if erro["erro"] == "idioma"]
    return len(placar["erros_de_idioma"]) > len(da_base)


def ainda_no_pareo(linha, idioma):
    placar = linha["placar"][idioma]
    medido = bool(placar) and not linha["base"] and placar["completo"]
    return medido and not fora_do_pareo(placar) and not erra_o_idioma_mais_que_o_de_hoje(placar)


def a_repetir(linhas, idioma):
    no_pareo = sorted((linha for linha in linhas if ainda_no_pareo(linha, idioma)), key=lambda linha: custo_no_idioma(linha, idioma))
    de_hoje = [linha for linha in no_pareo if linha["instrucao"] == "hoje"]
    escolhidas = no_pareo[:A_REPETIR_DO_IDIOMA] + de_hoje[:A_REPETIR_DE_HOJE]
    return list(dict.fromkeys(linha["chave"] for linha in escolhidas))


def melhores(linhas, idioma, por_idioma):
    passaram = por_idioma[idioma]
    de_hoje = [chave for chave in passaram if chave.endswith("|hoje")]
    return {"qualquer_instrucao": passaram[0] if passaram else None, "instrucao_de_hoje": de_hoje[0] if de_hoje else None}


def leitura_dos_idiomas(linhas, medicoes, por_idioma):
    return {
        "finalistas": por_idioma,
        "melhores": {idioma: melhores(linhas, idioma, por_idioma) for idioma in mesa.IDIOMAS},
        "controle": {idioma: medicoes["placares"].get((mesa.CONTROLE, idioma)) for idioma in mesa.IDIOMAS},
        "a_repetir": {idioma: a_repetir(linhas, idioma) for idioma in mesa.IDIOMAS},
        "substituto": {idioma: substituto(linhas, idioma) for idioma in mesa.IDIOMAS},
    }


def repetidas(bancada):
    return sorted(f"{config}@{idioma}" for (config, idioma), tiradas in bancada["repetir"].items() if tiradas > 1)


def montar(bancada, medicoes):
    linhas = [linha_da_configuracao(bancada, config, medicoes) for config in mesa.configuracoes(bancada)]
    por_idioma = {idioma: finalistas(linhas, idioma) for idioma in mesa.IDIOMAS}
    para_o_dono = quem_o_dono_julga(bancada, por_idioma)
    pares = pares_do_dono(bancada, medicoes["cartoes"], para_o_dono)
    return {
        "tokens": medicoes["tokens"],
        "previsao": custo.previsao_da_rodada(bancada, medicoes["tokens"]),
        "cambio_brl_por_usd": bancada["cambio"],
        "juiz": {"nome": bancada["juiz"]["nome"], "modelo_na_api": bancada["juiz"]["modelo_na_api"], "nota": bancada["juiz"]["nota"]},
        "configuracoes": linhas,
        **leitura_dos_idiomas(linhas, medicoes, por_idioma),
        "repetidas": repetidas(bancada),
        "frases": [frase_da_pagina(frase) for frase in bancada["frases"]],
        "cartoes": [cartao_da_pagina(cartao) for cartao in medicoes["cartoes"]],
        "vereditos": medicoes["vereditos"],
        "firmeza_dos_lados": juiz.firmeza_dos_lados(medicoes["vereditos"]),
        "dois_lados": bancada["dois_lados"],
        "amostra": {idioma: len([frase for frase in mesa.frases_de(bancada, idioma) if mesa.controle_no_escopo(bancada, frase)]) for idioma in mesa.IDIOMAS},
        "para_o_dono": para_o_dono,
        "pares": pares,
        **amostra.montar(bancada, pares, medicoes["vereditos"]),
        "assinatura": assinatura(pares),
    }
