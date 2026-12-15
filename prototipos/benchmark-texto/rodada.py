import threading
from concurrent.futures import ThreadPoolExecutor

import bancada as mesa
import custo
import rede

CAMPOS_SOMADOS = ("entrada", "do_cache", "escrita", "saida", "raciocinio", "segundos")
PARADA_ANTES_DO_TETO = 0.9
FALHAS_ATE_SAIR = 3
PARA_TUDO = (401, 402, 403)
CHAVE_RECUSADA = "O OpenRouter recusou a chave, o crédito ou o orçamento ({erro}): parei."


class TetoAtingido(Exception):
    pass


class Caixa:
    def __init__(self, teto_usd):
        self.teto = teto_usd
        self.gasto = 0.0
        self.novo = 0.0
        self.pedidos = 0
        self.trava = threading.Lock()

    def parada(self):
        return self.teto * PARADA_ANTES_DO_TETO

    def conferir(self):
        if self.novo >= self.parada():
            raise TetoAtingido(f"Gasto novo de US$ {self.novo:.4f} chegou à parada de US$ {self.parada():.2f} (90% do teto de US$ {self.teto:.2f}): parei.")

    def pagar(self, modelo, uso):
        pela_tabela = custo.custo_do_uso(modelo, uso)
        cobrado = pela_tabela if uso["cobrado_usd"] is None else uso["cobrado_usd"]
        with self.trava:
            self.gasto += cobrado
            self.novo += 0.0 if uso.get("da_guarda") else cobrado
            self.pedidos += 1
        return {**uso, "tabela_usd": pela_tabela, "pago_usd": cobrado}


class Rodada:
    def __init__(self, bancada, pedir, caixa, paralelo=1):
        self.bancada = bancada
        self.pedir = pedir
        self.caixa = caixa
        self.paralelo = paralelo
        self.falhas = {}
        self.trava = threading.Lock()
        self.parou = None

    def anotar_a_falha(self, modelo, erro):
        if erro.codigo in PARA_TUDO:
            raise TetoAtingido(CHAVE_RECUSADA.format(erro=erro)) from None
        if erro.codigo == rede.FORA_DA_GUARDA:
            return
        with self.trava:
            anotada = self.falhas.setdefault(modelo["modelo_na_api"], {"vezes": 0, "erro": ""})
            anotada["vezes"] += 1
            anotada["erro"] = str(erro)

    def parar(self, recado):
        with self.trava:
            self.parou = self.parou or recado

    def conferir_o_modelo(self, modelo):
        anotada = self.falhas.get(modelo["modelo_na_api"])
        if anotada and anotada["vezes"] >= FALHAS_ATE_SAIR:
            raise rede.ErroDaRede(anotada["erro"])

    def chamar(self, modelo, pedido):
        if self.parou:
            raise TetoAtingido(self.parou)
        self.caixa.conferir()
        self.conferir_o_modelo(modelo)
        try:
            uso = self.pedir(modelo, pedido)
        except rede.ErroDaRede as erro:
            self.anotar_a_falha(modelo, erro)
            raise
        return self.caixa.pagar(modelo, uso)


def pedido_do_cartao(rodada, alvo, mensagem, tentativa):
    frase, nome = alvo["frase"], alvo["instrucao"]
    return {
        "tipo": "cartao",
        "instrucao": rodada.bancada["instrucoes"][frase["idioma"]][nome],
        "nome_da_instrucao": nome,
        "mensagem": mensagem,
        "frase": frase,
        "tirada": alvo["tirada"],
        "tentativa": tentativa,
    }


def cabe_repetir(frase, problema):
    return problema == "keyword_mismatch" and mesa.MOTOR[frase["idioma"]]["repete"]


def chamadas_do_cartao(rodada, alvo):
    frase = alvo["frase"]
    primeira = rodada.chamar(alvo["modelo"], pedido_do_cartao(rodada, alvo, frase["mensagem"], 1))
    if not cabe_repetir(frase, mesa.problema_do_cartao(frase, primeira["texto"])):
        return [primeira]
    de_novo = mesa.mensagem_da_repeticao(frase, primeira["texto"])
    return [primeira, rodada.chamar(alvo["modelo"], pedido_do_cartao(rodada, alvo, de_novo, 2))]


def soma(chamadas, campo):
    return round(sum(chamada[campo] for chamada in chamadas), 6)


def cartao_pronto(alvo, chamadas):
    frase = alvo["frase"]
    ultima = chamadas[-1]
    return {
        "frase": frase["id"],
        "idioma": frase["idioma"],
        "config": mesa.chave_da_configuracao(alvo["modelo"], alvo["instrucao"]),
        "tirada": alvo["tirada"],
        "texto": mesa.motor._prepare_card(ultima["texto"]) if ultima["texto"].strip() else "",
        "falha": mesa.problema_do_cartao(frase, ultima["texto"]),
        "pedidos": len(chamadas),
        "recusada_na_primeira": bool(mesa.problema_do_cartao(frase, chamadas[0]["texto"])),
        "fim": ultima["fim"],
        "provedor": ultima["provedor"],
        "tabela_usd": soma(chamadas, "tabela_usd"),
        "pago_usd": soma(chamadas, "pago_usd"),
        **{campo: soma(chamadas, campo) for campo in CAMPOS_SOMADOS},
    }


def cartao_sem_resposta(alvo, recado):
    vazia = {"texto": "", "fim": None, "provedor": None, "tabela_usd": 0.0, "pago_usd": 0.0, **{campo: 0 for campo in CAMPOS_SOMADOS}}
    return {**cartao_pronto(alvo, [vazia]), "pedidos": 0, "falha": "erro_da_rede", "recusada_na_primeira": False, "erro": recado}


def cartao_ja_escrito(rodada, alvo):
    chave = (mesa.chave_da_configuracao(alvo["modelo"], alvo["instrucao"]), alvo["frase"]["id"], alvo["tirada"])
    return rodada.bancada["guardados"]["cartoes"].get(chave)


def escrever_um(rodada, alvo):
    try:
        return cartao_ja_escrito(rodada, alvo) or cartao_pronto(alvo, chamadas_do_cartao(rodada, alvo))
    except rede.ErroDaRede as erro:
        return cartao_sem_resposta(alvo, str(erro))


def alvo(modelo, instrucao, frase, tirada):
    return {"modelo": modelo, "instrucao": instrucao, "frase": frase, "tirada": tirada}


def tiradas_do_candidato(bancada, modelo, nome, frase):
    return range(2, bancada["repetir"].get((mesa.chave_da_configuracao(modelo, nome), frase["idioma"]), 1) + 1)


def alvos_da_primeira_tirada(bancada):
    return [alvo(modelo, nome, frase, 1) for modelo, nome in mesa.configuracoes(bancada) for frase in bancada["frases"]]


def alvos_do_controle(bancada):
    base = mesa.modelo_base(bancada)
    do_dono = mesa.frases_do_controle(bancada)
    no_controle = [frase for frase in bancada["frases"] if mesa.controle_no_escopo(bancada, frase) or frase["id"] in do_dono]
    return [alvo(base, mesa.BASE[1], frase, tirada) for frase in no_controle for tirada in range(2, mesa.tiradas_da_base(bancada, frase["idioma"]) + 1)]


def alvos_repetidos(bancada, modelo, nome):
    config = mesa.chave_da_configuracao(modelo, nome)
    no_escopo = [frase for frase in bancada["frases"] if mesa.no_escopo(bancada, config, frase)]
    return [alvo(modelo, nome, frase, tirada) for frase in no_escopo for tirada in tiradas_do_candidato(bancada, modelo, nome, frase)]


def alvos_da_rodada(bancada):
    candidatos = [(modelo, nome) for modelo, nome in mesa.configuracoes(bancada) if mesa.chave_da_configuracao(modelo, nome) != mesa.chave_da_base(bancada)]
    repetidos = [um for modelo, nome in candidatos for um in alvos_repetidos(bancada, modelo, nome)]
    return alvos_da_primeira_tirada(bancada) + alvos_do_controle(bancada) + repetidos


def em_grupos(itens, chave):
    grupos = {}
    for item in itens:
        grupos.setdefault(chave(item), []).append(item)
    return list(grupos.values())


def fazer_em_paralelo(rodada, grupos, fazer_um, avisar):
    def fazer_o_grupo(grupo):
        feitos = []
        for item in grupo:
            try:
                feitos.append(fazer_um(rodada, item))
            except TetoAtingido as parada:
                rodada.parar(str(parada))
                return feitos
            avisar(None)
        return feitos

    with ThreadPoolExecutor(max_workers=max(1, rodada.paralelo)) as fila:
        resultados = list(fila.map(fazer_o_grupo, grupos))
    if rodada.parou:
        avisar(rodada.parou)
    return [feito for feitos in resultados for feito in feitos]


def escrever_os_cartoes(rodada, avisar):
    grupos = em_grupos(alvos_da_rodada(rodada.bancada), lambda alvo: (alvo["modelo"]["id"], alvo["instrucao"], alvo["tirada"]))
    return fazer_em_paralelo(rodada, grupos, escrever_um, avisar)
