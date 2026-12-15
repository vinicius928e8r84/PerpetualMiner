"""As chamadas pagas: uma imagem por Cartão e modelo, e um par por Cartão para o juiz forte."""
import threading
import time
from concurrent.futures import ThreadPoolExecutor

from adaptadores import ADAPTADORES
from juiz import julgar
from rodada import AQUI, SIMULADO
from teto import anotar_a_falha, custo_da_falha, depois_de_pagar, reserva, reservar, reservar_o_juiz

LINHAS_PARALELAS = 12

FALHAS_SEGUIDAS = 2

CHAMADAS_POR_MINUTO_DO_JUIZ = 17

MOLDE = (
    'A simple, clear picture that shows the meaning of "{termo}" as used in the sentence: '
    '"{frase}" One everyday scene, one main subject, no text, no letters, no captions.'
)


def prompt_de(cartao, gravados, modelo=None):
    """O prompt que o motor escreveu; o MOLDE só quando falta, ou quando a combinação pede ("prompt": "molde")."""
    molde = MOLDE.format(termo=cartao["termo"], frase=cartao["frase"])
    if modelo and modelo.get("prompt") == "molde":
        return molde
    return gravados.get(cartao["id"]) or molde

def gravar(rodada, linha, imagem):
    pasta = rodada.mundo.pasta / linha["modelo"]
    pasta.mkdir(parents=True, exist_ok=True)
    destino = pasta / ("%s.%s" % (linha["cartao"], imagem.extensao))
    destino.write_bytes(imagem.dados)
    return destino.relative_to(AQUI).as_posix()

def chamar_o_modelo(rodada, cartao, modelo):
    """A única função que paga por imagem. A falha fica escrita na linha e o benchmark segue."""
    prompt = prompt_de(cartao, rodada.plano.gravados, modelo)
    linha = {"cartao": cartao["id"], "modelo": modelo["id"], "conta": modelo["conta"], "status": "falhou",
             "arquivo": None, "usd": 0.0, "prompt": prompt}
    try:
        imagem = ADAPTADORES[modelo["adaptador"]](modelo, prompt, rodada.contas[modelo["conta"]])
    except Exception as erro:
        linha.update(erro=anotar_a_falha(rodada, modelo, erro), usd=custo_da_falha(erro))
        return linha
    usd = imagem.usd if imagem.usd_medido else modelo["usd_por_imagem"]
    linha.update(status=rodada.mundo.status, arquivo=gravar(rodada, linha, imagem), segundos=imagem.segundos,
                 usd=usd, usd_medido=imagem.usd_medido, usage=imagem.usage)
    return linha

def imagens_do_modelo(rodada, modelo, cartoes):
    """Um modelo, Cartão a Cartão. Para depois de FALHAS_SEGUIDAS falhas: o modelo provavelmente não serve."""
    seguidas = 0
    for cartao in cartoes:
        chave, previsto = (cartao["id"], modelo["id"]), reserva(rodada, modelo)
        with rodada.trava:
            if rodada.pronta(*chave) or not reservar(rodada, modelo, previsto):
                continue
        linha = chamar_o_modelo(rodada, cartao, modelo)
        with rodada.trava:
            depois_de_pagar(rodada, rodada.imagens, chave, linha, previsto)
        seguidas = seguidas + 1 if linha["status"] == "falhou" else 0
        print("  %-24s %-6s %-7s US$ %.4f %s" % (modelo["id"], cartao["id"], linha["status"], linha["usd"] or 0, linha.get("erro", "")[:120]), flush=True)
        if seguidas >= FALHAS_SEGUIDAS:
            rodada.avisar("%s falhou %d vezes seguidas e parou: %s" % (modelo["id"], seguidas, linha.get("erro", "")[:200]))
            return

def gerar_imagens(rodada):
    plano = rodada.plano
    trabalhos = [(m, [c for c in plano.cartoes if plano.entra(c, m)]) for m in plano.modelos]
    with ThreadPoolExecutor(LINHAS_PARALELAS) as fila:
        for feito in [fila.submit(imagens_do_modelo, rodada, m, cs) for m, cs in trabalhos]:
            feito.result()

def comparacoes(rodada):
    base = rodada.plano.base["id"]
    todas = [(c, m["id"]) for c in rodada.plano.cartoes for m in rodada.plano.julgados if rodada.plano.entra(c, m)]
    return [(c, m) for c, m in todas if rodada.pronta(c["id"], m) and rodada.pronta(c["id"], base)]

def chamar_o_juiz(rodada, cartao, modelo_id):
    """A única função que paga pelo juiz forte."""
    juiz = rodada.plano.tabela["juiz"]
    linha = {"cartao": cartao["id"], "modelo": modelo_id, "idioma": cartao["idioma"], "conta": juiz["conta"],
             "juiz": juiz["modelo_na_api"], "status": "falhou", "usd": 0.0}
    caminhos = {quem: AQUI / rodada.imagens[(cartao["id"], dono)]["arquivo"] for quem, dono in (("hoje", rodada.plano.base["id"]), ("candidato", modelo_id))}
    try:
        veredito = julgar(juiz, rodada.contas[juiz["conta"]], {"cartao": cartao, "modelo": modelo_id, **caminhos})
    except Exception as erro:
        linha.update(erro=anotar_a_falha(rodada, juiz, erro), usd=custo_da_falha(erro))
        return linha
    medido = veredito["usd"] is not None
    linha.update(veredito, status=rodada.mundo.status, usd=veredito["usd"] if medido else juiz["usd_por_par"], usd_medido=medido)
    return linha

def um_par(rodada, cartao, modelo_id):
    juiz, chave = rodada.plano.tabela["juiz"], (cartao["id"], modelo_id)
    with rodada.trava:
        if chave in rodada.vereditos or not reservar_o_juiz(rodada, juiz, juiz["usd_por_par"]):
            return
    linha = chamar_o_juiz(rodada, cartao, modelo_id)
    with rodada.trava:
        rodada.caixa_do_juiz.pagar(linha.get("usd"), juiz["usd_por_par"])
        depois_de_pagar(rodada, rodada.vereditos, chave, linha, juiz["usd_por_par"])
    print("  juiz %-24s %-6s %-8s US$ %.4f %s" % (modelo_id, cartao["id"], linha.get("candidato", linha["status"]), linha["usd"] or 0, linha.get("erro", "")[:120]), flush=True)

class Compasso:
    """Uma chamada a cada `intervalo` segundos: a conta nova da OpenRouter aceita 20 por minuto por modelo."""
    def __init__(self, intervalo):
        self.intervalo, self.proxima, self.trava = intervalo, 0.0, threading.Lock()

    def esperar(self):
        with self.trava:
            agora = time.monotonic()
            self.proxima = max(self.proxima, agora) + self.intervalo
            espera = self.proxima - self.intervalo - agora
        if espera > 0:
            time.sleep(espera)

def julgar_tudo(rodada):
    if not rodada.com_juiz:
        return
    compasso = Compasso(0 if rodada.mundo is SIMULADO else 60 / CHAMADAS_POR_MINUTO_DO_JUIZ)

    def no_compasso(cartao, modelo_id):
        compasso.esperar()
        um_par(rodada, cartao, modelo_id)

    with ThreadPoolExecutor(6) as fila:
        for feito in [fila.submit(no_compasso, c, m) for c, m in comparacoes(rodada)]:
            feito.result()
