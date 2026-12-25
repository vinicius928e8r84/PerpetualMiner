import os
import pathlib

import tela
from anki_real import diga
from mundo import linha
from navegador import PACOTE, juntas
from parte2e3 import ligar
from servicos import paginas

RARA = "A última legenda ficou de fora: a palavra nova é rara para o nível iniciante."
NOVO = "Ctrl+Alt+Shift+S"


def raizes():
    pasta = os.path.join(PACOTE, "paginas")
    return (("http", paginas(pasta)), ("arquivo", pathlib.Path(pasta).as_uri() + "/"))


def circulo(p):
    alvo = p.get_by_role("button", name="Sem suporte · Pedir este site", exact=True)
    try:
        alvo.wait_for(timeout=8000)
        alvo.hover()
        p.wait_for_timeout(800)
        return True
    except Exception:
        return False


def sem_legenda(n, painel, tipo, raiz):
    p = n.contexto.new_page()
    p.goto(raiz + "sem-legenda.html")
    p.wait_for_timeout(4000)
    tocando = p.evaluate("(()=>{const v=document.querySelector('video');return !v.paused&&v.currentTime>0})()")
    p.bring_to_front()
    tela.focar("chrome")
    p.mouse.click(900, 300)
    tela.teclar("%s")
    p.wait_for_timeout(1500)
    p.keyboard.press("Escape")
    linha(20, "(%s) Alt+S do teclado, sem seleção, vira o círculo com o nome" % tipo, tocando and circulo(p), {"tocando": tocando})
    tela.foto("20-" + tipo)
    p.mouse.move(900, 20)
    p.locator("p").first.click(click_count=3)
    tela.teclar("%s")
    p.wait_for_timeout(2500)
    r = n.bolha("21-" + tipo)
    linha(21, "(%s) a frase selecionada está em Últimas mineradas" % tipo, "Every lantern along the pier" in r["tudo"], r["tudo"][-400:])
    if tipo == "http":
        atalho(n, painel, p)
    p.close()


def gravar_atalho(painel, teclas):
    painel.bring_to_front()
    painel.goto(painel.url.split("#")[0] + "#configuracoes/atalhos")
    painel.wait_for_timeout(1500)
    grupo = painel.locator("#cfg-atalhos").get_by_role("group", name="Minerar", exact=True)
    tela.focar("chrome")
    grupo.get_by_role("button", name="Gravar atalho").click()
    tela.teclar(teclas)
    painel.wait_for_timeout(1000)
    return juntas(grupo.locator("kbd").first.inner_text())


def atalho(n, painel, p):
    gravado = gravar_atalho(painel, "^%+s")
    p.bring_to_front()
    r = n.bolha("22")
    os_dois = all(NOVO in juntas(r[k]) for k in ("aviso", "rodape"))
    linha(22, "o aviso e o rodapé mostram o atalho novo, sem corte", os_dois and r["cortes"][:2] == [[0, 0], [0, 0]], (gravado, r["aviso"], r["rodape"], r["cortes"]))
    diga("atalho de volta:", gravar_atalho(painel, "%s"))


def com_legenda(n, tipo, raiz):
    p = n.contexto.new_page()
    p.goto(raiz + "com-legenda.html")
    p.bring_to_front()
    p.wait_for_timeout(10000)
    r = n.bolha("23-" + tipo)
    linha(23, "(%s) a última legenda ficou de fora" % tipo, r["ultima"] == RARA and r["cortes"][2] == [0, 0], (r["ultima"], r["cortes"], r["tudo"][:500]))
    p.close()


def rodar(n, painel):
    for tipo, raiz in raizes():
        sem_legenda(n, painel, tipo, raiz)
    pop = n.popup()
    ligar(pop, "inglês")
    pop.wait_for_timeout(3000)
    pop.close()
    for tipo, raiz in raizes():
        com_legenda(n, tipo, raiz)
