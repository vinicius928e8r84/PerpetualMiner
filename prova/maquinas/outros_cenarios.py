import os
import time

from anki_real import SAIDA, diga, imagens
from complemento.test_pareamento_de_mentira import semear
from conexao import CHAVE, FIM, PACOTES, Conexao
from ida_e_volta import sem_midia_faltando
from placar import conferir


class FotosEmJpeg(dict):
    def get(self, consulta, padrao=None):
        return ["%s%d.jpg" % (consulta.replace(" ", "_"), i) for i in range(4)]


def usar_foto_grande(mundo):
    grande = mundo.arquivo("grande.jpg")
    mundo.no_anki("import os\nfrom aqt.qt import QImage\nruido = os.urandom(1600 * 1200 * 4)\n"
                  "resultado = QImage(ruido, 1600, 1200, QImage.Format.Format_RGB32).save(%r, 'JPG', 90)" % grande)
    with open(grande, "rb") as a:
        imagens.JPEG_DE_MENTIRA = a.read()
    diga("foto de teste: 1600x1200,", len(imagens.JPEG_DE_MENTIRA), "bytes")
    mundo.openverse.fotos = FotosEmJpeg()


def fechar_na_conversao(mundo, vez):
    ja = len(mundo.openverse.baixados)
    job, _ = mundo.enviar("gave up : She gave up smoking number %d" % vez, esperar=False)
    fim = time.monotonic() + 40
    while len(mundo.openverse.baixados) < ja + 3:
        assert time.monotonic() < fim, "o download não começou\n" + mundo.fim_do_log()
        time.sleep(0.01)
    time.sleep(0.05 * vez)
    saida = mundo.fechar(limite=160)
    mundo.abrir()
    if mundo.estado(job)["status"] not in FIM:
        mundo.esperar(job)
    return saida


def conversao():
    mundo = Conexao("conversao")
    try:
        mundo.preparar("0.4.59")
        mundo.pedir("POST", "/ia/openai/chave", {"chave": CHAVE})
        usar_foto_grande(mundo)
        saidas = [fechar_na_conversao(mundo, vez) for vez in range(5)]
        rapidas = all(demorou < 40 for _, demorou in saidas)
        notas, estouros = mundo.notas(), mundo.estouros()
        detalhe = "(saída, segundos) %s; %d Cartões; estouros %s" % (saidas, len(notas), estouros[:3])
        conferir("0.4.59: fechar durante a conversão das fotos, 5 vezes", (rapidas, sem_midia_faltando(notas), estouros) == (True, True, []), detalhe)
        mundo.fechar()
    finally:
        mundo.acabar()


def arvore_do_pacote(pasta):
    return sorted(os.path.relpath(os.path.join(p, n), pasta) for p, _, nomes in os.walk(pasta) for n in nomes
                  if "__pycache__" not in p and "user_files" not in p)


def fotografar_a_janela(mundo):
    mundo.no_anki("a = [x for x in mw.form.menuTools.actions() if x.text().startswith('PerpetualMiner')]\n"
                  "mw.progress.single_shot(100, a[0].trigger, False)")
    time.sleep(3)
    foto = os.path.join(SAIDA, "janela-duas-pastas.png")
    os.makedirs(SAIDA, exist_ok=True)
    diga("janela:", mundo.no_anki(
        "from aqt.qt import QApplication, QLabel\nresultado = []\nfor w in QApplication.topLevelWidgets():\n"
        "    if w.isVisible() and 'PerpetualMiner' in w.windowTitle():\n        w.grab().save(%r)\n"
        "        resultado.append([w.windowTitle(), [l.text() for l in w.findChildren(QLabel) if l.isVisible()]])\n" % foto))


def usar_com_duas_pastas(mundo, outra):
    antes = arvore_do_pacote(outra)
    saude = mundo.abrir()
    mundo.no_anki("mw.col.decks.id('Inglês')")
    mundo.pedir("POST", "/ia/openai/chave", {"chave": CHAVE})
    _, status = mundo.enviar("gave up : She gave up smoking")
    aviso = [linha[20:220] for linha in mundo.registro() if "outra pasta" in linha][:1]
    atendeu = (status, saude.get("outrasCopias"), len(aviso)) == ("completed", 1, 1)
    conferir("duas pastas: a 0.4.59 atende, avisa e cria o Cartão", atendeu, (saude, status, aviso))
    conferir("duas pastas: a outra pasta fica intacta", set(antes) <= set(arvore_do_pacote(outra)))
    fotografar_a_janela(mundo)


def duas_pastas():
    mundo = Conexao("duas-pastas")
    try:
        os.makedirs(mundo.dados)
        semear(os.path.join(mundo.dados, "pareamento.json"))
        mundo.instalar(PACOTES["0.4.59"])
        usar_com_duas_pastas(mundo, mundo.instalar(PACOTES["0.4.58"], pasta="perpetualminer"))
        mundo.fechar()
    finally:
        mundo.acabar()
