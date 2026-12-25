import re
import time

import tela
from anki_real import diga
from mundo import com_credito, imagem, linha, sem_o_registro_recente
from navegador import botao, clicar_no_texto, texto, visivel

FRASES = ["The cat is sleeping on the sofa.", "She rode her bicycle to the beach.", "He climbed the mountain before sunrise.", "The farmer is feeding the horses.", "They crossed the old bridge in the rain."]
FALTA = "O baralho “PerpetualMiner::Inglês” ainda não existe no Anki. Ele é criado no primeiro envio; se você já tem outro, escolha-o em Ajustes de envio."
ACABARAM = "As fotos grátis de hoje acabaram."
ESPERA = "esperando o Anki"
APAGAR = "d = mw.col.decks\nd.remove([d.id_for_name('PerpetualMiner::Inglês')])\nmw.reset()\nresultado = [x.name for x in d.all_names_and_ids()]"


def ligar(pop, idioma):
    pop.get_by_role("switch", name="Mineração automática em " + idioma).locator("visible=true").click(force=True)
    pop.wait_for_timeout(1500)


def visto(pop):
    return sem_o_registro_recente(texto(pop))


def idiomas(a, n):
    a.sair()
    pop = n.popup()
    ligar(pop, "russo")
    pop.wait_for_timeout(1500)
    linha(10, "RU ligado com o Anki fechado espera o Anki", ESPERA in visto(pop), visto(pop)[-260:])
    pop.close()
    a.abrir()
    time.sleep(3)
    pop = n.popup()
    linha(11, "com o Anki aberto, o aviso do RU some", ESPERA not in visto(pop), visto(pop)[-260:])
    ligar(pop, "inglês")
    pop.wait_for_timeout(5000)
    ligado = pop.get_by_role("switch", name="Mineração automática em inglês").is_checked()
    linha(12, "o EN fica ligado, sem erro", ligado and ESPERA not in visto(pop), visto(pop)[-260:])
    pop.close()
    a.sair()
    r = n.bolha("13-bolha")["tudo"]
    linha(13, "com o Anki fechado, a bolha mostra Vocabulário de e nenhum idioma espera o Anki", "Vocabulário de" in r and ESPERA not in r, r[:900])
    pop = n.popup()
    ligar(pop, "russo")
    ligar(pop, "inglês")
    pop.close()
    a.abrir()


def chave(n, painel):
    clicar_no_texto(painel, "Configurações", True)
    painel.wait_for_timeout(1500)
    clicar_no_texto(painel, "IA dos cartões")
    painel.wait_for_timeout(1500)
    painel.locator("input[type=password]:visible, input[placeholder*='sk-']:visible").first.fill("sk-proj-chave-de-mentira-0000")
    botao(painel, "Conferir e salvar")
    painel.wait_for_timeout(5000)
    diga("com a chave falsa:", texto(painel)[-900:])


def ir(painel, onde):
    painel.goto(painel.url.split("#")[0] + "#" + onde)
    painel.wait_for_timeout(1500)


def baralho(a, n, painel):
    diga("baralhos depois de apagar:", a.no_anki(APAGAR))
    ir(painel, "anki/baralhos")
    botao(painel, "Atualizar")
    linha(14, "a aba Anki avisa que o baralho ainda não existe", visivel(painel, FALTA, 20), texto(painel)[-600:])
    n.foto(painel, "14")


def enviar(a, n, painel):
    ir(painel, "frases")
    botao(painel, "Minerar frases")
    painel.wait_for_timeout(800)
    clicar_no_texto(painel, "Colar", True)
    painel.locator("textarea:visible").first.fill("\n".join(FRASES))
    painel.wait_for_timeout(1000)
    botao(painel, "Minerar 5 frases")
    painel.wait_for_timeout(2500)
    painel.locator("#sel-pagina").check(force=True)
    painel.wait_for_timeout(800)
    painel.get_by_role("button", name=re.compile("Enviar")).locator("visible=true").last.click()
    parou = visivel(painel, ACABARAM, 200)
    painel.wait_for_timeout(1500)
    ha_botao = painel.get_by_role("button", name="Gerar imagens (pago)", exact=True).locator("visible=true").count()
    linha(15, "o Envio para, avisa e mostra Gerar imagens (pago)", parou and ha_botao == 1, texto(painel)[-900:])
    n.foto(painel, "15-pausa")
    notas, prontos = a.notas(), a.prontos()
    linha(16, "há pelo menos um Cartão pronto, com crédito, durante a pausa", 0 < len(notas) < 5 and len(com_credito(notas)) == len(notas), (len(notas), prontos, len(a.openverse.buscas)))
    painel.wait_for_timeout(20000)
    linha(16, "sem clique, 20 s depois nada foi pago", a.openai.imagens == [] and len(a.notas()) == len(notas) and visivel(painel, ACABARAM, 1))
    linha(16, "o Envio criou de novo o baralho Inglês", "PerpetualMiner::Inglês" in a.sobre()["baralhos"], a.sobre()["baralhos"])
    linha(16, "as fotos NC e ND não foram baixadas", set(a.openverse.baixadas) == {"/foto/livre"}, set(a.openverse.baixadas))
    return len(notas), prontos


def esperar_as_notas(a, painel, quantas, limite=180):
    fim = time.time() + limite
    while time.time() < fim and len(a.notas()) < quantas:
        painel.wait_for_timeout(700)
    painel.wait_for_timeout(4000)
    return a.notas()


def gerada(nota):
    return "Foto:" not in imagem(nota) and "<img" in imagem(nota)


def tudo_na_midia(notas):
    return all(tem for nota in notas for _, tem in nota["midia"])


def pagar(a, n, painel, na_pausa):
    antes, prontos = na_pausa
    painel.bring_to_front()
    painel.get_by_role("button", name="Gerar imagens (pago)", exact=True).locator("visible=true").click()
    notas = esperar_as_notas(a, painel, 5)
    pedidos = [corpo["prompt"] for _, corpo in a.openai.imagens]
    obtido = (len(pedidos), len(set(pedidos)), len(notas), sum(map(gerada, notas)))
    linha("clique pago", "o clique gera só as imagens que faltavam, uma por Termo", obtido == (10 - prontos, 10 - prontos, 5, 5 - antes), (na_pausa, obtido))
    linha("clique pago", "toda a mídia está no Anki e o aviso sai da tela", tudo_na_midia(notas) and not visivel(painel, ACABARAM, 1))
    n.foto(painel, "clique-pago")


def rodar(a, n):
    idiomas(a, n)
    painel = n.painel()
    chave(n, painel)
    baralho(a, n, painel)
    return painel, enviar(a, n, painel)


def fechar_o_envio(painel):
    painel.locator("#modal-resumo-fechar").click()
    painel.locator("#modal-resumo").wait_for(state="hidden")
    painel.wait_for_timeout(500)
    tela.foto("16-envio-fechado")
