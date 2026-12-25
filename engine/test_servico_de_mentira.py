import json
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
                resposta = dono.respostas.pop(0)
                if resposta == "calado":
                    dono.soltar.wait(10)
                    return
                status, corpo, cabecalhos = (tuple(resposta) + ({},))[:3]
                crua = corpo if isinstance(corpo, Crua) else Crua(json.dumps(corpo).encode("utf-8"))
                self.send_response(status)
                for nome, valor in dict(cabecalhos, **{"Content-Length": str(crua.tamanho)}).items():
                    self.send_header(nome, valor)
                self.end_headers()
                self.wfile.write(crua.dados)
                self.close_connection = True

            do_GET = do_POST = _responder

        self._servidor = ThreadingHTTPServer(("127.0.0.1", 0), Atendente)
        self._servidor.daemon_threads = True
        self.base = "http://127.0.0.1:%d" % self._servidor.server_address[1]
        self._thread = threading.Thread(target=self._servidor.serve_forever, kwargs={"poll_interval": 0.005}, daemon=True)

    def __enter__(self):
        self._thread.start()
        return self

    def __exit__(self, *erro):
        self.soltar.set()
        self._servidor.shutdown()
        self._servidor.server_close()
