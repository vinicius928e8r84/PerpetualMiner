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

    def parada(self):
        return self.teto * PARADA_ANTES_DO_TETO

    def conferir(self):
        if self.novo >= self.parada():
            raise TetoAtingido(f"Gasto novo de US$ {self.novo:.4f} chegou à parada de US$ {self.parada():.2f} (90% do teto de US$ {self.teto:.2f}): parei.")

    def pagar(self, modelo, uso):
        pela_tabela = custo.custo_do_uso(modelo, uso)
        cobrado = pela_tabela if uso["cobrado_usd"] is None else uso["cobrado_usd"]
        self.gasto += cobrado
        self.novo += 0.0 if uso.get("da_guarda") else cobrado
        self.pedidos += 1
        return {**uso, "tabela_usd": pela_tabela, "pago_usd": cobrado}


class Rodada:
    def __init__(self, bancada, pedir, caixa):
        self.bancada = bancada
        self.pedir = pedir
        self.caixa = caixa
        self.falhas = {}

    def anotar_a_falha(self, modelo, erro):
        if erro.codigo in PARA_TUDO:
            raise TetoAtingido(CHAVE_RECUSADA.format(erro=erro)) from None
        anotada = self.falhas.setdefault(modelo["modelo_na_api"], {"vezes": 0, "erro": ""})
        anotada["vezes"] += 1
        anotada["erro"] = str(erro)

    def conferir_o_modelo(self, modelo):
        anotada = self.falhas.get(modelo["modelo_na_api"])
        if anotada and anotada["vezes"] >= FALHAS_ATE_SAIR:
            raise rede.ErroDaRede(anotada["erro"])

    def chamar(self, modelo, pedido):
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


def escrever_um(rodada, alvo):
    try:
        return cartao_pronto(alvo, chamadas_do_cartao(rodada, alvo))
    except rede.ErroDaRede as erro:
        return cartao_sem_resposta(alvo, str(erro))


def alvos_da_rodada(bancada):
    alvos = [{"modelo": modelo, "instrucao": nome, "frase": frase, "tirada": 1} for modelo, nome in mesa.configuracoes(bancada) for frase in bancada["frases"]]
    base = mesa.modelo_base(bancada)
    return alvos + [{"modelo": base, "instrucao": mesa.BASE[1], "frase": frase, "tirada": 2} for frase in mesa.frases_do_controle(bancada)]


def escrever_os_cartoes(rodada, avisar):
    cartoes = []
    for alvo in alvos_da_rodada(rodada.bancada):
        try:
            cartoes.append(escrever_um(rodada, alvo))
        except TetoAtingido as parada:
            avisar(str(parada))
            break
        avisar(None)
    return cartoes
