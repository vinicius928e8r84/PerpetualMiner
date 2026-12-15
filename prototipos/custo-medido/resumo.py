import os
import statistics
from collections import namedtuple

from etapas import ETAPAS_DO_CARTAO, etapa_no_resumo, paga, sem_usage_real
from moeda import CAMBIO_BRL_POR_USD, DATA_DO_CAMBIO, usd_brl
from registros import agora_utc, ler_json_se_houver, ler_jsonl

MODOS_PAGOS = ("centavos", "rodada")
DESFECHOS_DA_IMAGEM = ("foto_real", "gerada", "pulada", "nenhuma")
MAIS_CAROS = 5
CARTOES_POR_DIA = 20
PROJECAO = ((1, "1 Cartão"), (10, "10 Cartões"), (CARTOES_POR_DIA, "um dia de uso (%d Cartões)" % CARTOES_POR_DIA))
PASSOS_DO_PAINEL = (
    "1. Espere o dia seguinte (o painel atrasa até 24 h).",
    "2. Abra https://platform.openai.com/usage , escolha o projeto da chave e, em *API keys*, só ela.",
    "3. Período: de %s a %s (UTC); o painel mostra por dia, então pegue os dias inteiros.",
    "4. Anote o total em dólar (e, se der, o de cada modelo da tabela acima).",
    "5. Rode `bash prototipos/custo-medido/medir.sh painel <total em US$>`: este resumo ganha a linha do painel e a diferença.",
)

DadosDoModo = namedtuple("DadosDoModo", "chamadas cartoes etapas")


def _usd(chamadas):
    return sum(chamada.get("usd", 0) for chamada in chamadas)


def _mediana(valores):
    return statistics.median(valores) if valores else 0.0


def _do_modo(registros, modo):
    return [registro for registro in registros if registro["modo"] == modo]


def _da_frase(chamadas, frase):
    return [chamada for chamada in chamadas if chamada["frase"] == frase]


def _agrupar(itens, chave):
    grupos = {}
    for item in itens:
        grupos.setdefault(chave(item), []).append(item)
    return grupos


def _linha(*celulas):
    return "| " + " | ".join(str(celula) for celula in celulas) + " |"


def _cabecalho(*colunas):
    return [_linha(*colunas), _linha(*["---"] * len(colunas))]


def _linha_da_rodada(rodada):
    feitas = "%d de %d" % (rodada["frases_feitas"], rodada["frases_pedidas"])
    parou = "sim" if rodada["parou_na_trava"] else "não"
    return _linha(rodada["modo"], rodada["inicio_utc"], rodada["fim_utc"], feitas, parou,
                  usd_brl(rodada["gasto_da_rodada_usd"]), usd_brl(rodada["gasto_total_usd"]))


def secao_das_rodadas(rodadas):
    cabecalho = _cabecalho("modo", "início (UTC)", "fim (UTC)", "Frases", "parou na trava", "gasto da rodada", "total acumulado")
    return ["## Rodadas", ""] + cabecalho + [_linha_da_rodada(rodada) for rodada in rodadas]


def _ordem_da_etapa(etapa):
    return ETAPAS_DO_CARTAO.index(etapa) if etapa in ETAPAS_DO_CARTAO else len(ETAPAS_DO_CARTAO)


def secao_do_custo_por_etapa(dados):
    cartoes = len(dados.cartoes) or 1
    por_etapa = _agrupar(filter(paga, dados.chamadas), etapa_no_resumo)
    linhas = ["### Custo por etapa", ""] + _cabecalho("etapa", "chamadas", "total", "média por Cartão", "sem usage real")
    for etapa in sorted(por_etapa, key=_ordem_da_etapa):
        lista = por_etapa[etapa]
        sem_usage = sum(1 for chamada in lista if sem_usage_real(chamada))
        linhas.append(_linha(etapa, len(lista), usd_brl(_usd(lista)), usd_brl(_usd(lista) / cartoes), sem_usage))
    total = _usd(dados.chamadas)
    chamadas_pagas = sum(map(len, por_etapa.values()))
    return linhas + [_linha("**total**", chamadas_pagas, "**%s**" % usd_brl(total), "**%s**" % usd_brl(total / cartoes), "")]


def secao_da_projecao(dados):
    por_cartao = _usd(dados.chamadas) / (len(dados.cartoes) or 1)
    linhas = ["### Projeção pela média por Cartão", ""] + _cabecalho("quanto", "custo")
    return linhas + [_linha(nome, usd_brl(por_cartao * quantos)) for quantos, nome in PROJECAO]


def _motivo_das_fotos(juizes):
    fotos = sum(juiz.get("fotos", 0) for juiz in juizes)
    megabytes = sum(juiz.get("bytes_das_fotos", 0) for juiz in juizes) / 1e6
    return ["%d fotos ao juiz (%.1f MB)" % (fotos, megabytes)] if juizes else []


def _motivo_das_imagens(imagens):
    return ["imagem gerada %s %s" % (imagem.get("qualidade") or "?", imagem.get("tamanho") or "") for imagem in imagens]


def motivos(chamadas):
    por_etapa = _agrupar(chamadas, lambda chamada: chamada["etapa"])
    textos, juizes = por_etapa.get("texto", []), por_etapa.get("juiz", [])
    lista = ["%d pedidos de texto" % len(textos)] if len(textos) > 1 else []
    lista += ["%d rodadas de juiz" % len(juizes)] if len(juizes) > 1 else []
    lista += _motivo_das_fotos(juizes) + _motivo_das_imagens(por_etapa.get("imagem_gerada", []))
    lista += ["voz de reserva paga"] if "voz_de_reserva" in por_etapa else []
    return "; ".join(lista) or "-"


def secao_da_distribuicao(dados):
    custos = sorted(((_usd(_da_frase(dados.chamadas, cartao["frase"])), cartao) for cartao in dados.cartoes), key=lambda item: item[0])
    if not custos:
        return []
    valores = [valor for valor, _ in custos]
    barato_usd, barato = custos[0]
    linhas = ["### Distribuição por Cartão", "", "- mais barato: %s (%s, %s)" % (usd_brl(barato_usd), barato["frase"], barato["termo"]),
              "- do meio (mediana): %s" % usd_brl(_mediana(valores)), "- média: %s" % usd_brl(statistics.mean(valores)),
              "", "Os %d mais caros:" % MAIS_CAROS, ""] + _cabecalho("Frase", "Termo", "classe", "custo", "motivo")
    for valor, cartao in reversed(custos[-MAIS_CAROS:]):
        motivo = motivos(_da_frase(dados.chamadas, cartao["frase"]))
        linhas.append(_linha(cartao["frase"], cartao["termo"], cartao["classe"], usd_brl(valor), motivo))
    return linhas


def _contagem_das_imagens(fontes):
    outras = sum(1 for fonte in fontes if fonte not in DESFECHOS_DA_IMAGEM)
    return [fontes.count(desfecho) for desfecho in DESFECHOS_DA_IMAGEM] + [outras]


def _qualidades(chamadas):
    geradas = [chamada for chamada in chamadas if chamada["etapa"] == "imagem_gerada" and not chamada.get("erro")]
    contagem = _agrupar(geradas, lambda chamada: "%s, %s" % (chamada.get("qualidade") or "não veio", chamada.get("tamanho") or "?"))
    return ", ".join("%s: %d" % (nome, len(lista)) for nome, lista in contagem.items()) or "nenhuma imagem gerada"


def secao_da_imagem(dados):
    grupos = _agrupar(dados.cartoes, lambda cartao: (cartao["idioma"], cartao["classe"]))
    linhas = ["### Imagem do Cartão", ""] + _cabecalho("Idioma", "classe", "foto real", "gerada", "pulada", "nenhuma", "outro")
    for (idioma, classe), cartoes in sorted(grupos.items()):
        linhas.append(_linha(idioma, classe, *_contagem_das_imagens([cartao["imagem"] for cartao in cartoes])))
    return linhas + ["", "Qualidade que a API escolheu (o motor não manda `quality`): %s" % _qualidades(dados.chamadas)]


def secao_do_tempo(dados):
    tempos = {nome: [etapa["segundos"] for etapa in lista] for nome, lista in _agrupar(dados.etapas, lambda etapa: etapa["etapa"]).items()}
    for nome, lista in _agrupar(dados.chamadas, etapa_no_resumo).items():
        tempos["chamada: " + nome] = [chamada.get("segundos", 0) for chamada in lista]
    tempos["Cartão inteiro (Envio)"] = [cartao["segundos"] for cartao in dados.cartoes]
    linhas = ["### Tempo", ""] + _cabecalho("etapa", "mediana (s)", "pior (s)", "vezes")
    return linhas + [_linha(nome, "%.1f" % _mediana(valores), "%.1f" % max(valores, default=0), len(valores)) for nome, valores in tempos.items()]


def _entrou(cartao):
    return cartao["envio"] == "completed" and cartao["cartao"] == "added"


def secao_das_falhas(dados):
    falhas = ["- %s (%s): Envio %s, Cartão %s, erro %s" % (cartao["frase"], cartao["termo"], cartao["envio"], cartao["cartao"], cartao["erro"])
              for cartao in dados.cartoes if not _entrou(cartao)]
    return ["### Cartões que não entraram", ""] + (falhas or ["nenhum"])


SECOES_DO_MODO = (secao_do_custo_por_etapa, secao_da_projecao, secao_da_distribuicao, secao_da_imagem, secao_do_tempo, secao_das_falhas)


def resumo_do_modo(modo, dados):
    linhas = ["", "## %s: %d Cartões" % (modo, len(dados.cartoes))]
    for secao in SECOES_DO_MODO:
        linhas += [""] + secao(dados)
    return linhas


def _linha_do_painel(painel):
    return usd_brl(painel["usd"]) + " (anotado em %s)" % painel["em"] if painel else "a conferir (abaixo)"


def _diferenca_do_painel(painel, medido):
    if not (painel and medido):
        return []
    diferenca = painel["usd"] - medido
    return ["", "Diferença painel − medidor: %s (%+.1f%%)." % (usd_brl(diferenca), 100 * diferenca / medido)]


def _por_modelo(pagas):
    por_modelo = _agrupar(filter(paga, pagas), lambda chamada: chamada.get("modelo") or "?")
    ordem = sorted(por_modelo.items(), key=lambda item: -_usd(item[1]))
    return ["", "Por modelo, pelo medidor (o painel agrupa assim):", ""] + _cabecalho("modelo", "medidor") + [
        _linha(modelo, usd_brl(_usd(lista))) for modelo, lista in ordem]


def _passos_do_painel(rodadas):
    janela = [rodada for rodada in rodadas if rodada["modo"] in MODOS_PAGOS]
    inicio, fim = min(rodada["inicio_utc"] for rodada in janela), max(rodada["fim_utc"] for rodada in janela)
    return ["", "### Como conferir no painel", ""] + [passo % (inicio, fim) if "%s" in passo else passo for passo in PASSOS_DO_PAINEL]


def secao_das_tres_contas(chamadas, cartoes, rodadas, painel):
    pagas = [chamada for chamada in chamadas if chamada["modo"] in MODOS_PAGOS]
    if not pagas:
        return []
    medido = _usd(pagas)
    tabela = sum(cartao["tabela_do_motor_usd"] for cartao in cartoes if cartao["modo"] in MODOS_PAGOS)
    linhas = ["", "## Três contas: a tabela do motor, o medidor e o painel da OpenAI", ""] + _cabecalho("conta", "total (ensaio de centavos + rodada)")
    linhas += [_linha("tabela do motor (`costs.jsonl`, preço fixo da imagem)", usd_brl(tabela)),
               _linha("medidor (`usage` que a OpenAI devolve em cada chamada)", usd_brl(medido)),
               _linha("painel Usage da OpenAI", _linha_do_painel(painel))]
    return linhas + _diferenca_do_painel(painel, medido) + _por_modelo(pagas) + _passos_do_painel(rodadas)


def escrever_resumo(saida):
    chamadas = [chamada for chamada in ler_jsonl(os.path.join(saida, "chamadas.jsonl")) if not chamada.get("bloqueada")]
    cartoes, etapas = ler_jsonl(os.path.join(saida, "cartoes.jsonl")), ler_jsonl(os.path.join(saida, "etapas.jsonl"))
    rodadas = ler_jsonl(os.path.join(saida, "rodadas.jsonl"))
    linhas = ["# Custo medido (#1036): resumo", "",
              "Gerado em %s pelo `prototipos/custo-medido/medir.py`. Câmbio: US$ 1 = R$ %.2f (%s)." % (agora_utc(), CAMBIO_BRL_POR_USD, DATA_DO_CAMBIO), ""]
    linhas += secao_das_rodadas(rodadas)
    for modo in sorted({cartao["modo"] for cartao in cartoes}):
        linhas += resumo_do_modo(modo, DadosDoModo(_do_modo(chamadas, modo), _do_modo(cartoes, modo), _do_modo(etapas, modo)))
    linhas += secao_das_tres_contas(chamadas, cartoes, rodadas, ler_json_se_houver(os.path.join(saida, "painel.json")))
    with open(os.path.join(saida, "resumo.md"), "w", encoding="utf-8") as arquivo:
        arquivo.write("\n".join(linhas) + "\n")
