import hashlib
import json
import os
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

PASTA = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(PASTA, "cache")
UA = "PerpetualMiner-benchmark/0.1 (https://github.com/vinicius928e8r84/PerpetualMiner; prototipo #1043)"
PAUSA = {"api.openverse.org": 0.62, "www.wikidata.org": 0.35, "commons.wikimedia.org": 0.35}
PRAZO = [None]
FALHAS = (urllib.error.URLError, TimeoutError, ValueError, OSError)
pedidos = {host: 0 for host in PAUSA}
_trava = threading.Lock()
_proximo = {host: 0.0 for host in PAUSA}


def _arquivo_do_cache(url):
    return os.path.join(CACHE, hashlib.sha1(url.encode()).hexdigest() + ".json")


def _ler(arquivo):
    with open(arquivo, encoding="utf-8") as f:
        return json.load(f)


def _guardar(arquivo, dados):
    os.makedirs(CACHE, exist_ok=True)
    with open(arquivo + ".tmp", "w", encoding="utf-8") as f:
        json.dump(dados, f)
    os.replace(arquivo + ".tmp", arquivo)


def _esperar_a_vez(host):
    with _trava:
        saida = max(time.time(), _proximo[host])
        _proximo[host] = saida + PAUSA[host]
    if PRAZO[0] and saida > PRAZO[0]:
        raise RuntimeError("não rodou: acabou o prazo da rodada")
    time.sleep(max(0.0, saida - time.time()))


def _pedir(host, url):
    _esperar_a_vez(host)
    pedido = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(pedido, timeout=40) as resposta:
        dados = json.loads(resposta.read().decode("utf-8"))
    with _trava:
        pedidos[host] += 1
    return dados


def _pedir_duas_vezes(host, url):
    try:
        return _pedir(host, url)
    except FALHAS:
        pass
    try:
        return _pedir(host, url)
    except FALHAS as e:
        raise RuntimeError("%s: %s" % (host, e))


def buscar_json(host, caminho, parametros):
    url = "https://%s%s?%s" % (host, caminho, urllib.parse.urlencode(parametros))
    arquivo = _arquivo_do_cache(url)
    if os.path.exists(arquivo):
        return _ler(arquivo)
    dados = _pedir_duas_vezes(host, url)
    _guardar(arquivo, dados)
    return dados
