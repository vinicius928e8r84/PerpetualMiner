import hashlib
import json
import os
import sys
import time

import tela
from anki_real import diga
from mundo import linha, observar
from navegador import baixados, botao, clicar_no_texto, esperar_o_download, texto, visivel

HOST = r"Software\Google\Chrome\NativeMessagingHosts\com.perpetualminer.abridor"
HOST_NO_MAC = os.path.expanduser("~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.perpetualminer.abridor.json")


def soma(caminho):
    with open(caminho, "rb") as arquivo:
        return hashlib.sha256(arquivo.read()).hexdigest()


def baixar(n, p):
    clicar_no_texto(p, "Ligar a Conexão com o Anki")
    linha(1, "aparece Você já tem o Anki?", visivel(p, "Você já tem o Anki?"))
    botao(p, "Já tenho")
    p.wait_for_timeout(1000)
    botao(p, "Ainda não pus a Conexão no Anki")
    linha(2, "abre Pôr a Conexão no Anki", visivel(p, "Pôr a Conexão no Anki"))
    antes = baixados()
    clicar_no_texto(p, "Baixar a Conexão com o Anki")
    pacote = esperar_o_download(antes)
    tela.foto("03-download")
    do_lote = os.path.join(n.extensao, "conexao", "perpetualminer.ankiaddon")
    linha(3, "baixa o .ankiaddon do lote", pacote and soma(pacote) == soma(do_lote), (pacote, soma(do_lote)))
    return pacote or do_lote


def instalar(a, pacote):
    a.abrir_o_pacote(pacote)
    lido = tela.esperar("anki", lambda t: ("Text", "Language") in t, 120)
    tela.foto("04-idioma")
    linha(4, "abrir o arquivo baixado abre o Anki, que pede o idioma", lido, tela.ler()[:20])
    diga("idioma:", tela.escolher_o_idioma("Português Brasileiro"))
    tela.foto("04-idioma-escolhido")
    tela.clicar("anki", ("OK",))
    tela.clicar("anki", ("Yes", "Sim"))
    time.sleep(8)
    tela.foto("04-instalar")
    diga("pergunta da instalação:", tela.ler()[:25])
    tela.clicar("anki", ("Yes", "Sim"), 40)
    time.sleep(4)
    tela.foto("04-instalado")
    diga("depois do Sim:", tela.ler()[:30])
    tela.clicar("anki", ("OK",))


PERGUNTA = "perpetualminer.ankiaddon"


def perguntou(limite=45):
    return tela.esperar("anki", lambda t: any(PERGUNTA in x for _, x in t), limite)


def escolher_portugues():
    lido = tela.esperar("anki", lambda t: ("Text", "Language") in t, 120)
    tela.foto("04-idioma")
    linha(4, "abrir o arquivo baixado abre o Anki, que pede o idioma", lido, tela.ler()[:20])
    diga("idioma:", tela.escolher_o_idioma("Português Brasileiro"))
    tela.foto("04-idioma-escolhido")
    tela.clicar("anki", ("OK",))
    tela.clicar("anki", ("Yes", "Sim"))


def abrir_de_novo(a, pacote):
    tela.foto("04-sem-pergunta")
    diga("avisos do macOS:", tela.ler("usernotificationcenter"))
    observar("no primeiro uso do Anki, abrir o arquivo só abriu o Anki: a pergunta da instalação não veio em 45 s")
    a.esperar_aberto()
    tela.clicar("anki", ("Não",), 3, com="Atualizado")
    a.abrir_o_pacote(pacote)
    com_o_anki_aberto = perguntou()
    observar("abrir o arquivo outra vez, com o Anki aberto: a pergunta", "veio" if com_o_anki_aberto else "não veio")
    tela.foto("04-anki-aberto")
    if com_o_anki_aberto:
        tela.clicar("anki", ("Não",), com=PERGUNTA)
    time.sleep(2)
    a.sair()
    a.abrir_o_pacote(pacote)
    com_o_anki_fechado = perguntou()
    observar("abrir o arquivo com o Anki fechado, já usado uma vez: a pergunta", "veio" if com_o_anki_fechado else "não veio")
    return com_o_anki_fechado


def instalar_no_mac(a, pacote):
    a.abrir_o_pacote(pacote)
    escolher_portugues()
    linha(4, "o Anki pergunta se instala o arquivo", perguntou() or abrir_de_novo(a, pacote), tela.ler()[:25])
    tela.foto("04-instalar")
    tela.clicar("anki", ("Sim",), com=PERGUNTA)
    time.sleep(4)
    tela.foto("04-instalado")
    diga("depois do Sim:", tela.ler()[:30])
    tela.clicar("anki", ("OK",), com="Instalou")


def codigo(a, p):
    inicio = time.time()
    lido = tela.esperar("anki", tela.codigo_na_tela, 60)
    segundos = round(time.time() - inicio, 1)
    a.esperar_aberto()
    tela.foto("05-codigo")
    diga("janelas do Anki:", a.janelas())
    s = a.sobre()
    limpo = s["conta"] is None and s["idioma"] == "pt_BR" and not [b for b in s["baralhos"] if b not in ("Padrão", "PerpetualMiner", "PerpetualMiner::Inglês", "PerpetualMiner::Russo")]
    linha(4, "a Conexão foi instalada num Anki vazio, em português", limpo and os.path.exists(os.path.join(a.pasta, "..", "configuracao.py")), s)
    campo = p.get_by_role("textbox", name="Digite o código que apareceu no Anki")
    campo.wait_for(timeout=30000)
    linha(5, "o código e o campo aparecem sem fechar o Anki nem clicar no Chrome", lido, "%s s depois do OK" % segundos)
    campo.fill(tela.codigo_na_tela(lido))
    botao(p, "Confirmar")
    linha(6, "aparece Achei o Anki e Abrir o Anki sozinho", visivel(p, "Achei o Anki") and visivel(p, "Abrir o Anki sozinho", 5))


def dispensar_a_versao_nova(a):
    if any("Atualiz" in json.dumps(j, ensure_ascii=False) for j in a.janelas()):
        tela.clicar("anki", ("Não", "No"), 5)


def registro_do_abridor():
    if sys.platform == "darwin":
        with open(HOST_NO_MAC, encoding="utf-8") as manifesto:
            return manifesto.read()
    import winreg
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, HOST) as chave:
            return winreg.QueryValue(chave, "")
    except OSError as erro:
        return repr(erro)


def permitir(n, p):
    p.wait_for_timeout(10000)
    linha(7, "10 s depois a tela continua em Permitir abrir o Anki", visivel(p, "Permitir abrir o Anki", 1), texto(p)[-500:])
    n.foto(p, "07")
    diga("registro do abridor:", registro_do_abridor())
    p.bring_to_front()
    botao(p, "Permitir abrir o Anki")
    p.wait_for_timeout(2500)
    tela.foto("08-aviso-do-chrome")
    aceito = tela.clicar("chrome", ("Permitir", "Allow"))
    inicio = time.time()
    seguiu = visivel(p, "Conferir e salvar", 15) or p.get_by_role("heading", name="Configurar a IA dos cartões").count() > 0
    linha(8, "aceito o aviso do Chrome, a tela vai sozinha para a IA dos cartões", aceito and seguiu, (aceito, "%.1f s" % (time.time() - inicio), texto(p)[-700:]))
    tela.foto("08-depois")


def reabrir(a, n, p):
    clicar_no_texto(p, "Ligar a Conexão com o Anki")
    p.wait_for_timeout(1000)
    a.sair()
    inicio = time.time()
    desligou = visivel(p, "Conexão com o Anki: desligada", 40)
    diga("desligada em %.1f s" % (time.time() - inicio), texto(p)[-700:])
    linha(9, "com o Anki fechado aparece Conexão com o Anki: desligada", desligou, "%.1f s" % (time.time() - inicio))
    n.foto(p, "09-desligada")
    botao(p, "Abrir o Anki")
    pid = a.esperar_aberto(90)
    linha(9, "Abrir o Anki, no Chrome, abre o Anki", pid, pid)
    p.wait_for_timeout(8000)
    t = texto(p)
    linha(9, "a tela segue sem repetir a pergunta", "Permitir abrir o Anki" not in t and "Você já tem o Anki?" not in t and "desligada" not in t, t[-700:])
    tela.foto("09-aberto")


def rodar(a, n):
    p = n.boas_vindas()
    codigo_pronto = instalar_e_conectar(a, n, p)
    if codigo_pronto:
        permitir(n, p)
        reabrir(a, n, p)
    p.close()


def instalar_e_conectar(a, n, p):
    (instalar_no_mac if sys.platform == "darwin" else instalar)(a, baixar(n, p))
    codigo(a, p)
    dispensar_a_versao_nova(a)
    return visivel(p, "Abrir o Anki sozinho", 5)
