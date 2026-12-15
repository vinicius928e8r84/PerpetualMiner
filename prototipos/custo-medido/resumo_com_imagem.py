import os
import statistics

from etapas import etapa_no_resumo, paga
from moeda import CAMBIO_BRL_POR_USD, DATA_DO_CAMBIO, usd_brl
from precos import Precos
from quedas import cobranca_provavel, imagens_que_cairam_depois_do_200, sem_resposta_pela_media
from registros import agora_utc, ler_jsonl
from resumo import DadosDoModo, _agrupar, _cabecalho, _linha, _usd, resumo_do_modo, secao_das_rodadas

MODOS = ("forcada", "normal")
CUSTO_MEDIDO_USD = 0.8637 / 50
ESTIMATIVA_DA_AUDITORIA_USD = 0.077
GERADAS_NO_CUSTO_MEDIDO = (0, 50)
QUANTIDADES = ((1, "1 Cartão"), (10, "10 Cartões"), (500, "500 Cartões"), (20, "dia de 20 Cartões"))
ETAPA_NA_TABELA = {"texto": "texto", "triagem": "triagem", "juiz": "juiz", "imagem_gerada": "imagem_gerada", "voz_de_reserva": "voz"}
ORDEM_DAS_ETAPAS = ("texto", "triagem", "juiz", "imagem_gerada", "voz")
FONTES = (
    "- **Medido (o que a OpenAI cobrou)**: o `usage` que a própria OpenAI devolve em cada resposta (tokens de entrada, de saída e em cache) "
    "x a tabela Standard de https://developers.openai.com/api/docs/pricing, conferida em 2026-12-15 (gpt-image-2.5-flare: imagem de saída "
    "US$ 30/1M, texto de entrada US$ 5/1M; gpt-4o US$ 2,50/10; gpt-4.1-mini US$ 0,40/1,60). A voz de reserva, que não traz `usage`, "
    "entra pelas letras x o preço do motor.",
    "- **Registrado pelo motor**: o `costs.jsonl` que o próprio motor escreve em cada Envio (a imagem gerada a preço fixo de `engine/precos.json`).",
    "- **API de custos e painel da OpenAI**: a chave do projeto não tem o escopo `api.usage.read` (`/v1/organization/costs` responde 403), "
    "`/v1/usage` volta vazio e `/v1/dashboard/billing/*` só aceita sessão do navegador. O painel (platform.openai.com/usage) "
    "fica para o dono conferir, na janela das rodadas acima.",
)


def _media(valores):
    return statistics.mean(valores) if valores else 0.0


def _do_modo(registros, modo):
    return [registro for registro in registros if registro.get("modo") == modo]


def custo_de_cada_cartao(chamadas, cartoes):
    por_frase = _agrupar(chamadas, lambda chamada: chamada["frase"])
    return [(cartao, _usd(por_frase.get(cartao["frase"], []))) for cartao in cartoes]


def _gerados(custos):
    return [usd for cartao, usd in custos if cartao["imagem"] == "gerada"]


def _celulas(usd):
    return [usd_brl(usd * quantos) for quantos, _ in QUANTIDADES]


def _taxa(cartoes):
    gerados = sum(1 for cartao in cartoes if cartao["imagem"] == "gerada")
    return gerados, len(cartoes)


def _linhas_da_forcada(chamadas, cartoes, provavel):
    com_imagem = _gerados(custo_de_cada_cartao(chamadas, cartoes))
    if not com_imagem:
        return []
    motor = _media([cartao["tabela_do_motor_usd"] for cartao in cartoes if cartao["imagem"] == "gerada"])
    com_a_perda = (_usd(chamadas) + provavel.get("forcada", 0.0)) / len(com_imagem)
    return [_linha("**medido agora: Cartão com imagem gerada** (média dos %d que saíram com ela)" % len(com_imagem), *_celulas(_media(com_imagem))),
            _linha("o mesmo, pagando também pelas imagens que caíram (tudo o que a rodada forçada custou ÷ %d)" % len(com_imagem), *_celulas(com_a_perda)),
            _linha("o que o motor registra para o Cartão com imagem gerada", *_celulas(motor))]


def _linhas_da_normal(chamadas, cartoes, provavel):
    if not cartoes:
        return []
    media = (_usd(chamadas) + provavel.get("normal", 0.0)) / len(cartoes)
    return [_linha("medido agora: caminho normal (%d de %d com imagem gerada)" % _taxa(cartoes), *_celulas(media))]


def secao_lado_a_lado(dados, provavel):
    linhas = ["## Lado a lado", ""] + _cabecalho("conta", *[nome for _, nome in QUANTIDADES])
    linhas.append(_linha("custo-medido (pm-custo-medido, 0 de 50 com imagem gerada)", *_celulas(CUSTO_MEDIDO_USD)))
    linhas.append(_linha("estimativa da auditoria (home-explica-bench)", *_celulas(ESTIMATIVA_DA_AUDITORIA_USD)))
    return linhas + _linhas_da_forcada(*dados["forcada"], provavel) + _linhas_da_normal(*dados["normal"], provavel)


def secao_das_quedas(caidas, media):
    linhas = ["## Imagens que caíram depois de a OpenAI responder 200", ""]
    if not caidas:
        return linhas + ["nenhuma"]
    lista = ", ".join("%s %s" % caida for caida in caidas)
    return linhas + ["%d (%s): a resposta chegou cortada, sem `usage`, e o motor não tentou de novo. A OpenAI já tinha gerado a imagem, "
                     "então ela entra como cobrada pela média das imagens medidas (%s cada); só o painel confirma." % (len(caidas), lista, usd_brl(media))]


def _linha_da_imagem(chamada):
    tokens = chamada.get("tokens") or {}
    return _linha(chamada["modo"], chamada["frase"], chamada.get("qualidade") or "-", chamada.get("tamanho") or "-",
                  tokens.get("saida_de_imagem", "-"), tokens.get("entrada_de_texto", "-"), usd_brl(chamada.get("usd", 0)),
                  "%.0f" % chamada.get("segundos", 0), chamada.get("erro") or "-")


def secao_das_imagens(chamadas, imagem_no_motor):
    imagens = [chamada for chamada in chamadas if chamada["etapa"] == "imagem_gerada"]
    if not imagens:
        return ["## Imagem gerada, chamada por chamada", "", "nenhuma chamada de imagem gerada"]
    boas = [chamada["usd"] for chamada in imagens if not chamada.get("erro")]
    media = _media(boas)
    razao = media / imagem_no_motor if imagem_no_motor else 0
    linhas = ["## Imagem gerada, chamada por chamada", "",
              "%d chamadas, %d com resposta; média cobrada por imagem: %s. O motor registra %s por imagem: %.1fx menos que o cobrado." % (
                  len(imagens), len(boas), usd_brl(media), usd_brl(imagem_no_motor), razao), ""]
    linhas += _cabecalho("modo", "Frase", "qualidade (resposta)", "tamanho", "tokens de saída", "tokens do prompt", "cobrado", "segundos", "erro")
    return linhas + [_linha_da_imagem(chamada) for chamada in imagens]


def _medido_por_etapa(chamadas):
    grupos = _agrupar(filter(paga, chamadas), lambda chamada: ETAPA_NA_TABELA.get(chamada["etapa"], chamada["etapa"]))
    return {etapa: _usd(lista) for etapa, lista in grupos.items()}


def _do_motor_por_etapa(cartoes):
    soma = {}
    for cartao in cartoes:
        for etapa, usd in (cartao.get("tabela_do_motor_por_etapa") or {}).items():
            soma[etapa] = soma.get(etapa, 0.0) + usd
    return soma


def _razao(motor, medido):
    return "%.2fx" % (medido / motor) if motor else "-"


def _motor_x_cobrado_do_modo(modo, chamadas, cartoes):
    medido, motor = _medido_por_etapa(chamadas), _do_motor_por_etapa(cartoes)
    etapas = [etapa for etapa in ORDEM_DAS_ETAPAS if etapa in medido or etapa in motor]
    linhas = [_linha(modo, etapa, usd_brl(motor.get(etapa, 0)), usd_brl(medido.get(etapa, 0)), _razao(motor.get(etapa, 0), medido.get(etapa, 0)))
              for etapa in etapas]
    total_motor, total_medido = sum(motor.values()), sum(medido.values())
    return linhas + [_linha(modo, "**total**", usd_brl(total_motor), usd_brl(total_medido), _razao(total_motor, total_medido))]


def secao_motor_x_cobrado(dados):
    linhas = ["## O que o motor registrou x o que a OpenAI cobrou", ""]
    linhas += _cabecalho("modo", "etapa", "motor registrou (`costs.jsonl`)", "OpenAI cobrou (`usage`)", "cobrado ÷ registrado")
    for modo in MODOS:
        chamadas, cartoes = dados[modo]
        if cartoes:
            linhas += _motor_x_cobrado_do_modo(modo, chamadas, cartoes)
    return linhas


def _linha_do_desfecho(cartao):
    return _linha(cartao["frase"], cartao["termo"], cartao["imagem"], cartao.get("desfecho") or "-",
                  cartao.get("nota_da_foto", "-"), cartao.get("nota_da_gerada", "-"), cartao.get("fotos_baixadas", "-"))


def secao_da_taxa(dados):
    linhas = ["## Taxa de geração", ""]
    for modo in MODOS:
        cartoes = dados[modo][1]
        if cartoes:
            linhas += ["### %s: %d de %d Cartões com imagem gerada" % ((modo,) + _taxa(cartoes)), ""]
            linhas += _cabecalho("Frase", "Termo", "imagem", "desfecho do motor", "nota da melhor foto", "nota da gerada", "fotos baixadas")
            linhas += [_linha_do_desfecho(cartao) for cartao in cartoes] + [""]
    geradas, total = GERADAS_NO_CUSTO_MEDIDO
    return linhas + ["Rodada anterior (custo-medido, caminho normal, 50 Cartões): %d de %d com imagem gerada." % (geradas, total)]


def _linha_de_falhas(modo, etapa, lista):
    erros = [chamada.get("erro") for chamada in lista if chamada.get("erro")]
    por_frase = _agrupar(lista, lambda chamada: chamada["frase"])
    repetidas = sum(len(chamadas) - 1 for chamadas in por_frase.values())
    return _linha(modo, etapa, len(lista), len(erros), ", ".join(sorted(set(erros))) or "-", repetidas)


def secao_das_falhas(chamadas):
    linhas = ["## Retentativas e chamadas que caíram", ""] + _cabecalho("modo", "etapa", "chamadas", "com erro", "erros", "a mais na mesma Frase")
    for (modo, etapa), lista in sorted(_agrupar(filter(paga, chamadas), lambda chamada: (chamada["modo"], etapa_no_resumo(chamada))).items()):
        linhas.append(_linha_de_falhas(modo, etapa, lista))
    quantas, usd = sem_resposta_pela_media(list(filter(paga, chamadas)))
    return linhas + ["", "Uma chamada que caiu sem resposta (tempo esgotado) não traz `usage`: entra aqui como US$ 0, e só o painel diz se a OpenAI cobrou. "
                     "Foram %d; se a OpenAI cobrou todas pela média da etapa, são mais %s fora da conta. O erro com status 500 voltou sem `usage`; pedido que falha no servidor, em regra, não é cobrado." % (quantas, usd_brl(usd))]


def _imagem_no_motor():
    return float(Precos().imagem["gpt-image-2.5-flare"]["usd"])


def escrever_o_resumo_com_imagem(saida):
    chamadas = [chamada for chamada in ler_jsonl(os.path.join(saida, "chamadas.jsonl")) if not chamada.get("bloqueada")]
    cartoes, etapas = ler_jsonl(os.path.join(saida, "cartoes.jsonl")), ler_jsonl(os.path.join(saida, "etapas.jsonl"))
    dados = {modo: (_do_modo(chamadas, modo), _do_modo(cartoes, modo)) for modo in MODOS}
    caidas = imagens_que_cairam_depois_do_200(ler_jsonl(os.path.join(saida, "rede.jsonl")), chamadas)
    provavel, media = cobranca_provavel(caidas, chamadas)
    linhas = ["# Custo do Cartão com imagem gerada (#1036): resumo", "",
              "Gerado em %s pelo `prototipos/custo-medido/medir.py`. Câmbio: US$ 1 = R$ %.2f (%s)." % (agora_utc(), CAMBIO_BRL_POR_USD, DATA_DO_CAMBIO), ""]
    linhas += secao_das_rodadas(ler_jsonl(os.path.join(saida, "rodadas.jsonl"))) + [""] + secao_lado_a_lado(dados, provavel) + [""]
    linhas += secao_motor_x_cobrado(dados) + [""] + secao_das_imagens(chamadas, _imagem_no_motor()) + [""] + secao_da_taxa(dados)
    linhas += [""] + secao_das_quedas(caidas, media) + [""] + secao_das_falhas(chamadas) + ["", "## Fonte de cada número", ""] + list(FONTES)
    _escrever(saida, "resumo.md", linhas + ["", "O custo por etapa, a distribuição e o tempo de cada rodada estão em `resumo-forcada.md` e `resumo-normal.md`."])
    for modo in MODOS:
        if dados[modo][1]:
            _escrever(saida, "resumo-%s.md" % modo, resumo_do_modo(modo, DadosDoModo(dados[modo][0], dados[modo][1], _do_modo(etapas, modo))))


def _escrever(saida, nome, linhas):
    with open(os.path.join(saida, nome), "w", encoding="utf-8") as arquivo:
        arquivo.write("\n".join(linhas) + "\n")
