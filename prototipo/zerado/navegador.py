import functools
import http.server
import os
import re
import sys
import tempfile
import threading
import time

from playwright.sync_api import TimeoutError as Demorou
from playwright.sync_api import sync_playwright

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MAC = sys.platform == "darwin"
LEGENDA = "The quiet harbor woke before the gulls did."
LINK_DO_ANKI = "macOS 13+ (Apple Silicon)" if MAC else "Windows 10+ (x64)"
TOCAR = """async () => {
  const tela = document.createElement('canvas');
  tela.getContext('2d').fillRect(0, 0, 1, 1);
  const video = document.querySelector('video');
  video.srcObject = tela.captureStream();
  await video.play();
}"""
CAIXA_DA_PALAVRA = """() => {
  const no = document.querySelector('#legenda').firstChild, faixa = document.createRange();
  const inicio = no.data.indexOf('harbor');
  faixa.setStart(no, inicio);
  faixa.setEnd(no, inicio + 6);
  const { x, y, width, height } = faixa.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}"""


class SemBarulho(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        return


def servir():
    pasta = os.path.join(RAIZ, "e2e", "pages")
    servidor = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(SemBarulho, directory=pasta))
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    return "http://127.0.0.1:%d/player.html" % servidor.server_address[1]


class Navegador:
    def __init__(self, diario, baixados):
        self.diario, self.baixados = diario, baixados
        os.makedirs(baixados, exist_ok=True)
        self.playwright = sync_playwright().start()
        self.contexto = self.playwright.chromium.launch_persistent_context(
            tempfile.mkdtemp(prefix="pm-zerado-"), channel="chromium", headless=False, no_viewport=True, locale="pt-BR",
            args=["--disable-extensions-except=" + RAIZ, "--load-extension=" + RAIZ, "--window-size=1000,720", "--window-position=0,0"])
        self.contexto.set_default_timeout(20000)
        self.painel = self.aba_da_instalacao()

    def aba_da_instalacao(self):
        for _ in range(60):
            achada = next((p for p in self.contexto.pages if "painel.html" in p.url), None)
            if achada:
                return achada
            self.contexto.pages[0].wait_for_timeout(500)
        raise RuntimeError("a instalação não abriu a aba")

    def guardadas(self):
        return self.painel.evaluate("async () => (await chrome.storage.local.get({ frases: [] })).frases.map(f => f.texto)")

    def tocar(self, alvo, texto, onde="chrome"):
        self.diario.toque(texto, onde=onde)
        alvo.click()

    def minerar(self, entrada):
        self.painel.wait_for_function("document.querySelector('#bv-titulo')?.textContent")
        self.diario.viu("A extensão abriu sozinha: " + self.painel.locator("#bv-titulo").inner_text())
        self.video = self.contexto.new_page()
        self.video.goto(servir())
        self.video.evaluate(TOCAR)
        self.video.wait_for_timeout(3000)
        if entrada == "palavra":
            self.pela_palavra()
        else:
            self.pelo_botao()
        self.depois_de_minerar()

    def pelo_botao(self):
        self.video.locator("video").hover()
        self.tocar(self.video.get_by_role("button", name=re.compile("^Minerar legenda")), "Botãozinho no vídeo")

    def pela_palavra(self):
        lugar = self.video.evaluate(CAIXA_DA_PALAVRA)
        self.diario.toque("Clicar na palavra harbor da legenda")
        self.video.mouse.click(lugar["x"], lugar["y"])
        self.video.wait_for_timeout(2000)
        if not self.guardadas():
            self.diario.travou("Clicar na palavra não fez nada")
        self.diario.toque("Clique duplo para selecionar a palavra")
        self.video.mouse.dblclick(lugar["x"], lugar["y"])
        self.diario.digitou("Atalho Alt+S", 2)
        self.video.keyboard.press("Alt+KeyS")

    def depois_de_minerar(self):
        self.video.wait_for_timeout(1000)
        aviso = self.video.locator(".pm-estado").first
        self.diario.viu("Aviso: " + " / ".join(aviso.inner_text().split("\n")))
        self.diario.nota("Guardado: %s" % self.guardadas())
        self.diario.nota("Botões no aviso: %s" % aviso.get_by_role("button").all_inner_texts())
        self.video.wait_for_timeout(8000)
        self.diario.travou("O aviso sumiu e nada diz qual é o próximo passo; a pessoa precisa achar a outra aba sozinha")

    def ate_o_passo_do_anki(self):
        self.diario.toque("Voltar para a aba da configuração")
        self.painel.bring_to_front()
        self.tocar(self.painel.get_by_role("button", name="Começar", exact=True), "Começar")
        for _ in range(6):
            titulo = self.painel.locator("#bv-titulo").inner_text()
            self.diario.viu("Passo: " + titulo)
            if titulo == "Ligar a Conexão com o Anki":
                return
            agora_nao = self.painel.locator("#bv-rodape").get_by_role("button", name="Agora não", exact=True)
            pular = agora_nao if agora_nao.count() else self.painel.locator("#bv-rodape").get_by_role("button", name="Continuar", exact=True)
            self.tocar(pular, pular.inner_text() + ", em " + titulo)
        raise RuntimeError("não cheguei ao passo do Anki")

    def baixar(self, pagina, alvo, texto):
        with pagina.expect_download(timeout=60000) as espera:
            self.tocar(alvo, texto)
        desde, baixado = time.time(), espera.value
        caminho = os.path.join(self.baixados, baixado.suggested_filename)
        baixado.save_as(caminho)
        self.diario.espera("Baixar %s, %.0f MB" % (baixado.suggested_filename, os.path.getsize(caminho) / 1e6), desde)
        return caminho

    def baixar_o_anki(self):
        self.tocar(self.painel.locator("#bv4-anki-nao-tenho"), "Não tenho")
        with self.contexto.expect_page() as nova:
            self.tocar(self.painel.locator("#bv4-anki-baixar"), "Baixar o Anki")
        site = nova.value
        site.wait_for_load_state()
        self.diario.viu("Site do Anki: " + site.title())
        self.tocar(site.get_by_role("link", name="Download Anki").first, "Download Anki, no site")
        site.wait_for_timeout(1000)
        return self.baixar(site, site.get_by_role("link", name=LINK_DO_ANKI).first, LINK_DO_ANKI + ", no site")

    def baixar_a_conexao(self):
        self.diario.toque("Voltar ao Chrome, na aba da configuração")
        self.painel.bring_to_front()
        baixar = self.painel.locator("#bv4-passo-titulo").locator("xpath=..").get_by_role("link", name="Baixar a Conexão com o Anki")
        if not baixar.is_visible():
            self.diario.travou("O botão de baixar a Conexão não está na tela; é preciso abrir o passo na lista")
            self.tocar(self.painel.locator(".pc-lista").get_by_role("button", name="Pôr a Conexão no Anki"), "Pôr a Conexão no Anki, na lista")
        return self.baixar(self.painel, baixar, "Baixar a Conexão com o Anki")

    def pedir_o_codigo(self):
        self.diario.toque("Voltar ao Chrome")
        self.painel.bring_to_front()
        conectar = self.painel.locator("#bv4-pareamento").get_by_role("button", name="Conectar", exact=True)
        desde = time.time()
        conectar.wait_for(timeout=90000)
        self.diario.espera("A tela percebeu o Anki", desde)
        self.tocar(conectar, "Conectar")

    def digitar_o_codigo(self, codigo):
        campo = self.painel.locator("#painel-pareamento-campo")
        self.diario.toque("Voltar ao Chrome para digitar o código")
        self.painel.bring_to_front()
        campo.fill(codigo)
        self.diario.digitou("O código que está no Anki", len(codigo.replace("-", "")))
        self.tocar(self.painel.get_by_role("button", name="Confirmar", exact=True), "Confirmar")
        return self.conectou()

    def conectou(self):
        try:
            self.painel.wait_for_function("PerpetualMiner.ConexaoAnki.pareamento() === 'pareada'", timeout=30000)
        except Demorou:
            self.diario.travou("Não conectou: %s" % self.painel.evaluate("PerpetualMiner.ConexaoAnki.pareamento()"))
            return False
        self.diario.viu("Conectado")
        return True

    def fechar(self):
        self.contexto.close()
        self.playwright.stop()
