import json
import re

import bancada as mesa
from rede import ErroDaRede
from rodada import TetoAtingido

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


def lado_do_candidato(config, frase):
    return LADOS[int(mesa.sorte("lado", config, frase["id"]) < 0.5)]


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


def veredito(par, voto, pago_usd):
    comum = {"frase": par["frase"]["id"], "idioma": par["frase"]["idioma"], "config": par["config"], "lado": par["lado"], "pago_usd": pago_usd}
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
    return {"frase": par["frase"]["id"], "idioma": par["frase"]["idioma"], "config": par["config"], "lado": par["lado"], "pago_usd": 0.0, "resultado": resultado, "erro": None, "erro_da_base": None, "trecho": "", "motivo": ""}


def julgar_um(rodada, par):
    if par["da_base"] is None:
        return sem_chamar(par, "sem_base")
    if par["do_candidato"] is None:
        return sem_chamar(par, "sem_cartao")
    esquerdo, direito = (par["do_candidato"], par["da_base"]) if par["lado"] == "esquerdo" else (par["da_base"], par["do_candidato"])
    pedido = {"tipo": "juiz", "instrucao": rodada.bancada["rubrica"], "mensagem": mensagem_do_juiz(par["frase"], esquerdo, direito), "temperature": 0, "frase": par["frase"], "config": par["config"], "lado_do_candidato": par["lado"]}
    try:
        uso = rodada.chamar(rodada.bancada["juiz"], pedido)
    except ErroDaRede:
        return sem_chamar(par, "sem_veredito")
    return veredito(par, objeto_da_resposta(uso["texto"]), uso["pago_usd"])


def textos_aceitos(cartoes):
    return {(cartao["config"], cartao["frase"]): cartao["texto"] for cartao in cartoes if cartao["tirada"] == 1 and not cartao["falha"]}


def pares_do_juiz(bancada, cartoes):
    aceitos = textos_aceitos(cartoes)
    base = mesa.chave_da_base(bancada)
    escritos = {(cartao["config"], cartao["frase"]) for cartao in cartoes if cartao["tirada"] == 1}
    pares = []
    for modelo, nome in mesa.configuracoes(bancada):
        config = mesa.chave_da_configuracao(modelo, nome)
        pares += [
            {"config": config, "frase": frase, "lado": lado_do_candidato(config, frase), "do_candidato": aceitos.get((config, frase["id"])), "da_base": aceitos.get((base, frase["id"]))}
            for frase in bancada["frases"]
            if config != base and (config, frase["id"]) in escritos
        ]
    return pares


def julgar(rodada, cartoes, avisar):
    vereditos = []
    for par in pares_do_juiz(rodada.bancada, cartoes):
        try:
            vereditos.append(julgar_um(rodada, par))
        except TetoAtingido as parada:
            avisar(str(parada))
            break
        avisar(None)
    return vereditos


def placar_vazio():
    return {"pares": 0, "ganhou": 0, "empatou": 0, "perdeu": 0, "sem_cartao": 0, "sem_base": 0, "sem_veredito": 0, "erros_de_idioma": [], "erros_de_sentido": []}


def somar_ao_placar(placar, visto):
    placar[visto["resultado"]] += 1
    placar["pares"] += int(visto["resultado"] not in NAO_CONTA)
    if visto["erro"]:
        placar["erros_de_" + visto["erro"]].append(visto["frase"])


def fechar_o_placar(placar, frases_do_idioma):
    nao_perdeu = placar["ganhou"] + placar["empatou"]
    placar["nao_perdeu"] = round(nao_perdeu / placar["pares"], 4) if placar["pares"] else None
    placar["completo"] = placar["pares"] + placar["sem_base"] == frases_do_idioma
    acima_do_limite = placar["nao_perdeu"] is not None and placar["nao_perdeu"] >= LIMITE_PARA_PASSAR
    placar["passou"] = acima_do_limite and not placar["erros_de_idioma"] and placar["completo"]
    return placar


def placares(bancada, vereditos):
    abertos = {}
    for visto in vereditos:
        somar_ao_placar(abertos.setdefault((visto["config"], visto["idioma"]), placar_vazio()), visto)
    quantas = {idioma: len(mesa.frases_de(bancada, idioma)) for idioma in mesa.IDIOMAS}
    return {chave: fechar_o_placar(placar, quantas[chave[1]]) for chave, placar in abertos.items()}
