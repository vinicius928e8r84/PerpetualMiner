import json
import struct
import threading
import time
import zlib
from hashlib import sha1
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlsplit

JPEG_DE_MENTIRA = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00" + b"\x00" * 40


def png_de(rotulo):
    cor = sha1(rotulo.encode("utf-8")).digest()[:3]
    linhas = b"".join(b"\x00" + cor * 4 for _ in range(4))

    def parte(tipo, dados):
        return struct.pack(">I", len(dados)) + tipo + dados + struct.pack(">I", zlib.crc32(tipo + dados))

    return b"\x89PNG\r\n\x1a\n" + parte(b"IHDR", struct.pack(">IIBBBBB", 4, 4, 8, 2, 0, 0, 0)) + parte(b"IDAT", zlib.compress(linhas)) + parte(b"IEND", b"")


class OpenverseDeMentira:
    def __init__(self, fotos=None):
        self.fotos = dict(fotos or {})
        self.fora_do_ar = None
        self.buscas_aceitas = None
        self.volta_em = 3600
        self.so_a_miniatura_e_recusada = False
        self.uma_busca_por_vez = threading.Lock()
        self.atrasos = {}
        self.buscas = []
        self.baixados = []
        self.cabecalhos = []
        dono = self

        class Atendente(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                partes = urlsplit(self.path)
                dono.cabecalhos.append(dict(self.headers))
                if dono.fora_do_ar:
                    return self._responder(dono.fora_do_ar, "application/json", b"{}")
                self._responder(*dono._resposta(partes))

            def _responder(self, status, tipo, dados, extras=()):
                self.send_response(status)
                self.send_header("Content-Type", tipo)
                self.send_header("Content-Length", str(len(dados)))
                for nome, valor in dict(extras).items():
                    self.send_header(nome, valor)
                self.end_headers()
                self.wfile.write(dados)

        self._servidor = ThreadingHTTPServer(("127.0.0.1", 0), Atendente)
        self._servidor.daemon_threads = True
        self.base = "http://127.0.0.1:%d" % self._servidor.server_address[1]
        self._thread = threading.Thread(target=lambda: self._servidor.serve_forever(poll_interval=0.005), daemon=True)

    def _resposta(self, partes):
        if partes.path == "/v1/images/":
            return self._da_busca(parse_qs(partes.query)["q"][0])
        if partes.path.startswith("/foto/"):
            return self._da_foto(unquote(partes.path[len("/foto/"):]))
        if partes.path.startswith("/miniatura/"):
            return self._recusa_por_limite()
        return 404, "application/json", b"{}"

    def _recusa_por_limite(self):
        return 429, "application/json", b"{}", {"Retry-After": str(self.volta_em)}

    def _da_busca(self, consulta):
        with self.uma_busca_por_vez:
            self.buscas.append(consulta)
            quantas = len(self.buscas)
        if self.buscas_aceitas is not None and quantas > self.buscas_aceitas:
            return self._recusa_por_limite()
        time.sleep(self.atrasos.get(consulta, 0))
        achados = [self._achado(rotulo) for rotulo in self.fotos.get(consulta, [])]
        return 200, "application/json", json.dumps({"results": achados}).encode("utf-8")

    def _achado(self, rotulo):
        endereco = "%s/foto/%s" % (self.base, rotulo)
        miniatura = endereco
        if self.so_a_miniatura_e_recusada:
            endereco, miniatura = "%s/fora-do-ar/%s" % (self.base, rotulo), "%s/miniatura/%s" % (self.base, rotulo)
        return {"url": endereco, "thumbnail": miniatura, "title": rotulo, "creator": "ninguém", "width": 4, "height": 4,
                "license": "by", "license_version": "2.0", "license_url": "https://creativecommons.org/licenses/by/2.0/",
                "foreign_landing_url": "https://fotos.exemplo/" + rotulo}

    def _da_foto(self, rotulo):
        self.baixados.append(rotulo)
        if rotulo.endswith(".jpg"):
            return 200, "image/jpeg", JPEG_DE_MENTIRA + rotulo.encode("utf-8")
        return 200, "image/png", png_de(rotulo)

    def __enter__(self):
        self._thread.start()
        return self

    def __exit__(self, *erro):
        self._servidor.shutdown()
        self._servidor.server_close()
        self._thread.join(timeout=5)
