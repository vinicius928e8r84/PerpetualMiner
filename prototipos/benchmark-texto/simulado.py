import hashlib
import json
import re

import bancada as mesa

AVISO = "SIMULADO: nenhum modelo foi chamado. Os Cartões são moldes sem tradução, e os votos do juiz forte e as recusas da validação foram sorteados; só os tokens da instrução e da mensagem e os preços são de verdade."
RECUSA_NA_PRIMEIRA = 0.08
RECUSA_NA_SEGUNDA = 0.25
CARTAO_RUSSO_INVALIDO = 0.03
CANDIDATO_PERDE = 0.12
CANDIDATO_GANHA = 0.15
ERRO_GRAVE = 0.012
LINHAS_DA_FOTO = "Image: None\nGoogle Image Search Queries:\n1. [simulado]\n2. [simulado]\n3. [simulado]\n4. [simulado]\n\n"


def variante(*partes):
    return hashlib.sha256(json.dumps(partes, ensure_ascii=False).encode("utf-8")).hexdigest()[:4]


def janelas(palavras, tamanho):
    return [" ".join(palavras[inicio:inicio + tamanho]) for inicio in range(len(palavras) - tamanho + 1)]


def trecho_do_termo(frase, termo):
    palavras = frase.split()
    tamanho = len(termo.split())
    candidatos = [re.sub(r"^[^\w']+|[^\w']+$", "", janela) for janela in janelas(palavras, tamanho)]
    return next((candidato for candidato in candidatos if mesa.motor._is_form_of_expression(candidato, termo)), None)


def frente_com_o_termo(frase):
    trecho = trecho_do_termo(frase["frase"], frase["termo_enviado"])
    return frase["frase"].replace(trecho, f"*{trecho}*", 1) if trecho else frase["frase"]


def linhas_de_estudo(marca):
    return f"Pronunciation: [simulado]\n\nLiteral: [molde {marca}: sem tradução]\n\nNatural: [molde {marca}: sem tradução]\n\nGist: [simulado]\n\n"


def cartao_do_ingles(frase, marca, pedido):
    frente = frase["frase"] if pedido["recusar"] else frente_com_o_termo(frase)
    verso = "[outra palavra]" if pedido["recusar"] else frase["termo_enviado"]
    foto = LINHAS_DA_FOTO if pedido["nome_da_instrucao"] == "hoje" else ""
    cabeca = f"Anki Card\nSource Context: {frase.get('contexto', 'None')}\n\nFront: {frente}\n\nBack: {verso} – /simulado/\n\n"
    return cabeca + linhas_de_estudo(marca) + foto + f"Alignment:\n1 | {frase['termo_enviado']} | [simulado]\n"


def cartao_do_russo(frase, marca, pedido):
    if pedido["recusar"]:
        return "I cannot assist with this phrase."
    foto = LINHAS_DA_FOTO if pedido["nome_da_instrucao"] == "hoje" else ""
    cabeca = f"Anki Card\nFront\n{frase['frase']}\n\nBack\n"
    return cabeca + linhas_de_estudo(marca) + foto + "Alignment:\n1 | [simulado] | [simulado]\n"


MOLDES = {"en": cartao_do_ingles, "ru": cartao_do_russo}
CHANCE_DE_RECUSA = {("en", 1): RECUSA_NA_PRIMEIRA, ("en", 2): RECUSA_NA_SEGUNDA, ("ru", 1): CARTAO_RUSSO_INVALIDO}


def texto_do_cartao(modelo, pedido):
    frase = pedido["frase"]
    semente = (modelo["id"], pedido["nome_da_instrucao"], frase["id"], pedido["tirada"])
    chance = CHANCE_DE_RECUSA[(frase["idioma"], pedido["tentativa"])]
    recusar = mesa.sorte("recusa", pedido["tentativa"], *semente) < chance
    return MOLDES[frase["idioma"]](frase, variante(*semente), {**pedido, "recusar": recusar})


def erro_sorteado(semente, lado):
    tirada = mesa.sorte("erro", lado, *semente)
    if tirada >= ERRO_GRAVE:
        return None
    return "idioma" if tirada < ERRO_GRAVE / 2 else "sentido"


def texto_do_veredito(modelo, pedido):
    semente = (pedido["config"], pedido["frase"]["id"], pedido.get("tirada", 1))
    tirada = mesa.sorte("voto", *semente)
    outro = "direito" if pedido["lado_do_candidato"] == "esquerdo" else "esquerdo"
    melhor = outro if tirada < CANDIDATO_PERDE else "iguais"
    if tirada > 1 - CANDIDATO_GANHA:
        melhor = pedido["lado_do_candidato"]
    erros = {"erro_" + pedido["lado_do_candidato"]: erro_sorteado(semente, "candidato"), "erro_" + outro: None}
    return json.dumps({"melhor": melhor, **erros, "trecho": "", "motivo": "sorteado"}, ensure_ascii=False)


TEXTOS = {"cartao": texto_do_cartao, "juiz": texto_do_veredito}


class Simulador:
    def __init__(self, contar):
        self.contar = contar

    def pedir(self, modelo, pedido):
        texto = TEXTOS[pedido["tipo"]](modelo, pedido)
        entrada = self.contar(pedido["instrucao"]) + self.contar(pedido["mensagem"])
        medido = modelo.get("medido_por_par") if pedido["tipo"] == "juiz" else None
        if medido:
            return {"texto": texto, "entrada": medido["entrada"], "do_cache": medido["do_cache"], "escrita": 0, "saida": medido["saida"], "raciocinio": medido["saida"] - self.contar(texto), "cobrado_usd": None, "fim": "stop", "provedor": "simulado", "segundos": 0.0}
        return {"texto": texto, "entrada": entrada, "do_cache": 0, "escrita": 0, "saida": self.contar(texto), "raciocinio": 0, "cobrado_usd": None, "fim": "stop", "provedor": "simulado", "segundos": 0.0}

    def gasto_da_chave(self):
        return None
