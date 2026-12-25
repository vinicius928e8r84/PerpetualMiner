import os
import re
import time

import tela
from anki_real import SAIDA, diga
from mundo import linha

LER = """(()=>{const l=document.querySelector('a[href*="fotos.exemplo"]');if(!l)return null;const d=l.parentElement,s=getComputedStyle(d),i=document.querySelector('img'),r=l.getBoundingClientRect();
return {texto:d.innerText,corDoLink:getComputedStyle(l).color,opacidade:s.opacity,fundo:getComputedStyle(document.body).backgroundColor,abaixo:d.getBoundingClientRect().top>=i.getBoundingClientRect().bottom-1,foto:i.naturalWidth,x:r.x+r.width/2,y:r.y+r.height/2}})()"""
VER = "(()=>{document.querySelector('a[href*=\"fotos.exemplo\"]').scrollIntoView({block:'center'});return 1})()"


def js(a, codigo):
    a.no_anki("aqt._r = None\naqt._previa._web.page().runJavaScript(%r, lambda r: setattr(aqt, '_r', [r]))" % codigo)
    fim = time.time() + 15
    while time.time() < fim:
        r = a.no_anki("resultado = aqt._r")
        if r:
            return r[0]
        time.sleep(0.3)
    return None


def abrir_a_previa(a):
    a.no_anki("aqt._nav = aqt.dialogs.open('Browser', mw)\naqt._nav.search_for('deck:*')")
    time.sleep(3)
    a.no_anki("aqt._nav.table.select_single_card(mw.col.find_cards('fotos.exemplo')[0])")
    time.sleep(2)
    a.no_anki("aqt._nav.onTogglePreview()")
    time.sleep(4)
    assert a.no_anki("resultado = aqt._nav._previewer is not None"), "a prévia do Anki não abriu"
    a.no_anki("p = aqt._previa = aqt._nav._previewer\np.move(200, 0)\np.resize(560, 700)\np._state = 'answer'\np.render_card()\np.raise_()\np.activateWindow()")
    time.sleep(4)


def contraste(v):
    def numeros(c):
        return [float(x) for x in re.findall(r"[\d.]+", c)][:3]

    def canal(x):
        return x / 3294.6 if x <= 10.31 else ((x / 255 + .055) / 1.055) ** 2.4

    def luz(c):
        return sum(peso * canal(x) for peso, x in zip((.2126, .7152, .0722), c))
    fundo, opaco = numeros(v["fundo"]), float(v["opacidade"])
    cor = [x * opaco + y * (1 - opaco) for x, y in zip(numeros(v["corDoLink"]), fundo)]
    claro, escuro = sorted((luz(cor), luz(fundo)), reverse=True)
    return round((claro + .05) / (escuro + .05), 1)


def nos_temas(a):
    for nome, tema in (("claro", "LIGHT"), ("escuro", "DARK")):
        a.no_anki("from aqt.theme import Theme\nmw.set_theme(Theme.%s)" % tema)
        time.sleep(4)
        js(a, VER)
        v = js(a, LER)
        if nome == "claro":
            linha(17, "embaixo da foto há autor e licença", v and v["abaixo"] and v["foto"] > 0 and v["texto"] == "Foto: Maria <b>Exemplo</b> · CC BY-SA 2.0", v)
        linha(18, "contraste do crédito no tema %s" % nome, v and contraste(v) >= 4.5, v and contraste(v))
        tela.foto("18-" + nome)
        a.no_anki("resultado = aqt._previa.grab().save(%r)" % os.path.join(SAIDA, "18-cartao-%s.png" % nome))


def titulos():
    return [(tela.processo(j), j.window_text()) for j in tela.Desktop(backend="uia").windows()]


def enderecos():
    achados = []
    for programa in ("msedge", "chrome"):
        achados += [p.get_value() for _, p in tela.dentro(programa, ("Edit",)) if "fotos.exemplo" in (p.get_value() or "")]
    return achados


def esperar_o_navegador(antes):
    fim = time.time() + 90
    while True:
        novas = [t for t in titulos() if t not in antes]
        achados = enderecos()
        abriu = any("fotos.exemplo" in x for x in achados + [t for _, t in novas])
        if abriu or time.time() > fim:
            return novas, achados
        time.sleep(2)


def tirar_a_boas_vindas_do_edge():
    import winreg
    with winreg.CreateKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Policies\Microsoft\Edge") as chave:
        winreg.SetValueEx(chave, "HideFirstRunExperience", 0, winreg.REG_DWORD, 1)


def recusar_a_versao_nova_do_anki(a):
    titulo = a.no_anki("from aqt.qt import QApplication, QDialog\nw = QApplication.activeModalWidget()\nresultado = w and (w.windowTitle() + ' ' + str(getattr(w, 'text', str)()))\nif isinstance(w, QDialog): w.reject()")
    if titulo:
        diga("janela do Anki fechada antes do clique:", titulo)
        time.sleep(2)


def deixar_a_previa_na_frente(a):
    for janela in tela.janelas("chrome"):
        janela.minimize()
    a.no_anki("aqt._previa.raise_()\naqt._previa.activateWindow()")
    time.sleep(2)


def clique(a):
    tirar_a_boas_vindas_do_edge()
    recusar_a_versao_nova_do_anki(a)
    deixar_a_previa_na_frente(a)
    js(a, VER)
    v = js(a, LER)
    ponto = a.no_anki("from aqt.qt import QPoint\nw = aqt._previa._web\nz = w.zoomFactor()\ng = w.mapToGlobal(QPoint(int(%r * z), int(%r * z)))\nr = w.devicePixelRatioF()\nresultado = [g.x() * r, g.y() * r]" % (v["x"], v["y"]))
    dono = tela.processo(tela.Desktop(backend="uia").from_point(int(ponto[0]), int(ponto[1])))
    assert dono.startswith(("anki", "python", "qtwebengine")), "o ponto do clique está em %r, e não no Anki" % dono
    antes = titulos()
    tela.foto("19-antes")
    tela.clicar_no_ponto(*ponto)
    novas, achados = esperar_o_navegador(antes)
    tela.foto("19-navegador")
    diga("janelas novas:", novas)
    linha(19, "o clique do mouse no autor abre a página da foto no navegador", any("fotos.exemplo" in x for x in achados + [t for _, t in novas]), (ponto, novas, achados))
    linha(19, "o Cartão continua no Anki", js(a, LER))


def rodar(a):
    abrir_a_previa(a)
    try:
        nos_temas(a)
        clique(a)
    finally:
        a.no_anki("aqt._nav.close()")
        tela.foto("19-fim")
