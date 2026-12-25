"""O lado da extensão: parear, pedir, enviar um Cartão, atualizar pelo botão e fotografar os dados."""
import hashlib
import http.client
import json
import os
import struct
import subprocess
import sys
import time
import uuid

from anki_real import RAIZ, Mundo, diga

from complemento.test_harness import ORIGEM
from complemento.test_pareamento_de_mentira import PRIMEIRO, semear

CHAVE = "sk-proj-chave-do-envio-0000"
FIM = ("completed", "partial", "failed")
PACOTES = {"0.4.59": os.path.join(RAIZ, "conexao", "perpetualminer.ankiaddon")}
NOTAS = """
import hashlib, os, re
saida = []
for nid in mw.col.find_notes(''):
    n = mw.col.get_note(nid)
    texto = ''.join(n.fields)
    midias = re.findall(r'<img src="([^"]+)"', texto) + re.findall(r'\\[sound:([^\\]]+)\\]', texto)
    saida.append({'guid': n.guid, 'campos': hashlib.sha256(texto.encode()).hexdigest()[:12], 'midias': len(midias),
                  'faltam': [m for m in midias if not os.path.exists(os.path.join(mw.col.media.dir(), m))]})
resultado = sorted(saida, key=lambda x: x['guid'])
"""


class Conexao(Mundo):
    def __init__(self, nome):
        super().__init__(nome)
        self.complemento = os.path.join(self.addons, "1108882947")
        self.dados = os.path.join(self.complemento, "user_files")
        self.sessao = None

    def preparar(self, versao):
        self.instalar(PACOTES[versao])
        os.makedirs(self.dados, exist_ok=True)
        semear(os.path.join(self.dados, "pareamento.json"))
        saude = self.abrir()
        self.no_anki("mw.col.decks.id('Inglês')")
        return saude

    def abrir(self):
        super().abrir()
        fim = time.monotonic() + 90
        while True:
            try:
                saude = self.saude()
                break
            except (OSError, http.client.HTTPException, ValueError):
                assert time.monotonic() < fim, "a Conexão não respondeu\n" + self.fim_do_log()
                time.sleep(0.5)
        self.sessao = None
        status, resposta = self.pedir("POST", "/pareamento/conferir", {"cliente": PRIMEIRO.cliente, "desafio": "a" * 32})
        assert status == 200, (status, resposta)
        self.sessao = resposta["sessao"]
        return saude

    def saude(self):
        ligacao = http.client.HTTPConnection("127.0.0.1", self.porta, timeout=3)
        try:
            ligacao.request("GET", "/health", headers={"Origin": ORIGEM})
            return json.loads(ligacao.getresponse().read())
        finally:
            ligacao.close()

    def pedir(self, metodo, caminho, corpo=None):
        dados = None if corpo is None else json.dumps(corpo).encode()
        cabecalhos = {"Origin": ORIGEM}
        if dados is not None:
            cabecalhos["Content-Type"] = "application/json"
        if self.sessao:
            cabecalhos.update(PRIMEIRO.assinar(self.sessao, metodo, caminho, dados or b""))
        ligacao = http.client.HTTPConnection("127.0.0.1", self.porta, timeout=30)
        try:
            ligacao.request(metodo, caminho, body=dados, headers=cabecalhos)
            r = ligacao.getresponse()
            return r.status, json.loads(r.read() or b"null")
        finally:
            ligacao.close()

    def notas(self):
        return self.no_anki(NOTAS)

    def enviar(self, frase, esperar=True):
        job = str(uuid.uuid4())
        status, resposta = self.pedir("POST", "/jobs", {
            "jobId": job, "lang": "en", "deckName": "Inglês", "imageSource": "1", "tts": {"wordTld": "com", "phraseTld": "co.uk"},
            "entries": [{"phraseId": int(time.time() * 1000), "line": frase}]})
        assert status in (200, 201, 202), (status, resposta)
        return job, (self.esperar(job) if esperar else None)

    def estado(self, job):
        status, resposta = self.pedir("POST", "/jobs/get", {"jobId": job})
        assert status == 200, (status, resposta)
        return resposta["state"]

    def esperar(self, job, limite=90):
        fim = time.monotonic() + limite
        while time.monotonic() < fim:
            estado = self.estado(job)
            if estado["status"] in FIM:
                return estado["status"]
            time.sleep(0.2)
        raise AssertionError("o Envio não terminou: %s\n%s" % (self.estado(job), self.fim_do_log()))

    def jobs(self):
        status, resposta = self.pedir("POST", "/jobs/list", {})
        assert status == 200, (status, resposta)
        return resposta

    def configuracoes(self):
        return {c: self.pedir("POST", c, {})[1] for c in ("/custos/teto", "/ia/modelo/estado", "/ia/estado", "/anki/profiles", "/abrir-com-o-computador/estado")}

    def versao_no_disco(self):
        with open(os.path.join(self.complemento, "configuracao.py"), encoding="utf-8") as a:
            return next(l.split('"')[1] for l in a if l.startswith("VERSAO ="))

    def atualizar_pelo_botao(self, versao):
        publicado = self.arquivo("ankiweb.json")
        with open(publicado, "w", encoding="utf-8") as a:
            json.dump({"pacote": PACOTES[versao], "mtime": int(time.time())}, a)
        status, resposta = self.pedir("POST", "/atualizacao/agora", {})
        fim = time.monotonic() + 60
        while True:
            try:
                if self.versao_no_disco() == versao:
                    break
            except (OSError, StopIteration):
                pass
            assert time.monotonic() < fim, "não instalou a %s: %s %s\n%s" % (versao, status, resposta, self.fim_do_log())
            time.sleep(0.3)
        time.sleep(3)
        os.remove(publicado)
        return status, resposta

    def fotografia(self):
        achado = {}
        for pasta, _, nomes in os.walk(self.dados):
            for nome in nomes:
                caminho = os.path.join(pasta, nome)
                with open(caminho, "rb") as a:
                    achado[os.path.relpath(caminho, self.dados).replace(os.sep, "/")] = hashlib.sha256(a.read()).hexdigest()[:12]
        return achado


def perguntar_ao_abridor():
    """Faz o que o Chrome faz: lê o registro do host de Native Messaging e manda {"acao":"conferir"}."""
    nome = "com.perpetualminer.abridor"
    if sys.platform == "win32":
        import winreg

        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Google\Chrome\NativeMessagingHosts" + "\\" + nome) as chave:
            manifesto = winreg.QueryValueEx(chave, "")[0]
    elif sys.platform == "darwin":
        manifesto = os.path.expanduser("~/Library/Application Support/Google/Chrome/NativeMessagingHosts/%s.json" % nome)
    else:
        return "sem abridor neste sistema"
    with open(manifesto, encoding="utf-8") as a:
        programa = json.load(a)["path"]
    mensagem = b'{"acao":"conferir"}'
    saida = subprocess.run([programa], input=struct.pack("=I", len(mensagem)) + mensagem, capture_output=True, timeout=120)
    assert len(saida.stdout) > 4, "o abridor não respondeu: saída %s, erro %r" % (saida.returncode, saida.stderr[-500:])
    resposta = json.loads(saida.stdout[4:4 + struct.unpack("=I", saida.stdout[:4])[0]])
    diga("  abridor respondeu:", resposta, "| programa:", programa)
    return resposta
