import json
import math
import re

import bancada as mesa
import rodada as passos
from rede import ErroDaRede

PERGUNTAS_POR_PAR = 2
Z_95 = 1.96

LIMITE_PARA_PASSAR = 0.8
LADOS = ("esquerdo", "direito")
VOTOS = ("esquerdo", "iguais", "direito")
ERROS = (None, "sentido", "idioma")
LINHA_DA_FOTO = re.compile(r"^\s*(?:Image:|Google Image Search Queries|\d+\.\s)", re.IGNORECASE)
NOME_EM_INGLES = {"en": "English", "ru": "Russian"}
NAO_CONTA = ("sem_base", "sem_veredito")


def so_o_que_se_estuda(texto):
    linhas = [linha for linha in texto.splitlines() if not LINHA_DA_FOTO.match(linha)]
    return re.sub(r"\n{3,}", "\n\n", "\n".join(linhas)).strip()


def lado_do_candidato(config, frase, tirada):
    semente = ("lado", config, frase["id"]) if tirada == 1 else ("lado", config, frase["id"], tirada)
    return LADOS[int(mesa.sorte(*semente) < 0.5)]


def mensagem_do_juiz(frase, esquerdo, direito):
    cabeca = [f"Language: {NOME_EM_INGLES[frase['idioma']]}", f"Phrase: {frase['frase']}"]
    if frase["termo_enviado"]:
        cabeca.append(f"Target: {frase['termo_enviado']}")
    if frase.get("contexto"):
        cabeca.append(f"Context: {frase['contexto']}")
    cartoes = f"LEFT CARD\n<<<\n{so_o_que_se_estuda(esquerdo)}\n>>>\n\nRIGHT CARD\n<<<\n{so_o_que_se_estuda(direito)}\n>>>"
    return "\n".join(cabeca) + "\n\n" + cartoes


def objeto_da_resposta(texto):
    achado = re.search(r"\{.*\}", texto or "", re.DOTALL)
    try:
        return json.loads(achado.group(0)) if achado else None
    except json.JSONDecodeError:
        return None


def voto_valido(voto):
    if not isinstance(voto, dict) or voto.get("melhor") not in VOTOS:
        return False
    return all(voto.get("erro_" + lado) in ERROS for lado in LADOS)


def resultado_do_voto(voto, lado):
    if voto["erro_" + lado]:
        return "perdeu"
    if voto["melhor"] == "iguais":
        return "empatou"
    return "ganhou" if voto["melhor"] == lado else "perdeu"


def comum_do_par(par, pago_usd):
    return {"frase": par["frase"]["id"], "idioma": par["frase"]["idioma"], "config": par["config"], "tirada": par["tirada"], "lado": par["lado"], "pago_usd": pago_usd}


def veredito(par, voto, pago_usd):
    comum = comum_do_par(par, pago_usd)
    if not voto_valido(voto):
        return {**comum, "resultado": "sem_veredito", "erro": None, "erro_da_base": None, "trecho": "", "motivo": ""}
    outro = LADOS[1 - LADOS.index(par["lado"])]
    return {
        **comum,
        "resultado": resultado_do_voto(voto, par["lado"]),
        "voto": voto["melhor"],
        "erro": voto["erro_" + par["lado"]],
        "erro_da_base": voto["erro_" + outro],
        "trecho": str(voto.get("trecho") or "")[:200],
        "motivo": str(voto.get("motivo") or "")[:300],
    }


def sem_chamar(par, resultado):
    return {**comum_do_par(par, 0.0), "resultado": resultado, "erro": None, "erro_da_base": None, "trecho": "", "motivo": ""}


def outro_lado(lado):
    return LADOS[1 - LADOS.index(lado)]


def pedido_do_juiz(rodada, par, lado, de_novo):
    esquerdo, direito = (par["do_candidato"], par["da_base"]) if lado == "esquerdo" else (par["da_base"], par["do_candidato"])
    mensagem = mensagem_do_juiz(par["frase"], esquerdo, direito)
    return {"tipo": "juiz", "instrucao": rodada.bancada["rubrica"], "mensagem": mensagem, "temperature": 0, "json": True, "frase": par["frase"], "config": par["config"], "tirada": par["tirada"], "de_novo": de_novo, "lado_do_candidato": lado}


def perguntar(rodada, par, lado):
    pago, voto = 0.0, None
    for de_novo in range(PERGUNTAS_POR_PAR):
        try:
            uso = rodada.chamar(rodada.bancada["juiz"], pedido_do_juiz(rodada, par, lado, de_novo))
        except ErroDaRede:
            return {**veredito({**par, "lado": lado}, None, round(pago, 6)), "perguntas": de_novo}
        pago += uso["pago_usd"]
        voto = objeto_da_resposta(uso["texto"])
        if voto_valido(voto):
            break
    return {**veredito({**par, "lado": lado}, voto, round(pago, 6)), "perguntas": de_novo + 1}


PONTOS = {"ganhou": 1, "empatou": 0, "perdeu": -1}
PELO_SINAL_DA_SOMA = {1: "ganhou", 0: "empatou", -1: "perdeu"}
CAMPOS_DE_UM_LADO = ("lado", "resultado", "voto", "erro", "erro_da_base", "trecho", "motivo")


def visto_nos_dois_lados(primeiro, segundo, campo):
    return primeiro[campo] if primeiro[campo] and segundo[campo] else None


def resultado_dos_dois_lados(vistos, erro_confirmado):
    if erro_confirmado:
        return "perdeu"
    soma = sum(PONTOS[visto["resultado"]] for visto in vistos)
    return PELO_SINAL_DA_SOMA[(soma > 0) - (soma < 0)]


def lado_que_explica(vistos):
    return next((visto for visto in vistos if visto["erro"] or visto["erro_da_base"]), vistos[0])


def erros_de_um_lado_so(vistos, confirmado, campo="erro"):
    return [] if confirmado else [visto[campo] for visto in vistos if visto[campo]]


def contas_dos_dois_lados(primeiro, segundo):
    return {
        "lados": [{campo: visto.get(campo) for campo in CAMPOS_DE_UM_LADO} for visto in (primeiro, segundo)],
        "pago_usd": round(primeiro["pago_usd"] + segundo["pago_usd"], 6),
        "perguntas": primeiro["perguntas"] + segundo["perguntas"],
    }


def juntar_os_lados(primeiro, segundo):
    vistos = [visto for visto in (primeiro, segundo) if visto["resultado"] in PONTOS]
    comum = contas_dos_dois_lados(primeiro, segundo)
    if len(vistos) < 2:
        return {**(vistos[0] if vistos else primeiro), **comum, "um_lado_so": True}
    confirmado = visto_nos_dois_lados(primeiro, segundo, "erro")
    explica = lado_que_explica(vistos)
    da_base = visto_nos_dois_lados(primeiro, segundo, "erro_da_base")
    return {
        **primeiro, **comum,
        "resultado": resultado_dos_dois_lados(vistos, confirmado),
        "erro": confirmado,
        "erro_da_base": da_base,
        "erro_em_um_lado": erros_de_um_lado_so(vistos, confirmado),
        "erro_da_base_em_um_lado": erros_de_um_lado_so(vistos, da_base, "erro_da_base"),
        "trecho": explica["trecho"],
        "motivo": explica["motivo"],
    }


def julgar_um(rodada, par):
    if par["da_base"] is None:
        return sem_chamar(par, "sem_base")
    if par["do_candidato"] is None:
        return sem_chamar(par, "sem_cartao")
    primeiro = perguntar(rodada, par, par["lado"])
    if not rodada.bancada.get("dois_lados"):
        return primeiro
    return juntar_os_lados(primeiro, perguntar(rodada, par, outro_lado(par["lado"])))


def textos_aceitos(cartoes):
    return {(cartao["config"], cartao["frase"], cartao["tirada"]): cartao["texto"] for cartao in cartoes if not cartao["falha"]}


def par_do_juiz(config, frase, tirada, textos_do_par):
    do_candidato, da_base = textos_do_par
    return {"config": config, "frase": frase, "tirada": tirada, "lado": lado_do_candidato(config, frase, tirada), "do_candidato": do_candidato, "da_base": da_base}


def pares_de_controle(bancada, aceitos, escritos):
    base, tirada = mesa.chave_da_base(bancada), mesa.TIRADA_DO_CONTROLE
    ordem = mesa.ordem_da_amostra(bancada)
    return [
        par_do_juiz(mesa.CONTROLE, frase, tirada, (aceitos.get((base, frase["id"], tirada)), aceitos.get((base, frase["id"], 1))))
        for frase in sorted(bancada["frases"], key=lambda frase: (ordem[frase["id"]], frase["id"]))
        if (base, frase["id"], tirada) in escritos and mesa.controle_no_escopo(bancada, frase)
    ]


def pares_do_juiz(bancada, cartoes):
    aceitos = textos_aceitos(cartoes)
    base = mesa.chave_da_base(bancada)
    escritos = {(cartao["config"], cartao["frase"], cartao["tirada"]) for cartao in cartoes}
    frase_de = {frase["id"]: frase for frase in bancada["frases"]}
    ordem = mesa.ordem_da_amostra(bancada)
    no_escopo = [(config, frase, tirada) for config, frase, tirada in escritos if config != base and mesa.no_escopo(bancada, config, frase_de[frase])]
    candidatos = sorted(no_escopo, key=lambda alvo: (ordem[alvo[1]], alvo))
    pares = [par_do_juiz(config, frase_de[frase], tirada, (aceitos.get((config, frase, tirada)), aceitos.get((base, frase, tirada)))) for config, frase, tirada in candidatos]
    return pares + pares_de_controle(bancada, aceitos, escritos)


def julgar(rodada, cartoes, avisar):
    grupos = passos.em_grupos(pares_do_juiz(rodada.bancada, cartoes), lambda par: (par["config"], par["tirada"]))
    return passos.fazer_em_paralelo(rodada, grupos, julgar_um, avisar)


def julgado_nos_dois_lados(visto):
    return len(visto.get("lados") or []) == 2 and not visto.get("um_lado_so")


def lado_da_tela_repetido(um, outro):
    return um["voto"] if um["voto"] == outro["voto"] and um["voto"] in LADOS else None


def firmeza_dos_lados(vereditos):
    dos_dois = [visto["lados"] for visto in vereditos if julgado_nos_dois_lados(visto)]
    repetidos = [lado_da_tela_repetido(um, outro) for um, outro in dos_dois]
    return {
        "pares": len(dos_dois),
        "mesmo_resultado": len([um for um, outro in dos_dois if um["resultado"] == outro["resultado"]]),
        "votou_no_mesmo_lado": len(dos_dois) - repetidos.count(None),
        "no_esquerdo": repetidos.count("esquerdo"),
    }


def placar_vazio():
    return {"pares": 0, "ganhou": 0, "empatou": 0, "perdeu": 0, "sem_cartao": 0, "sem_base": 0, "sem_veredito": 0, "erros_de_idioma": [], "erros_de_sentido": [], "erros_da_base": [], "numa_ordem_so": {"candidato": 0, "base": 0}, "por_tirada": {}}


def somar_ao_placar(placar, visto):
    placar[visto["resultado"]] += 1
    conta = visto["resultado"] not in NAO_CONTA
    placar["pares"] += int(conta)
    tirada = placar["por_tirada"].setdefault(str(visto["tirada"]), {"pares": 0, "nao_perdeu": 0})
    tirada["pares"] += int(conta)
    tirada["nao_perdeu"] += int(visto["resultado"] in ("ganhou", "empatou"))
    if visto["erro"]:
        placar["erros_de_" + visto["erro"]].append({"frase": visto["frase"], "tirada": visto["tirada"], "trecho": visto["trecho"], "motivo": visto["motivo"]})
    if visto.get("erro_da_base"):
        placar["erros_da_base"].append({"frase": visto["frase"], "tirada": visto["tirada"], "erro": visto["erro_da_base"], "trecho": visto["trecho"], "motivo": visto["motivo"]})
    placar["numa_ordem_so"]["candidato"] += int(bool(visto.get("erro_em_um_lado")))
    placar["numa_ordem_so"]["base"] += int(bool(visto.get("erro_da_base_em_um_lado")))


def intervalo_de_wilson(acertos, total):
    if not total:
        return None
    parte = acertos / total
    meio = Z_95 ** 2 / (2 * total)
    centro = (parte + meio) / (1 + Z_95 ** 2 / total)
    folga = Z_95 * math.sqrt(parte * (1 - parte) / total + Z_95 ** 2 / (4 * total ** 2)) / (1 + Z_95 ** 2 / total)
    return [round(max(0.0, centro - folga), 4), round(min(1.0, centro + folga), 4)]


def acima_do_limite(placar):
    if not placar["completo"]:
        return False
    return (placar["nao_perdeu"] or 0) >= LIMITE_PARA_PASSAR


def fechar_o_placar(placar, esperados):
    nao_perdeu = placar["ganhou"] + placar["empatou"]
    placar["nao_perdeu"] = round(nao_perdeu / placar["pares"], 4) if placar["pares"] else None
    placar["intervalo"] = intervalo_de_wilson(nao_perdeu, placar["pares"])
    placar["tiradas"] = len(placar["por_tirada"])
    placar["completo"] = placar["pares"] + placar["sem_base"] == esperados
    placar["erros_graves"] = len(placar["erros_de_idioma"]) + len(placar["erros_de_sentido"])
    placar["erros_graves_da_base"] = len(placar["erros_da_base"])
    placar["acima_do_limite"] = acima_do_limite(placar)
    placar["passou"] = placar["acima_do_limite"] and placar["erros_graves"] <= placar["erros_graves_da_base"]
    placar["passou_pela_letra"] = placar["acima_do_limite"] and placar["erros_graves"] == 0
    placar["fora_do_alcance"] = bool(placar["intervalo"]) and placar["intervalo"][1] < LIMITE_PARA_PASSAR
    return placar


def esperados_por_placar(bancada, cartoes):
    base = mesa.chave_da_base(bancada)
    esperados = {}
    frase_de = {frase["id"]: frase for frase in bancada["frases"]}
    for cartao in cartoes:
        config = mesa.CONTROLE if cartao["config"] == base and cartao["tirada"] == mesa.TIRADA_DO_CONTROLE else cartao["config"]
        frase = frase_de[cartao["frase"]]
        no_escopo = mesa.controle_no_escopo(bancada, frase) if config == mesa.CONTROLE else mesa.no_escopo(bancada, config, frase)
        if config != base and no_escopo:
            esperados[(config, cartao["idioma"])] = esperados.get((config, cartao["idioma"]), 0) + 1
    return esperados


def contra_o_controle(placar, controle):
    medido = controle and controle["nao_perdeu"] is not None and placar["intervalo"]
    placar["controle_nao_perdeu"] = controle["nao_perdeu"] if medido else None
    placar["abaixo_do_controle"] = placar["intervalo"][1] < controle["nao_perdeu"] if medido else None
    return placar


def placares(bancada, vereditos, cartoes):
    abertos = {}
    for visto in vereditos:
        somar_ao_placar(abertos.setdefault((visto["config"], visto["idioma"]), placar_vazio()), visto)
    esperados = esperados_por_placar(bancada, cartoes)
    fechados = {chave: fechar_o_placar(placar, esperados.get(chave, 0)) for chave, placar in abertos.items()}
    return {(config, idioma): contra_o_controle(placar, fechados.get((mesa.CONTROLE, idioma))) for (config, idioma), placar in fechados.items()}
