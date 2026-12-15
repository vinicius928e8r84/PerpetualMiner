#!/usr/bin/env python3
import argparse
import json
import sys
import threading
import time
from pathlib import Path

import bancada as mesa
import custo
import juiz
import rede
import resumo
import rodada as passos
import simulado

AQUI = Path(__file__).resolve().parent
GERADO = "@generated por prototipos/benchmark-texto/benchmark.py. DO NOT EDIT: rode o roteiro de novo."
TETO_DESTA_RODADA_USD = 10.0
A_CADA = 50
NOME = {"en": "inglês", "ru": "russo"}


def argumentos():
    leitor = argparse.ArgumentParser(description="Benchmark do texto do Cartão (#1045). Sem --ligar nada é chamado: a página sai com dados simulados.")
    leitor.add_argument("--ligar", action="store_true", help="chama o OpenRouter; só com a chave e o TETO_USD em ~/.config/benchmarks-pm.env")
    leitor.add_argument("--teto-usd", type=float, default=TETO_DESTA_RODADA_USD, help="teto desta rodada (Cartões e juiz forte); nunca passa do que sobra do TETO_USD")
    leitor.add_argument("--frases", type=int, default=0, help="só as primeiras N Frases de cada Idioma (ensaio barato)")
    leitor.add_argument("--sem-juiz", action="store_true", help="escreve os Cartões e não chama o juiz forte")
    leitor.add_argument("--repetir", default="", help="configurações que ganham mais tiradas, separadas por vírgula: modelo|instrução@idioma (sem @idioma, os dois Idiomas)")
    leitor.add_argument("--tiradas", type=int, default=3, help="quantas tiradas ao todo nas configurações de --repetir (a base ganha as mesmas)")
    leitor.add_argument("--paralelo", type=int, default=8, help="quantas configurações correm ao mesmo tempo")
    leitor.add_argument("--juiz", default=None, help="id do juiz em modelos.json (juiz_forte ou juizes_alternativos); sem ele, o juiz_forte")
    leitor.add_argument("--dois-lados", action="store_true", help="pergunta ao juiz cada par duas vezes, com os lados trocados, e só conta o erro que ele acha nas duas")
    leitor.add_argument("--fase-1", action="store_true", help="o juiz e o controle só olham as Frases da fase 1 (por Idioma: 4 concretas, 3 abstratas e 3 expressões); os Cartões saem para todas")
    leitor.add_argument("--amostra", type=int, default=0, help="o juiz e o controle só olham as primeiras N Frases de cada Idioma, uma classe por vez (10 é a fase 1); os Cartões saem para todas")
    leitor.add_argument("--finalistas", default="", help="só estas configurações, mais o gpt-4o de hoje, entram na rodada, e o dono julga todas: modelo|instrução, separadas por vírgula")
    leitor.add_argument("--todas-as-frases", default="", help="com --fase-1, configurações que o juiz olha em todas as Frases: modelo|instrução@idioma, separadas por vírgula")
    leitor.add_argument("--sem-controle", action="store_true", help="não escreve a segunda tirada do gpt-4o de hoje, que o controle compara com a primeira")
    leitor.add_argument("--so-da-guarda", action="store_true", help="com --ligar, só usa o que já está em cache/ e não chama a rede (não gasta nada)")
    return leitor.parse_args()


def repeticoes(pedido):
    pedidas = {}
    for item in filter(None, (parte.strip() for parte in pedido.repetir.split(","))):
        config, _, idioma = item.partition("@")
        for um in [idioma] if idioma else mesa.IDIOMAS:
            pedidas[(config, um)] = pedido.tiradas
    return pedidas


def escopo(pedido, bancada):
    todas = set()
    for item in filter(None, (parte.strip() for parte in pedido.todas_as_frases.split(","))):
        config, _, idioma = item.partition("@")
        todas |= {(config, um) for um in ([idioma] if idioma else mesa.IDIOMAS)}
    return {"frases": frases_do_juiz(pedido, bancada), "todas": todas}


def frases_do_juiz(pedido, bancada):
    if pedido.amostra:
        return mesa.frases_da_amostra(bancada, pedido.amostra)
    return mesa.frases_da_fase_1(bancada) if pedido.fase_1 else None


def lista(texto):
    return [parte.strip() for parte in texto.split(",") if parte.strip()]


def guardados_da_rodada(pedido, bancada):
    return bancada["guardados"] if pedido.ligar else {"cartoes": {}, "medido": {}}


def conferir_as_repeticoes(bancada):
    conhecidas = {mesa.chave_da_configuracao(modelo, nome) for modelo, nome in mesa.configuracoes(bancada)}
    estranhas = sorted({config for config, idioma in bancada["repetir"] if config not in conhecidas or idioma not in mesa.IDIOMAS})
    if estranhas:
        sys.exit(f"--repetir com configuração desconhecida: {', '.join(estranhas)}")
    fora = sorted(set(bancada["finalistas"]) - conhecidas)
    if fora:
        sys.exit(f"--finalistas com configuração desconhecida: {', '.join(fora)}")


def so_as_primeiras(bancada, quantas):
    if not quantas:
        return bancada
    return {**bancada, "frases": [frase for idioma in mesa.IDIOMAS for frase in mesa.frases_de(bancada, idioma)[:quantas]]}


def teto_que_vale(pedido, quem, antes):
    gasto_na_chave = (antes or {}).get("usage") or 0.0
    return max(0.0, min(pedido.teto_usd, quem["teto"] - gasto_na_chave))


def ligar(bancada, pedido):
    quem = rede.credenciais(bancada["tabela"])
    motivo = rede.motivo_para_nao_ligar(bancada["tabela"], quem)
    if motivo:
        sys.exit(motivo)
    servico = rede.OpenRouter(bancada["tabela"], quem["chave"])
    servico.so_da_guarda = pedido.so_da_guarda
    antes = servico.gasto_da_chave()
    teto = teto_que_vale(pedido, quem, antes)
    if teto <= 0:
        sys.exit(rede.TETO_GASTO.format(teto=quem["teto"], gasto=(antes or {}).get("usage")))
    return servico, passos.Caixa(teto), antes


def simular(contar, pedido):
    return simulado.Simulador(contar), passos.Caixa(pedido.teto_usd), None


class Andamento:
    def __init__(self, caixa):
        self.caixa = caixa
        self.feitos = 0
        self.parou = None
        self.trava = threading.Lock()

    def avisar(self, recado):
        with self.trava:
            if recado:
                self.parou = recado
                sys.stderr.write(recado + "\n")
                return
            self.feitos += 1
            if self.feitos % A_CADA == 0:
                sys.stderr.write(f"  {self.feitos} feitos, US$ {self.caixa.gasto:.4f} (novos {self.caixa.novo:.4f})\n")


def gasto_da_rodada(rodada, nos_cartoes, parou):
    caixa = rodada.caixa
    return {
        "cartoes_usd": round(nos_cartoes, 6),
        "juiz_usd": round(caixa.gasto - nos_cartoes, 6),
        "total_usd": round(caixa.gasto, 6),
        "novo_usd": round(caixa.novo, 6),
        "pedidos": caixa.pedidos,
        "teto_usd": caixa.teto,
        "parou": parou,
        "falhas_da_rede": rodada.falhas,
    }


def medir(bancada, servico, caixa, pedido):
    contar, como = mesa.contador()
    tokens = {**custo.medir_os_tokens(bancada, contar), "como_contou": como}
    rodada = passos.Rodada(bancada, servico.pedir, caixa, pedido.paralelo)
    andamento = Andamento(caixa)
    cartoes = passos.escrever_os_cartoes(rodada, andamento.avisar)
    nos_cartoes = caixa.gasto
    pula_o_juiz = pedido.sem_juiz or bool(andamento.parou)
    vereditos = [] if pula_o_juiz else juiz.julgar(rodada, cartoes, andamento.avisar)
    medicoes = {"tokens": tokens, "cartoes": cartoes, "vereditos": vereditos, "placares": juiz.placares(bancada, vereditos, cartoes)}
    return medicoes, gasto_da_rodada(rodada, nos_cartoes, andamento.parou)


def cabecalho(pedido, gasto, chave):
    return {
        "_": GERADO,
        "simulado": not pedido.ligar,
        "aviso": None if pedido.ligar else simulado.AVISO,
        "nivel": mesa.NIVEL,
        "limite_para_passar": juiz.LIMITE_PARA_PASSAR,
        "gasto": gasto,
        "chave_do_openrouter": chave,
    }


def gravar(resultado):
    linhas = [f" {json.dumps(campo, ensure_ascii=False)}: {json.dumps(valor, ensure_ascii=False)}" for campo, valor in resultado.items()]
    (AQUI / "dados.js").write_text("window.DADOS = {\n" + ",\n".join(linhas) + "\n};\n", encoding="utf-8")


def em_dolar(valor):
    return "—" if valor is None else f"{valor * 100:.4f}"


def juizo_do_placar(placar):
    if not placar or placar.get("nao_perdeu") is None:
        return "—"
    baixo, alto = placar["intervalo"]
    tiradas = "/".join(f"{tirada['nao_perdeu'] / max(1, tirada['pares']):.0%}" for _, tirada in sorted(placar["por_tirada"].items()))
    estado = "passou" if placar["passou"] else ("INCOMPLETO" if not placar["completo"] else "cortado")
    controle = "" if placar.get("abaixo_do_controle") is None else (", ABAIXO do controle" if placar["abaixo_do_controle"] else ", no páreo do controle")
    so_numa_ordem = placar["numa_ordem_so"]
    erros = f"erros graves {placar['erros_graves']} (no de hoje {placar['erros_graves_da_base']}; numa ordem só {so_numa_ordem['candidato']} e {so_numa_ordem['base']})"
    return f"{placar['nao_perdeu']:.0%} [{baixo:.0%}–{alto:.0%}] {placar['pares']} pares, tiradas {tiradas}, {erros} {estado}{controle}"


def linha_do_idioma(linha, idioma):
    projecao, medido, placar = linha["projecao"][idioma], linha["medido"][idioma] or {}, linha["placar"][idioma]
    colunas = [em_dolar(projecao["sem_cache"]), em_dolar(projecao["com_cache"]), em_dolar(medido.get("pago_usd")), str(medido.get("recusadas_na_primeira", "—")), str(medido.get("sem_cartao", "—"))]
    return f"{linha['nome'][:24]:24} {linha['instrucao']:7}" + "".join(f"{coluna:>11}" for coluna in colunas) + f"  {juizo_do_placar(placar)}"


def imprimir_o_idioma(resultado, idioma):
    sys.stdout.write(f"\n{NOME[idioma]} · US$ por 100 Cartões\n{'modelo':24} {'instr.':7}{'sem cache':>11}{'com cache':>11}{'medido':>11}{'recusou 1ª':>11}{'sem Cartão':>11}  juiz forte\n")
    for linha in resultado["configuracoes"]:
        sys.stdout.write(linha_do_idioma(linha, idioma) + "\n")
    sys.stdout.write(f"Controle (gpt-4o contra ele mesmo, tirada 2 contra 1): {juizo_do_placar(resultado['controle'][idioma])}\n")
    sys.stdout.write(f"Finalistas, do mais barato ao mais caro: {', '.join(resultado['finalistas'][idioma]) or 'nenhum; fica ' + str(resultado['substituto'][idioma])}\n")
    sys.stdout.write(f"Ainda no páreo (não ficou abaixo do controle e não teve mais erros graves que o de hoje), as 3 mais baratas e as 2 mais baratas com a instrução de hoje: {','.join(chave + '@' + idioma for chave in resultado['a_repetir'][idioma]) or 'nenhuma'}\n")


def imprimir(resultado):
    gasto, previsao, tokens = resultado["gasto"], resultado["previsao"], resultado["tokens"]
    sys.stdout.write((resultado["aviso"] or "APIs chamadas pelo OpenRouter.") + "\n")
    sys.stdout.write(f"Tokens ({tokens['como_contou']}): instrução {tokens['instrucao']}; mensagem {tokens['mensagem']}\n")
    sys.stdout.write(f"Previsão da rodada inteira: Cartões US$ {previsao['cartoes_usd']:.2f} + juiz forte US$ {previsao['juiz_usd']:.2f} ({previsao['pares_do_juiz']} pares) = US$ {previsao['total_usd']:.2f}\n")
    sys.stdout.write(f"Gasto: US$ {gasto['total_usd']:.4f} em {gasto['pedidos']} pedidos, US$ {gasto['novo_usd']:.4f} novos nesta execução (Cartões {gasto['cartoes_usd']:.4f}, juiz forte {gasto['juiz_usd']:.4f}){' — SIMULADO, nada foi pago' if resultado['simulado'] else ''}\n")
    if gasto["parou"]:
        sys.stdout.write(f"RODADA INTERROMPIDA, placar incompleto: {gasto['parou']}\n")
    for modelo, falha in gasto["falhas_da_rede"].items():
        sys.stdout.write(f"FALHA DA REDE em {modelo} ({falha['vezes']}x): {falha['erro']}\n")
    for idioma in mesa.IDIOMAS:
        imprimir_o_idioma(resultado, idioma)
    sys.stdout.write(f"\nPares para o dono julgar: {len(resultado['pares'])}. Página: {AQUI / 'pagina.html'}\n")


def main():
    pedido = argumentos()
    bancada = {**so_as_primeiras(mesa.montar(pedido.juiz), pedido.frases), "repetir": repeticoes(pedido), "dois_lados": pedido.dois_lados, "controle": not pedido.sem_controle, "finalistas": lista(pedido.finalistas)}
    bancada["escopo"] = escopo(pedido, bancada)
    bancada["guardados"] = guardados_da_rodada(pedido, bancada)
    conferir_as_repeticoes(bancada)
    contar, _ = mesa.contador()
    servico, caixa, antes = ligar(bancada, pedido) if pedido.ligar else simular(contar, pedido)
    inicio = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    medicoes, gasto = medir(bancada, servico, caixa, pedido)
    chave = {"antes": antes, "depois": servico.gasto_da_chave(), "inicio": inicio, "fim": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())} if pedido.ligar else None
    resultado = {**cabecalho(pedido, gasto, chave), **resumo.montar(bancada, medicoes)}
    gravar(resultado)
    imprimir(resultado)


if __name__ == "__main__":
    main()
