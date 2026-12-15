"""Um OpenRouter e uma fal de mentira, em 127.0.0.1, para o `gerar.py --simular`.

Responde no formato que a documentação das duas APIs descreve (lida em 2026-12-10)
e recusa o pedido que ela recusaria: sem chave no cabeçalho certo, sem prompt, sem
`data_collection: deny`, juiz sem as duas imagens. Assim o roteiro inteiro roda de
ponta a ponta sem rede de fora e sem gastar. As imagens são desenhos, os vereditos
são sorteados e o custo é o preço de tabela: nada disso mede modelo nenhum.
"""
import base64
import hashlib
import json
import re
import threading
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

EMPATE_ATE = 12
QUALIDADE = re.compile(r"data-q='(\d+)'")


class Recusa(Exception):
    def __init__(self, codigo, mensagem):
        super().__init__(mensagem)
        self.codigo = codigo


def semente_de(*partes):
    return hashlib.sha256("|".join(partes).encode("utf-8")).digest()


def desenho(modelo, prompt):
    """Um SVG pequeno. A 'qualidade' escondida nele é o que o juiz de mentira compara."""
    do_modelo, da_imagem = semente_de("modelo", modelo), semente_de(modelo, prompt)
    qualidade = 35 + do_modelo[0] % 40 + da_imagem[0] % 25
    cor, x, y, raio = da_imagem[1] * 360 // 256, 2 + da_imagem[2] % 6, 2 + da_imagem[3] % 6, 1 + da_imagem[4] % 3
    return (
        "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10' data-q='%d'>"
        "<path fill='hsl(%d 45%% 62%%)' d='M0 0h10v10H0z'/><circle cx='%d' cy='%d' r='%d' fill='#fff' opacity='.55'/></svg>"
        % (qualidade, cor, x, y, raio)
    ).encode("utf-8")


def exigir(condicao, codigo, mensagem):
    if not condicao:
        raise Recusa(codigo, mensagem)


def pedido_de(modelo):
    return {campo: valor for campo, valor in modelo.get("pedido", {}).items() if campo != "provider"}


def bate(modelo, corpo):
    mesmo_modelo = modelo.get("adaptador") == "openrouter" and modelo["modelo_na_api"] == corpo.get("model")
    return mesmo_modelo and all(corpo.get(campo) == valor for campo, valor in pedido_de(modelo).items())


def modelo_pedido(simulador, corpo):
    """O modelo de modelos.json que faria este pedido. Dois iguais (hoje e o controle) se revezam."""
    batem = [m for m in simulador.modelos if bate(m, corpo)]
    exatos = [m for m in batem if len(pedido_de(m)) == max(len(pedido_de(x)) for x in batem)]
    if not exatos:
        return None
    return exatos[simulador.vez(json.dumps(corpo, sort_keys=True)) % len(exatos)]


def imagem_da_openrouter(simulador, cabecalhos, corpo):
    exigir(cabecalhos.get("Authorization", "").startswith("Bearer "), 401, "No auth credentials found")
    exigir(corpo.get("prompt"), 400, "prompt is required")
    exigir(corpo.get("provider", {}).get("data_collection") == "deny", 400, "simulador: faltou data_collection: deny (#1042)")
    modelo = modelo_pedido(simulador, corpo)
    exigir(modelo, 404, "No endpoints found for %s" % corpo.get("model"))
    svg = desenho(modelo["id"], corpo["prompt"])
    primeira = {"b64_json": base64.b64encode(svg).decode("ascii"), "media_type": "image/svg+xml"}
    usage = {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0, "cost": modelo["usd_por_imagem"]}
    return {"created": 0, "data": [primeira], "usage": usage}, {}


def imagem_da_fal(simulador, cabecalhos, corpo, endpoint):
    exigir(cabecalhos.get("Authorization", "").startswith("Key "), 401, "Authentication is required to access this application.")
    modelo = next((m for m in simulador.modelos if m.get("adaptador") == "fal" and m["modelo_na_api"] == endpoint), None)
    exigir(modelo, 404, "Application '%s' not found" % endpoint)
    exigir(corpo.get("prompt"), 422, "prompt: field required")
    nome = semente_de(modelo["id"], corpo["prompt"]).hex()[:24]
    simulador.arquivos[nome] = desenho(modelo["id"], corpo["prompt"])
    arquivo = {"url": "%s/arquivo/%s" % (simulador.base, nome), "content_type": "image/svg+xml", "width": 1024, "height": 1024}
    unidades = round(modelo["usd_por_imagem"] / modelo["usd_por_unidade"])
    return {"images": [arquivo], "seed": 0, "prompt": corpo["prompt"]}, {"X-Fal-Billable-Units": str(unidades)}


def qualidade_da(parte):
    url = parte.get("image_url", {}).get("url", "")
    exigir(url.startswith("data:image/") and ";base64," in url, 400, "simulador: a imagem do juiz tem de ir como data URL")
    achada = QUALIDADE.search(base64.b64decode(url.split(";base64,", 1)[1]).decode("utf-8", "replace"))
    return int(achada.group(1)) if achada else 50


def veredito_sorteado(a, b, sorte):
    melhor = "iguais" if abs(a - b) <= EMPATE_ATE else ("A" if a > b else "B")
    graves = [lado for lado, azar in (("A", sorte[0]), ("B", sorte[1])) if azar < 6]
    return {"melhor": melhor, "erro_grave": graves, "motivo": "veredito SIMULADO, sorteado"}


def resposta_do_juiz(simulador, cabecalhos, corpo):
    exigir(cabecalhos.get("Authorization", "").startswith("Bearer "), 401, "No auth credentials found")
    exigir(corpo.get("provider", {}).get("data_collection") == "deny", 400, "simulador: faltou data_collection: deny (#1042)")
    partes = [p for m in corpo.get("messages", []) if isinstance(m.get("content"), list) for p in m["content"]]
    imagens = [p for p in partes if p.get("type") == "image_url"]
    exigir(len(imagens) == 2, 400, "simulador: o juiz espera 2 imagens, vieram %d" % len(imagens))
    texto = json.dumps([p.get("text") for p in partes if p.get("type") == "text"])
    veredito = veredito_sorteado(qualidade_da(imagens[0]), qualidade_da(imagens[1]), semente_de("juiz", texto, json.dumps(imagens)))
    mensagem = {"role": "assistant", "content": json.dumps(veredito, ensure_ascii=False)}
    return {"choices": [{"message": mensagem, "finish_reason": "stop"}], "usage": {"cost": simulador.usd_por_par}}, {}


class Simulador:
    def __init__(self, tabela):
        self.modelos = tabela["modelos"]
        self.usd_por_par = tabela["juiz"]["usd_por_par"]
        self.arquivos = {}
        self.base = ""
        self.pedidos = 0
        self.repetidos = {}

    def vez(self, pedido):
        self.repetidos[pedido] = self.repetidos.get(pedido, -1) + 1
        return self.repetidos[pedido]

    def atender(self, caminho, cabecalhos, corpo):
        self.pedidos += 1
        if caminho == "/openrouter/images":
            return imagem_da_openrouter(self, cabecalhos, corpo)
        if caminho == "/openrouter/chat/completions":
            return resposta_do_juiz(self, cabecalhos, corpo)
        if caminho.startswith("/fal/"):
            return imagem_da_fal(self, cabecalhos, corpo, caminho[len("/fal/"):])
        raise Recusa(404, "Not Found")


def tratador_de(simulador):
    class Tratador(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def responder(self, codigo, dados, tipo, extras=None):
            self.send_response(codigo)
            self.send_header("Content-Type", tipo)
            self.send_header("Content-Length", str(len(dados)))
            for nome, valor in (extras or {}).items():
                self.send_header(nome, valor)
            self.end_headers()
            self.wfile.write(dados)

        def do_POST(self):
            corpo = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
            try:
                resposta, extras = simulador.atender(self.path, self.headers, corpo)
                self.responder(200, json.dumps(resposta).encode("utf-8"), "application/json", extras)
            except Recusa as recusa:
                erro = {"error": {"message": str(recusa), "code": recusa.codigo}}
                self.responder(recusa.codigo, json.dumps(erro).encode("utf-8"), "application/json")

        def do_GET(self):
            dados = simulador.arquivos.get(self.path.rsplit("/", 1)[-1])
            if dados is None:
                self.responder(404, b"", "text/plain")
                return
            self.responder(200, dados, "image/svg+xml")

    return Tratador


@contextmanager
def no_ar(tabela):
    simulador = Simulador(tabela)
    servidor = ThreadingHTTPServer(("127.0.0.1", 0), tratador_de(simulador))
    simulador.base = "http://127.0.0.1:%d" % servidor.server_address[1]
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    try:
        yield simulador
    finally:
        servidor.shutdown()
        servidor.server_close()
