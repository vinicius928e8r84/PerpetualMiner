import argparse
import json
import sys
from pathlib import Path

import bancada as mesa
import juiz
import juizes_ia
import rede
import rodada as passos

AQUI = Path(__file__).resolve().parent
FRASES = "frases-do-russo-a-mais.json"
SAIDA = AQUI / "russo-a-mais.json"
IDIOMA = "ru"
FINALISTA = "gpt-6-luna|enxuta"
TETO_USD = 0.5
MARCA = "@generated por prototipos/benchmark-texto/russo_a_mais.py. DO NOT EDIT: rode o roteiro de novo."
DO_CARTAO = ("frase", "config", "tirada", "texto", "falha", "recusada_na_primeira", "pago_usd")
DO_PLACAR = ("pares", "ganhou", "empatou", "perdeu", "sem_veredito", "nao_perdeu", "intervalo", "erros_graves", "erros_graves_da_base", "numa_ordem_so", "passou", "passou_pela_letra")


def bancada_do_russo():
    bancada = mesa.montar()
    frases = [mesa.frase_pronta(frase) for frase in mesa.ler(FRASES)["frases"]]
    return {**bancada, "frases": frases, "finalistas": [FINALISTA], "dois_lados": True}


def servico_do_openrouter(bancada, ligado):
    quem = rede.credenciais(bancada["tabela"])
    motivo = rede.motivo_para_nao_ligar(bancada["tabela"], quem)
    if motivo:
        sys.exit(motivo)
    servico = rede.OpenRouter(bancada["tabela"], quem["chave"])
    servico.so_da_guarda = not ligado
    return servico


def avisar(recado):
    if recado:
        sys.stderr.write(recado + "\n")


def escrever(bancada, pedido):
    servico = servico_do_openrouter(bancada, pedido.ligar)
    caixa = passos.Caixa(pedido.teto_usd)
    rodada = passos.Rodada(bancada, servico.pedir, caixa, pedido.paralelo)
    cartoes = passos.escrever_os_cartoes(rodada, avisar)
    gasto = {"total_usd": round(caixa.gasto, 6), "novo_usd": round(caixa.novo, 6), "pedidos": caixa.pedidos, "teto_usd": caixa.teto, "parou": rodada.parou, "falhas_da_rede": rodada.falhas}
    return cartoes, gasto


def com_os_dois_cartoes(par):
    return par["do_candidato"] is not None and par["da_base"] is not None


def pares_para_julgar(bancada, cartoes):
    pares = [par for par in juiz.pares_do_juiz(bancada, cartoes) if com_os_dois_cartoes(par)]
    return [{**par, "id": f"{par['config']}|{par['frase']['id']}"} for par in pares]


def juizes_escolhidos(bancada, quais):
    todos = bancada["tabela"]["juizes_de_assinatura"]
    escolhidos = [quem for quem in todos if quem["id"] in quais]
    if len(escolhidos) != len(quais):
        sys.exit(f"juiz desconhecido em {', '.join(quais)}; há {', '.join(quem['id'] for quem in todos)}")
    return escolhidos


def placar_enxuto(placar):
    return {campo: placar[campo] for campo in DO_PLACAR}


def placares_do_juiz(bancada, cartoes, vereditos):
    placares = juiz.placares(bancada, vereditos, cartoes)
    return {config: placar_enxuto(placar) for (config, _), placar in sorted(placares.items())}


def fica_com_o_finalista(placares):
    finalista, controle = placares[FINALISTA], placares[mesa.CONTROLE]
    no_nivel_do_controle = (finalista["nao_perdeu"] or 0) >= (controle["nao_perdeu"] or 0)
    return no_nivel_do_controle and finalista["erros_graves"] <= finalista["erros_graves_da_base"]


def lido_por(bancada, cartoes, quem, vereditos):
    placares = placares_do_juiz(bancada, cartoes, vereditos)
    return {**juizes_ia.resumo_do_juiz(quem, vereditos), "placares": placares, "fica_com_o_finalista": fica_com_o_finalista(placares), "vereditos": vereditos}


def julgar(bancada, cartoes, pedido):
    pares = pares_para_julgar(bancada, cartoes)
    guarda = juizes_ia.ler_a_guarda()
    juizes = juizes_escolhidos(bancada, pedido.juizes.split(","))
    return [lido_por(bancada, cartoes, quem, juizes_ia.julgar_todos((guarda, quem, bancada["rubrica"]), pares, pedido.paralelo)) for quem in juizes]


def gravar(bancada, cartoes, gasto, juizes):
    conteudo = {
        "_": MARCA,
        "sobre": "40 Frases a mais em russo (frases-do-russo-a-mais.json): o Cartão do gpt-6-luna com a instrução enxuta e uma segunda resposta do gpt-4o de hoje (o controle), cada um contra o Cartão do gpt-4o de hoje, julgados pelos juízes de assinatura às cegas e com os lados trocados. 'fica_com_o_finalista' é a pergunta do #1045: o finalista não ficou abaixo do controle e não teve mais erros graves que o Cartão de hoje nos mesmos pares.",
        "finalista": FINALISTA,
        "frases": len(bancada["frases"]),
        "gasto": gasto,
        "juizes": juizes,
        "cartoes": [{campo: cartao[campo] for campo in DO_CARTAO} for cartao in cartoes],
    }
    SAIDA.write_text(json.dumps(conteudo, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def linha_do_placar(config, placar):
    numa_ordem_so = placar["numa_ordem_so"]
    return (
        f"  {config}: não perdeu em {placar['ganhou'] + placar['empatou']} de {placar['pares']} {placar['intervalo']}, "
        f"erros graves {placar['erros_graves']} (no de hoje {placar['erros_graves_da_base']}; numa ordem só {numa_ordem_so['candidato']} e {numa_ordem_so['base']})\n"
    )


def contar(juizes, gasto):
    sys.stdout.write(f"Cartões: US$ {gasto['total_usd']:.4f} em {gasto['pedidos']} pedidos, US$ {gasto['novo_usd']:.4f} novos nesta execução\n")
    for quem in juizes:
        sys.stdout.write(f"{quem['id']}: fica com o finalista = {quem['fica_com_o_finalista']}; firmeza dos lados {quem['firmeza_dos_lados']}\n")
        for config, placar in quem["placares"].items():
            sys.stdout.write(linha_do_placar(config, placar))


def argumentos():
    leitor = argparse.ArgumentParser(description="Mais 40 Frases em russo: o gpt-6-luna enxuta e o controle contra o gpt-4o de hoje, julgados pelos juízes de assinatura.")
    leitor.add_argument("--ligar", action="store_true", help="chama o OpenRouter para os Cartões que não estão na guarda")
    leitor.add_argument("--teto-usd", type=float, default=TETO_USD, help="teto do gasto novo nos Cartões")
    leitor.add_argument("--juizes", default="fable-5.2", help="ids dos juízes de assinatura, separados por vírgula")
    leitor.add_argument("--paralelo", type=int, default=3, help="pedidos ao mesmo tempo")
    leitor.add_argument("--sem-juiz", action="store_true", help="só escreve os Cartões")
    return leitor.parse_args()


def main():
    pedido = argumentos()
    bancada = bancada_do_russo()
    cartoes, gasto = escrever(bancada, pedido)
    juizes = [] if pedido.sem_juiz else julgar(bancada, cartoes, pedido)
    gravar(bancada, cartoes, gasto, juizes)
    contar(juizes, gasto)


if __name__ == "__main__":
    main()
