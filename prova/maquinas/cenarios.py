"""Prova da 0.4.59 sobre a 0.4.58 num Anki instalado. python cenarios.py <pacote-0.4.58>"""
import json
import os
import platform
import sys
import time
import traceback

from anki_real import SAIDA, diga, imagens
from complemento.test_pareamento_de_mentira import semear
from conexao import CHAVE, FIM, PACOTES, Conexao, perguntar_ao_abridor

SERIE = "[Context: Série - The Office - S0%dE0%d]"
RESULTADOS = []


def conferir(nome, passou, detalhe=""):
    RESULTADOS.append((nome, bool(passou), str(detalhe)))
    diga("PASSOU" if passou else "FALHOU", "|", nome, "|", detalhe)


def erros_no_registro(mundo):
    return [l[20:220] for l in mundo.registro() if " ERROR " in l]


def sem_midia_faltando(notas):
    return not any(n["faltam"] for n in notas)


def fechar_no_download(mundo, frase, atraso=40):
    """Fecha o Anki com o download de uma foto preso, reabre e termina o Envio."""
    antes = len(mundo.notas())
    mundo.openverse.baixados.atraso = atraso
    ja = len(mundo.openverse.baixados)
    job, _ = mundo.enviar(frase, esperar=False)
    fim = time.monotonic() + 40
    while len(mundo.openverse.baixados) == ja:
        assert time.monotonic() < fim, "o download não começou\n" + mundo.fim_do_log()
        time.sleep(0.05)
    codigo, demorou = mundo.fechar(limite=atraso + 120)
    mundo.openverse.baixados.atraso = 0
    mundo.abrir()
    status = mundo.estado(job)["status"]
    if status in ("partial", "failed"):
        mundo.pedir("POST", "/jobs/retry", {"jobId": job})
    status = mundo.esperar(job)
    return demorou, status, len(mundo.notas()) - antes


def abridor_e_item_de_login(mundo, quando):
    try:
        resposta = perguntar_ao_abridor()
        conferir("%s: o abridor responde ao 'conferir'" % quando, resposta != "sem abridor neste sistema" or sys.platform.startswith("linux"), resposta)
    except Exception as erro:
        conferir("%s: o abridor responde ao 'conferir'" % quando, False, repr(erro))


def atualizacao_e_volta():
    mundo = Conexao("atualizacao")
    try:
        saude = mundo.preparar("0.4.58")
        diga("Anki, Python e programa:", mundo.versao_do_anki())
        conferir("abre com a 0.4.58", mundo.versao_no_disco() == "0.4.58", saude)
        os.makedirs(os.path.join(mundo.dados, "prompts"), exist_ok=True)
        with open(os.path.join(mundo.dados, "prompts", "meu-arquivo.txt"), "w", encoding="utf-8") as a:
            a.write("arquivo da pessoa\n")
        diga("chave:", mundo.pedir("POST", "/ia/openai/chave", {"chave": CHAVE})[0],
             "| teto:", mundo.pedir("POST", "/custos/teto/definir", {"limitUsd": 7})[0],
             "| modelo:", mundo.pedir("POST", "/ia/modelo/escolher", {"modelo": "gpt-4.1-mini"})[0])
        perfil = mundo.pedir("POST", "/anki/profiles", {})[1]["profiles"][0]
        diga("perfil:", mundo.pedir("POST", "/anki/profile", {"profile": perfil})[0])
        if sys.platform in ("win32", "darwin"):
            status, resposta = mundo.pedir("POST", "/abrir-com-o-computador", {"ligado": True})
            conferir("0.4.58: liga 'abrir o Anki com o computador'", status == 200 and resposta.get("ligado"), (status, resposta))
        job1, status1 = mundo.enviar("gave up : She gave up smoking " + SERIE % (1, 1))
        conferir("0.4.58: cria o Cartão", status1 == "completed" and len(mundo.notas()) == 1, status1)
        abridor_e_item_de_login(mundo, "0.4.58")

        config, notas, jobs, foto = mundo.configuracoes(), mundo.notas(), mundo.jobs(), mundo.fotografia()
        try:
            diga("botão Atualizar, com o Anki aberto:", mundo.atualizar_pelo_botao("0.4.59"))
            conferir("instala a 0.4.59 por cima com o Anki aberto", True)
        except AssertionError as erro:
            conferir("instala a 0.4.59 por cima com o Anki aberto", False, erro)
            return
        diga("fechar:", mundo.fechar())
        saude = mundo.abrir()
        conferir("reabre na 0.4.59", saude.get("version", saude.get("versao")) in ("0.4.59", None) and mundo.versao_no_disco() == "0.4.59", saude)
        sumiram = sorted(set(foto) - set(mundo.fotografia()))
        conferir("0.4.59: nenhum arquivo de dados sumiu", not sumiram, "%d arquivos antes; sumiram %s" % (len(foto), sumiram))
        depois = mundo.configuracoes()
        conferir("0.4.59: configuração igual (teto, modelo, chave, perfil, item de login)", depois == config,
                 "" if depois == config else "antes %s depois %s" % (json.dumps(config), json.dumps(depois)))
        conferir("0.4.59: Cartões e Envios iguais", mundo.notas() == notas and mundo.jobs() == jobs, len(notas))
        job2, status2 = mundo.enviar("put off : Don't put off the meeting " + SERIE % (1, 4))
        conferir("0.4.59: cria Cartão novo, sem mídia faltando", status2 == "completed" and len(mundo.notas()) == 2 and sem_midia_faltando(mundo.notas()), status2)
        abridor_e_item_de_login(mundo, "0.4.59")

        for vez in range(1, 4):
            demorou, status, novos = fechar_no_download(mundo, "ran out : We ran out of milk number %d %s" % (vez, SERIE % (2, vez)))
            conferir("0.4.59: fechar no meio do download (%d)" % vez, demorou < 25 and status == "completed" and novos == 1,
                     "fechou em %ss com o download preso por 40s; Envio %s; %d Cartão novo" % (demorou, status, novos))

        mundo.openverse.baixados.atraso = 40
        ja = len(mundo.openverse.baixados)
        pendente, _ = mundo.enviar("bring up : Please bring up the topic " + SERIE % (3, 1), esperar=False)
        while len(mundo.openverse.baixados) == ja:
            time.sleep(0.05)
        diga("fechar com um Envio no meio:", mundo.fechar(limite=160))
        mundo.openverse.baixados.atraso = 0
        mundo.abrir()
        mundo.openverse.baixados.atraso = 8
        config, jobs, notas, foto = mundo.configuracoes(), mundo.jobs(), mundo.notas(), mundo.fotografia()
        diga("volta para a 0.4.58 pelo botão:", mundo.atualizar_pelo_botao("0.4.58"))
        diga("fechar:", mundo.fechar())
        mundo.openverse.baixados.atraso = 0
        sumiram = sorted(set(foto) - set(mundo.fotografia()))
        mundo.abrir()
        conferir("volta à 0.4.58: nenhum arquivo sumiu", mundo.versao_no_disco() == "0.4.58" and not sumiram, sumiram)
        conferir("volta à 0.4.58: configuração igual", mundo.configuracoes() == config, "")
        conferir("volta à 0.4.58: Cartões feitos na 0.4.59 intactos", all(n in mundo.notas() for n in notas), len(notas))
        status = mundo.estado(pendente)["status"]
        if status in ("partial", "failed"):
            mundo.pedir("POST", "/jobs/retry", {"jobId": pendente})
        conferir("volta à 0.4.58: o Envio interrompido pela 0.4.59 termina", mundo.esperar(pendente) == "completed", "")
        _, status3 = mundo.enviar("called off : They called off the game " + SERIE % (3, 2))
        conferir("volta à 0.4.58: cria Cartão novo", status3 == "completed", status3)
        if sys.platform in ("win32", "darwin"):
            mundo.pedir("POST", "/abrir-com-o-computador", {"ligado": False})
        diga("fechar:", mundo.fechar())
        conferir("sem ERROR no registro da Conexão", not erros_no_registro(mundo), sorted(set(erros_no_registro(mundo)))[:5])
        conferir("sem estouro no registro do Anki", not mundo.estouros(), mundo.estouros()[:5])
        diga("saídas de rede bloqueadas:", mundo.bloqueados())
    finally:
        mundo.acabar()


def conversao():
    mundo = Conexao("conversao")
    try:
        mundo.preparar("0.4.59")
        mundo.pedir("POST", "/ia/openai/chave", {"chave": CHAVE})
        grande = mundo.arquivo("grande.jpg")
        mundo.no_anki("import os\nfrom aqt.qt import QImage\nbytes_ = os.urandom(1600 * 1200 * 4)\n"
                      "resultado = QImage(bytes_, 1600, 1200, QImage.Format.Format_RGB32).save(%r, 'JPG', 90)" % grande)
        with open(grande, "rb") as a:
            imagens.JPEG_DE_MENTIRA = a.read()
        diga("foto de teste: 1600x1200,", len(imagens.JPEG_DE_MENTIRA), "bytes")

        class Jpg(dict):
            def get(self, consulta, padrao=None):
                return ["%s%d.jpg" % (consulta.replace(" ", "_"), i) for i in range(4)]

        mundo.openverse.fotos = Jpg()
        saidas = []
        for vez in range(5):
            ja = len(mundo.openverse.baixados)
            job, _ = mundo.enviar("gave up : She gave up smoking number %d" % vez, esperar=False)
            fim = time.monotonic() + 40
            while len(mundo.openverse.baixados) < ja + 3:
                assert time.monotonic() < fim, "o download não começou\n" + mundo.fim_do_log()
                time.sleep(0.01)
            time.sleep(0.05 * vez)
            saidas.append(mundo.fechar(limite=160))
            mundo.abrir()
            if mundo.estado(job)["status"] not in FIM:
                mundo.esperar(job)
        conferir("0.4.59: fechar durante a conversão das fotos, 5 vezes", all(t < 40 for _, t in saidas) and sem_midia_faltando(mundo.notas()) and not mundo.estouros(),
                 "(saída, segundos) %s; %d Cartões; estouros %s" % (saidas, len(mundo.notas()), mundo.estouros()[:3]))
        mundo.fechar()
    finally:
        mundo.acabar()


def duas_pastas():
    mundo = Conexao("duas-pastas")
    try:
        os.makedirs(mundo.dados)
        semear(os.path.join(mundo.dados, "pareamento.json"))
        mundo.instalar(PACOTES["0.4.59"])
        outra = mundo.instalar(PACOTES["0.4.58"], pasta="perpetualminer")

        def arvore():
            return sorted(os.path.relpath(os.path.join(p, n), outra) for p, _, ns in os.walk(outra) for n in ns
                          if "__pycache__" not in p and "user_files" not in p)

        antes = arvore()
        saude = mundo.abrir()
        mundo.no_anki("mw.col.decks.id('Inglês')")
        mundo.pedir("POST", "/ia/openai/chave", {"chave": CHAVE})
        _, status = mundo.enviar("gave up : She gave up smoking")
        aviso = [l[20:220] for l in mundo.registro() if "outra pasta" in l][:1]
        conferir("duas pastas: a 0.4.59 atende, avisa e cria o Cartão", status == "completed" and saude.get("outrasCopias") == 1 and aviso, (saude, status, aviso))
        conferir("duas pastas: a outra pasta fica intacta", set(antes) <= set(arvore()), "")
        mundo.no_anki("a = [x for x in mw.form.menuTools.actions() if x.text().startswith('PerpetualMiner')]\n"
                      "mw.progress.single_shot(100, a[0].trigger, False)")
        time.sleep(3)
        foto = os.path.join(SAIDA, "janela-duas-pastas.png")
        os.makedirs(SAIDA, exist_ok=True)
        diga("janela:", mundo.no_anki(
            "from aqt.qt import QApplication, QLabel\nresultado = []\nfor w in QApplication.topLevelWidgets():\n"
            "    if w.isVisible() and 'PerpetualMiner' in w.windowTitle():\n        w.grab().save(%r)\n"
            "        resultado.append([w.windowTitle(), [l.text() for l in w.findChildren(QLabel) if l.isVisible()]])\n" % foto))
        mundo.fechar()
    finally:
        mundo.acabar()


def principal():
    PACOTES["0.4.58"] = os.path.abspath(sys.argv[1])
    for cenario in (atualizacao_e_volta, conversao, duas_pastas):
        diga("=====", cenario.__name__)
        try:
            cenario()
        except Exception as erro:
            traceback.print_exc()
            conferir("%s terminou" % cenario.__name__, False, repr(erro))
    linhas = ["## Prova 0.4.59 sobre 0.4.58: %s, Anki %s" % (platform.platform(), os.environ.get("PM_ANKI_VERSAO", "?")), "",
              "| Conferência | Resultado | Detalhe |", "|---|---|---|"]
    linhas += ["| %s | %s | %s |" % (n, "passou" if ok else "**FALHOU**", d.replace("|", "/").replace("\n", " ")[:300]) for n, ok, d in RESULTADOS]
    resumo = "\n".join(linhas) + "\n"
    os.makedirs(SAIDA, exist_ok=True)
    with open(os.path.join(SAIDA, "resumo.md"), "w", encoding="utf-8") as a:
        a.write(resumo)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as a:
            a.write(resumo)
    diga("%d conferências, %d falharam" % (len(RESULTADOS), sum(not ok for _, ok, _ in RESULTADOS)))
    sys.exit(0 if all(ok for _, ok, _ in RESULTADOS) else 1)


if __name__ == "__main__":
    principal()
