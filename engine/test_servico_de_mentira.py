import json
import re
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def recusa(status, erro, **resto):
    return status, dict(resto, erro=erro)


def pronto(texto="Front: She *gave up*.", restam=4):
    return 200, {"texto": texto, "restam": restam}


class Crua:
    def __init__(self, dados, tamanho=None):
        self.dados, self.tamanho = dados, tamanho or len(dados)


class ServicoDeMentira:
    def __init__(self, *respostas):
        self.respostas, self.pedidos = list(respostas), []
        self.soltar = threading.Event()
        dono = self

        class Atendente(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def _responder(self):
                lido = self.rfile.read(int(self.headers.get("Content-Length") or 0))
                dono.pedidos.append({
                    "metodo": self.command, "caminho": self.path, "autorizacao": self.headers.get("Authorization"),
                    "corpo": json.loads(lido.decode("utf-8")) if lido else None})
                resposta = dono.responder(dono.pedidos[-1])
                if resposta == "calado":
                    dono.soltar.wait(10)
                    return
                status, corpo, cabecalhos = (tuple(resposta) + ({},))[:3]
                crua = corpo if isinstance(corpo, Crua) else Crua(b"" if corpo is None else json.dumps(corpo).encode("utf-8"))
                self.send_response(status)
                for nome, valor in dict(cabecalhos, **{"Content-Length": str(crua.tamanho)}).items():
                    self.send_header(nome, valor)
                self.end_headers()
                self.wfile.write(crua.dados)
                self.close_connection = True

            do_GET = do_POST = do_DELETE = _responder

        self._servidor = ThreadingHTTPServer(("127.0.0.1", 0), Atendente)
        self._servidor.daemon_threads = True
        self.base = "http://127.0.0.1:%d" % self._servidor.server_address[1]
        self._thread = threading.Thread(target=self._servidor.serve_forever, kwargs={"poll_interval": 0.005}, daemon=True)

    def responder(self, _pedido):
        return self.respostas.pop(0)

    def __enter__(self):
        self._thread.start()
        return self

    def __exit__(self, *erro):
        self.soltar.set()
        self._servidor.shutdown()
        self._servidor.server_close()


_UUID = re.compile(r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}")
IMAGEM = "data:image/jpeg;base64,/9j/4AAQ"


def _ate(tamanho):
    return lambda valor: isinstance(valor, str) and 0 < len(valor.strip()) <= tamanho


def _um_uuid(valor):
    return isinstance(valor, str) and bool(_UUID.fullmatch(valor))


_DO_TEXTO = {
    "cartao": _um_uuid,
    "frase": _ate(500),
    "termo": lambda valor: _ate(100)(valor) and "|" not in valor,
    "contexto": _ate(300),
    "idioma": lambda valor: valor in ("en", "ru"),
    "nivel": lambda valor: valor == "iniciante",
    "explicacao": lambda valor: valor == "pt",
    "termo_secundario": lambda valor: valor is True,
    "correcao": lambda valor: valor in ("termo_errado", "frase_alterada"),
}
_DA_IMAGEM = {"cartao": _um_uuid, "cena": _ate(300)}
_OPCIONAIS = ("contexto", "termo_secundario", "correcao")


def _campo_que_nao_serve(corpo, campos):
    if set(corpo) - set(campos):
        return "campo desconhecido"
    for campo, serve in campos.items():
        if not (serve(corpo[campo]) if campo in corpo else campo in _OPCIONAIS):
            return campo
    return None if _a_correcao_cabe(corpo) else "correcao"


def _a_correcao_cabe(corpo):
    if "correcao" not in corpo:
        return True
    if corpo["idioma"] != "en":
        return False
    return corpo["correcao"] == "termo_errado" or "termo_secundario" not in corpo


class ServicoComContrato(ServicoDeMentira):
    def __init__(self, *textos, conta="token-inventado-da-conta"):
        super().__init__()
        self.textos, self.conta = list(textos), conta
        self.credenciais, self.cartoes = [], {}

    @property
    def contados(self):
        return sum(cartao["entregue"] for cartao in self.cartoes.values())

    def responder(self, pedido):
        rota = {
            ("POST", "/credencial"): self._criar, ("DELETE", "/credencial"): self._revogar,
            ("POST", "/cartoes/texto"): self._texto, ("POST", "/cartoes/imagem"): self._imagem,
        }.get((pedido["metodo"], pedido["caminho"]))
        return rota(pedido["autorizacao"][len("Bearer "):], pedido["corpo"]) if rota else (404, None)

    def _criar(self, portador, _corpo):
        if portador != self.conta:
            return recusa(401, "sem_credencial")
        self.credenciais.append("pm_%064x" % (len(self.credenciais) + 1))
        return 201, {"credencial": self.credenciais[-1]}

    def _revogar(self, portador, _corpo):
        if portador == self.conta:
            self.credenciais.clear()
        elif portador in self.credenciais:
            self.credenciais.remove(portador)
        return (204, None) if portador == self.conta or portador.startswith("pm_") else recusa(401, "sem_credencial")

    def _recusa_do_pedido(self, portador, corpo, campos):
        if portador not in self.credenciais:
            return recusa(401, "sem_credencial")
        campo = _campo_que_nao_serve(corpo, campos)
        return recusa(400, "pedido_invalido", campo=campo) if campo else None

    def _texto(self, portador, corpo):
        recusado = self._recusa_do_pedido(portador, corpo, _DO_TEXTO)
        if recusado:
            return recusado
        do_cartao = {campo: valor for campo, valor in corpo.items() if campo != "correcao"}
        cartao = self.cartoes.setdefault(corpo["cartao"], {"pedido": do_cartao, "pedidos": 0, "imagens": 0, "entregue": False})
        if cartao["pedido"] != do_cartao:
            return recusa(409, "cartao_de_outro_pedido")
        if cartao["pedidos"] == 3:
            return recusa(429, "pedidos_do_cartao_acabaram")
        cartao.update(pedidos=cartao["pedidos"] + 1, entregue=True)
        return pronto(self.textos.pop(0), 5 - self.contados)

    def _imagem(self, portador, corpo):
        recusado = self._recusa_do_pedido(portador, corpo, _DA_IMAGEM)
        if recusado:
            return recusado
        cartao = self.cartoes.get(corpo["cartao"])
        if not cartao:
            return recusa(409, "cartao_sem_texto")
        if cartao["imagens"] == 3:
            return recusa(429, "pedidos_do_cartao_acabaram")
        cartao["imagens"] += 1
        return 200, {"imagem": IMAGEM}
