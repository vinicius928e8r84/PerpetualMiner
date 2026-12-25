import functools
import http.server
import json
import struct
import threading
import zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit


def png(a, b, largura=640, altura=400):
    linhas = b"".join(b"\0" + bytes((a[k] * (altura - y) + b[k] * y) // altura for k in range(3)) * largura for y in range(altura))

    def bloco(tipo, dados):
        return struct.pack(">I", len(dados)) + tipo + dados + struct.pack(">I", zlib.crc32(tipo + dados))
    cabecalho = struct.pack(">IIBBBBB", largura, altura, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + bloco(b"IHDR", cabecalho) + bloco(b"IDAT", zlib.compress(linhas)) + bloco(b"IEND", b"")


GRATIS, GERADA = png((120, 180, 230), (60, 120, 60)), png((230, 120, 40), (120, 20, 90))


def servir(atendente):
    servidor = ThreadingHTTPServer(("127.0.0.1", 0), atendente)
    servidor.daemon_threads = True
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    return servidor.server_address[1]


class Openverse:
    def __init__(self, limite):
        self.limite, self.buscas, self.baixadas = limite, [], []
        dono = self

        class Atendente(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                endereco = urlsplit(self.path)
                if endereco.path != "/v1/images/":
                    dono.baixadas.append(endereco.path)
                    return self.responder(200, "image/png", GRATIS)
                dono.buscas.append(parse_qs(endereco.query))
                if len(dono.buscas) > dono.limite:
                    return self.responder(429, "application/json", b"{}")
                return self.responder(200, "application/json", json.dumps({"results": dono.fotos()}).encode())

            def responder(self, status, tipo, dados):
                self.send_response(status)
                self.send_header("Content-Type", tipo)
                self.send_header("Content-Length", str(len(dados)))
                if status == 429:
                    self.send_header("Retry-After", "3600")
                self.end_headers()
                self.wfile.write(dados)

        self.base = "http://127.0.0.1:%d" % servir(Atendente)

    def fotos(self):
        return [self.foto("proibida-nc", "by-nc", "Autor NC"), self.foto("proibida-nd", "by-nd", "Autor ND"), self.foto("livre", "by-sa", "Maria <b>Exemplo</b>")]

    def foto(self, nome, licenca, autor):
        return {"url": self.base + "/foto/" + nome, "thumbnail": self.base + "/foto/" + nome, "title": "Título " + nome, "creator": autor,
                "width": 640, "height": 400, "license": licenca, "license_version": "2.0",
                "license_url": "https://creativecommons.org/licenses/%s/2.0/" % licenca, "foreign_landing_url": "https://fotos.exemplo/" + nome}


class Calado(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def paginas(pasta):
    return "http://paginas.test:%d/" % servir(functools.partial(Calado, directory=pasta))
