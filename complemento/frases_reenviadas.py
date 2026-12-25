import os
from datetime import datetime


def _instante(valor):
    try:
        return datetime.fromisoformat(valor).astimezone()
    except (TypeError, ValueError):
        return None


def _entradas(pedido):
    return [entrada for entrada in pedido.get("entries") or [] if isinstance(entrada, dict)]


def _entregues_dos_pedidos(pedidos):
    for pedido in pedidos:
        for entrada in _entradas(pedido):
            if entrada.get("noAnki"):
                yield entrada.get("phraseId"), _instante(pedido["createdAt"])


def _entregues_das_fichas(fila):
    pasta = fila.dados.custos
    for job_id in sorted(os.listdir(pasta)) if os.path.isdir(pasta) else []:
        ficha = fila.ficha(job_id) or {}
        for frase in ficha.get("successfulPhraseIds") or []:
            yield frase, _instante(ficha["createdAt"])


def _ultima_entrega(fila, pedidos):
    ultima = {}
    for frase, quando in [*_entregues_dos_pedidos(pedidos), *_entregues_das_fichas(fila)]:
        if quando is not None:
            ultima[frase] = max(quando, ultima.get(frase, quando))
    return ultima


def _reenviadas_depois(pedido, ultima):
    criado = _instante(pedido["createdAt"])
    if criado is None:
        return set()
    return {entrada.get("phraseId") for entrada in _entradas(pedido) if ultima.get(entrada.get("phraseId"), criado) > criado}


def reenviadas_por_envio(fila, pedidos):
    ultima = _ultima_entrega(fila, pedidos)
    return {pedido["jobId"]: _reenviadas_depois(pedido, ultima) for pedido in pedidos}
