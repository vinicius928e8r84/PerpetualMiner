import hashlib
import json
import os

from .gravacao_de_json import gravar_json
from .pedido_do_envio import id_valido


class FilaIlegivel(Exception):
    pass


def item_do_pedido(pedido):
    return {"jobId": pedido["jobId"], "lang": pedido["lang"], "createdAt": pedido["createdAt"]}


def ler_a_fila(caminho, logger=None, antes_de_refazer=lambda pedidos: None):
    try:
        conteudo = _ler(caminho)
    except FileNotFoundError:
        return []
    except OSError as erro:
        raise FilaIlegivel("não deu para ler o arquivo %s (%s)" % (os.path.basename(caminho), type(erro).__name__)) from erro
    try:
        return _os_envios(conteudo)
    except ValueError:
        return _refazer_ou_recusar(caminho, conteudo, logger, antes_de_refazer)


def _ler(caminho):
    with open(caminho, "rb") as arquivo:
        return arquivo.read()


def _refazer_ou_recusar(caminho, conteudo, logger, antes_de_refazer):
    try:
        return _refazer(caminho, conteudo, logger, antes_de_refazer)
    except OSError as erro:
        raise FilaIlegivel("o arquivo %s está corrompido, e não deu para refazer a fila (%s)" % (os.path.basename(caminho), type(erro).__name__)) from erro


def _os_envios(conteudo):
    dados = json.loads(conteudo.decode("utf-8"))
    envios = dados.get("jobs") if isinstance(dados, dict) else None
    if not isinstance(envios, list):
        raise ValueError("a fila não tem a lista de Envios")
    return envios


def _refazer(caminho, conteudo, logger, antes_de_refazer):
    pedidos, perdidos = _pedidos_guardados(os.path.dirname(caminho))
    copia = _guardar_a_copia(caminho, conteudo)
    antes_de_refazer(pedidos)
    envios = [item_do_pedido(pedido) for pedido in pedidos]
    gravar_json(caminho, {"jobs": envios})
    if logger:
        logger.warning("Envio: o arquivo %s estava corrompido; a cópia dele é %s, e a fila foi refeita dos pedidos guardados, com %d Envios",
                       os.path.basename(caminho), os.path.basename(copia), len(envios))
        for job_id in perdidos:
            logger.warning("Envio %s: o pedido também está corrompido; ficou fora da fila, e o arquivo dele continua na pasta", job_id)
    return envios


def _pedidos_guardados(pasta):
    pedidos, perdidos = [], []
    for nome in sorted(os.listdir(pasta)):
        job_id, extensao = os.path.splitext(nome)
        if extensao != ".json" or not id_valido(job_id):
            continue
        try:
            pedido = json.loads(_ler(os.path.join(pasta, nome)).decode("utf-8"))
            item_do_pedido(pedido)
            pedidos.append(pedido)
        except (ValueError, KeyError, TypeError):
            perdidos.append(job_id)
    return sorted(pedidos, key=lambda pedido: str(pedido["createdAt"])), perdidos


def _guardar_a_copia(caminho, conteudo):
    copia = "%s.corrompida-%s" % (caminho, hashlib.sha256(conteudo).hexdigest()[:12])
    provisorio = copia + ".novo"
    with open(provisorio, "wb") as arquivo:
        arquivo.write(conteudo)
    os.replace(provisorio, copia)
    return copia
