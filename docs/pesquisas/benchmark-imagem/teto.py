"""Quem pode gastar e quanto: os tetos por conta, o teto do juiz (P518) e o previsto antes de chamar."""
import json
import sys

from contas import ContaParada
from relato import prontas_de
from rodada import para_o_livro, salvar


def tem_como_chamar(rodada, item):
    conta = rodada.contas[item["conta"]]
    return bool(rodada.caixas) and item["conta"] in rodada.caixas and item["ligado"] and conta.tem_chave and not conta.parada

def reservar(rodada, item, previsto):
    """Sob a trava: separa no teto da conta o pior caso desta chamada, ou diz que não cabe."""
    if not tem_como_chamar(rodada, item):
        return False
    caixa = rodada.caixas[item["conta"]]
    if caixa.reservar(previsto):
        return True
    rodada.avisar("O teto de US$ %.2f da conta %s não cobre tudo: parte das chamadas não saiu. Rode de novo com um teto maior para continuar de onde parou." % (caixa.teto, item["conta"]))
    return False

def reservar_o_juiz(rodada, juiz, previsto):
    """O juiz reserva duas vezes: no teto dele (US$ 4, P518) e no teto da conta em que roda."""
    if not rodada.caixa_do_juiz.reservar(previsto):
        rodada.avisar("O juiz chegou ao teto dele, US$ %.2f (P518): os pares que faltam não foram julgados. Pergunte ao chefe antes de subir." % rodada.caixa_do_juiz.teto)
        return False
    if reservar(rodada, juiz, previsto):
        return True
    rodada.caixa_do_juiz.pagar(0.0, previsto)
    return False

def reserva(rodada, modelo):
    """Quanto o teto separa para uma imagem: o pior caso conhecido ou o mais caro já medido, o que for maior."""
    medidos = [l["usd"] for l in rodada.livro if l["tipo"] == "imagem" and l["modelo"] == modelo["id"]]
    return max([modelo.get("usd_no_pior_caso", modelo["usd_por_imagem"]), *medidos])

def custo_da_falha(erro):
    """O que a conta cobrou numa chamada que respondeu e mesmo assim falhou (sem imagem, JSON quebrado)."""
    return getattr(erro, "usd", None) or 0.0

def anotar_a_falha(rodada, item, erro):
    if isinstance(erro, ContaParada):
        rodada.contas[item["conta"]].parada = str(erro)
        rodada.avisar("A conta %s recusou e não foi mais chamada: %s" % (item["conta"], erro))
    return str(erro)[:300] or type(erro).__name__

def depois_de_pagar(rodada, guarda, chave, linha, reservado):
    """Sob a trava: anota no livro, grava a linha, paga o que saiu de verdade e solta a reserva."""
    registro = para_o_livro(linha, "juiz" if guarda is rodada.vereditos else "imagem", linha["conta"])
    rodada.livro.append(registro)
    rodada.mundo.pasta.mkdir(parents=True, exist_ok=True)
    with rodada.mundo.livro.open("a", encoding="utf-8") as livro:
        livro.write(json.dumps(registro, ensure_ascii=False) + "\n")
    guarda[chave] = linha
    rodada.caixas[linha["conta"]].pagar(linha.get("usd"), reservado)
    salvar(rodada)

def imagens_que_faltam(rodada):
    """Os modelos, um por imagem que ainda vai ser pedida nesta rodada."""
    return [m for c, m in rodada.plano.pares() if not rodada.pronta(c["id"], m["id"]) and tem_como_chamar(rodada, m)]

def pares_que_faltam(rodada):
    """Quantos pares o juiz forte ainda vai julgar, contando os candidatos que esta rodada vai gerar."""
    juiz = rodada.plano.tabela["juiz"]
    if not rodada.com_juiz or not tem_como_chamar(rodada, juiz):
        return 0
    julgaveis = [m for m in rodada.plano.julgados if tem_como_chamar(rodada, m) or prontas_de(rodada, m)]
    return sum(1 for c in rodada.plano.cartoes for m in julgaveis if rodada.plano.entra(c, m) and (c["id"], m["id"]) not in rodada.vereditos)

def previsto(rodada):
    """Por conta, pelo preço de tabela no pior caso conhecido: o que falta gerar e o que falta julgar."""
    juiz = rodada.plano.tabela["juiz"]
    por_conta = {nome: {"imagens": 0.0, "chamadas": 0, "juiz": 0.0, "pares": 0} for nome in rodada.plano.tabela["contas"]}
    for modelo in imagens_que_faltam(rodada):
        por_conta[modelo["conta"]]["imagens"] += reserva(rodada, modelo)
        por_conta[modelo["conta"]]["chamadas"] += 1
    pares = pares_que_faltam(rodada)
    por_conta[juiz["conta"]].update(pares=pares, juiz=pares * juiz["usd_por_par"])
    return por_conta

def tetos_pedidos(args, guardados, contas):
    """--teto conta=US$, uma vez por conta. A soma não passa do TETO_USD do arquivo de chaves."""
    if not args.teto:
        sys.exit("--gastar pede --teto <conta>=<US$> (por exemplo --teto openrouter=8 --teto fal=8.9).")
    tetos = {}
    for pedido in args.teto:
        nome, _, valor = pedido.partition("=")
        if nome not in contas or not valor:
            sys.exit("--teto %r: use <conta>=<US$>, com conta em %s." % (pedido, ", ".join(contas)))
        tetos[nome] = float(valor)
    teto_do_dono = float(guardados.get("TETO_USD") or "inf")
    if sum(tetos.values()) > teto_do_dono:
        sys.exit("Os tetos somam US$ %.2f e passam do TETO_USD do arquivo de chaves (%.2f). Nada foi chamado." % (sum(tetos.values()), teto_do_dono))
    return tetos

def conferir_antes_de_gastar(rodada):
    """Sai sem chamar nada se não há chave, se falta prompt do motor ou se o previsto passa do teto de uma conta."""
    if not any(conta.tem_chave for conta in rodada.contas.values()):
        sys.exit("Sem chave: faltam OPENROUTER_API_KEY e FAL_KEY (arquivo de #1042 ou ambiente). Nada foi chamado.")
    sem_prompt = [c["id"] for c in rodada.plano.cartoes if c["id"] not in rodada.plano.gravados]
    if sem_prompt:
        sys.exit("Faltam os prompts do motor de %s: rode prompts_do_motor.py antes. Nada foi chamado." % ", ".join(sem_prompt))
    passou = False
    for nome, conta in previsto(rodada).items():
        caixa = rodada.caixas.get(nome)
        if caixa is None:
            continue
        total = conta["imagens"] + conta["juiz"]
        print("%s: %d imagens (US$ %.2f) + %d pares do juiz (US$ %.2f); já gasto US$ %.4f; teto US$ %.2f%s" % (
            nome, conta["chamadas"], conta["imagens"], conta["pares"], conta["juiz"], caixa.gasto, caixa.teto,
            "" if caixa.cabe(total) else "  <- PASSA DO TETO"))
        passou = passou or not caixa.cabe(total)
    juiz, caixa = previsto(rodada)[rodada.plano.tabela["juiz"]["conta"]], rodada.caixa_do_juiz
    print("juiz: %d pares (US$ %.2f); já gasto US$ %.4f; teto do juiz US$ %.2f%s" % (
        juiz["pares"], juiz["juiz"], caixa.gasto, caixa.teto, "" if caixa.cabe(juiz["juiz"]) else "  <- PASSA DO TETO DO JUIZ"))
    if not caixa.cabe(juiz["juiz"]):
        sys.exit("O juiz passaria do teto dele (P518: perguntar ao chefe antes). Nada foi chamado.")
    if passou:
        sys.exit("O previsto pelo preço de tabela (no pior caso conhecido) passa do teto; nada foi chamado. Use --fase, --modelos ou --sem-juiz.")
