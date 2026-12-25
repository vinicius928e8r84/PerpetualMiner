import json
import os
import sys
import time

from anki_real import diga
from conexao import CHAVE, Conexao, perguntar_ao_abridor
from conteudo import jsons_que_voltaram_atras, ler_os_jsons
from placar import conferir

SERIE = "[Context: Série - The Office - S0%dE0%d]"
COM_ITEM_DE_LOGIN = sys.platform in ("win32", "darwin")
TEM_ABRIDOR = COM_ITEM_DE_LOGIN


def sem_midia_faltando(notas):
    return not any(n["faltam"] for n in notas)


def terminar(mundo, job):
    if mundo.estado(job)["status"] in ("partial", "failed"):
        mundo.pedir("POST", "/jobs/retry", {"jobId": job})
    return mundo.esperar(job)


def enviar_com_o_download_preso(mundo, frase, atraso):
    mundo.openverse.baixados.atraso = atraso
    ja = len(mundo.openverse.baixados)
    job, _ = mundo.enviar(frase, esperar=False)
    fim = time.monotonic() + 40
    while len(mundo.openverse.baixados) == ja:
        assert time.monotonic() < fim, "o download não começou\n" + mundo.fim_do_log()
        time.sleep(0.05)
    return job


def abridor_responde(mundo, quando):
    if not TEM_ABRIDOR:
        return
    nome = "%s: o abridor responde ao 'conferir'" % quando
    try:
        conferir(nome, True, perguntar_ao_abridor())
    except Exception as erro:
        conferir(nome, False, repr(erro))


def item_de_login(mundo, ligado):
    if not COM_ITEM_DE_LOGIN:
        return
    status, resposta = mundo.pedir("POST", "/abrir-com-o-computador", {"ligado": ligado})
    conferir("'abrir o Anki com o computador' vira %s" % ligado, status == 200 and resposta.get("ligado") is ligado, (status, resposta))


def usar_a_0458(mundo):
    saude = mundo.preparar("0.4.58")
    diga("Anki, Python e programa:", mundo.versao_do_anki())
    conferir("abre com a 0.4.58", mundo.versao_no_disco() == "0.4.58", saude)
    os.makedirs(os.path.join(mundo.dados, "prompts"), exist_ok=True)
    with open(os.path.join(mundo.dados, "prompts", "meu-arquivo.txt"), "w", encoding="utf-8") as a:
        a.write("arquivo da pessoa\n")
    mundo.pedir("POST", "/ia/openai/chave", {"chave": CHAVE})
    mundo.pedir("POST", "/custos/teto/definir", {"limitUsd": 7})
    mundo.pedir("POST", "/ia/modelo/escolher", {"modelo": "gpt-4.1-mini"})
    perfil = mundo.pedir("POST", "/anki/profiles", {})[1]["profiles"][0]
    mundo.pedir("POST", "/anki/profile", {"profile": perfil})
    item_de_login(mundo, True)
    job, status = mundo.enviar("gave up : She gave up smoking " + SERIE % (1, 1))
    conferir("0.4.58: cria o Cartão", status == "completed" and len(mundo.notas()) == 1, status)
    abridor_responde(mundo, "0.4.58")


def retrato(mundo):
    return {"config": mundo.configuracoes(), "notas": mundo.notas(), "envios": mundo.jobs(), "arquivos": mundo.fotografia(), "jsons": ler_os_jsons(mundo.dados)}


def conferir_que_nada_sumiu(quando, antes, mundo):
    sumiram = sorted(a for a in set(antes["arquivos"]) - set(mundo.fotografia()) if not a.endswith(".novo"))
    conferir("%s: nenhum arquivo de dados sumiu" % quando, not sumiram, "%d arquivos antes; sumiram %s" % (len(antes["arquivos"]), sumiram))
    conferir_o_conteudo(quando, antes, mundo)
    depois = mundo.configuracoes()
    detalhe = "" if depois == antes["config"] else "antes %s depois %s" % (json.dumps(antes["config"]), json.dumps(depois))
    conferir("%s: configuração igual (teto, modelo, chave, perfil, item de login)" % quando, depois == antes["config"], detalhe)


def conferir_o_conteudo(quando, antes, mundo):
    ruins = jsons_que_voltaram_atras(antes["jsons"], ler_os_jsons(mundo.dados))
    conferir("%s: nenhum .json voltou atrás no conteúdo" % quando, not ruins, "%d .json comparados; ruins %s" % (len(antes["jsons"]), ruins))


def instalar_por_cima(mundo):
    antes = retrato(mundo)
    nome = "instala a 0.4.59 por cima com o Anki aberto"
    conferir(nome, True, mundo.atualizar_pelo_botao("0.4.59"))
    diga("fechar:", mundo.fechar())
    saude = mundo.abrir()
    conferir("reabre na 0.4.59", mundo.versao_no_disco() == "0.4.59", saude)
    conferir_que_nada_sumiu("0.4.59", antes, mundo)
    conferir("0.4.59: Cartões e Envios iguais", mundo.notas() == antes["notas"] and mundo.jobs() == antes["envios"], len(antes["notas"]))
    _, status = mundo.enviar("put off : Don't put off the meeting " + SERIE % (1, 4))
    notas = mundo.notas()
    conferir("0.4.59: cria Cartão novo, sem mídia faltando", status == "completed" and len(notas) == 2 and sem_midia_faltando(notas), status)
    abridor_responde(mundo, "0.4.59")


def fechar_no_download(mundo, vez):
    antes = len(mundo.notas())
    job = enviar_com_o_download_preso(mundo, "ran out : We ran out of milk number %d %s" % (vez, SERIE % (2, vez)), 40)
    _, demorou = mundo.fechar(limite=160)
    mundo.openverse.baixados.atraso = 0
    mundo.abrir()
    status = terminar(mundo, job)
    novos = len(mundo.notas()) - antes
    detalhe = "fechou em %ss com o download preso por 40s; Envio %s; %d Cartão novo" % (demorou, status, novos)
    conferir("0.4.59: fechar no meio do download (%d)" % vez, (demorou < 25, status, novos) == (True, "completed", 1), detalhe)


def deixar_um_envio_no_meio(mundo):
    job = enviar_com_o_download_preso(mundo, "bring up : Please bring up the topic " + SERIE % (3, 1), 40)
    diga("fechar com um Envio no meio:", mundo.fechar(limite=160))
    mundo.openverse.baixados.atraso = 0
    mundo.abrir()
    return job


def voltar_para_a_0458(mundo):
    pendente = deixar_um_envio_no_meio(mundo)
    mundo.openverse.baixados.atraso = 8
    antes = retrato(mundo)
    diga("volta para a 0.4.58 pelo botão:", mundo.atualizar_pelo_botao("0.4.58"))
    diga("fechar:", mundo.fechar())
    mundo.openverse.baixados.atraso = 0
    mundo.abrir()
    conferir("volta à 0.4.58: a versão no disco", mundo.versao_no_disco() == "0.4.58", mundo.versao_no_disco())
    conferir_que_nada_sumiu("volta à 0.4.58", antes, mundo)
    conferir("volta à 0.4.58: Cartões feitos na 0.4.59 intactos", all(n in mundo.notas() for n in antes["notas"]), len(antes["notas"]))
    conferir("volta à 0.4.58: o Envio interrompido pela 0.4.59 termina", terminar(mundo, pendente) == "completed")
    conferir_o_conteudo("depois do Envio retomado", antes, mundo)
    _, status = mundo.enviar("called off : They called off the game " + SERIE % (3, 2))
    conferir("volta à 0.4.58: cria Cartão novo", status == "completed", status)


def conferir_os_registros(mundo):
    erros = sorted({linha[20:220] for linha in mundo.registro() if " ERROR " in linha})
    conferir("sem ERROR no registro da Conexão", not erros, erros[:5])
    conferir("sem estouro no registro do Anki", not mundo.estouros(), mundo.estouros()[:5])
    diga("saídas de rede bloqueadas:", mundo.bloqueados())


def atualizacao_e_volta():
    mundo = Conexao("atualizacao")
    try:
        usar_a_0458(mundo)
        instalar_por_cima(mundo)
        for vez in (1, 2, 3):
            fechar_no_download(mundo, vez)
        voltar_para_a_0458(mundo)
        item_de_login(mundo, False)
        diga("fechar:", mundo.fechar())
        conferir_os_registros(mundo)
    finally:
        mundo.acabar()
