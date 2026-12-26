from __future__ import annotations

import atexit
import json
import os
import shutil
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from contextlib import contextmanager
from pathlib import Path
from typing import Any

if __package__:
    from . import openai_http
    from .image_utils import normalize_image_bytes
else:
    import openai_http
    from image_utils import normalize_image_bytes


_HEADERS = {
    "User-Agent": "PerpetualMiner/1.0 (Anki flashcard generator)"
}

OPENVERSE_BASE = "https://api.openverse.org"
TEMPO_DO_PEDIDO = 20
LIMITE_DA_FOTO = 25 * 1024 * 1024
PHOTO_READS_AT_ONCE = 8
_PHOTO_READS = threading.BoundedSemaphore(PHOTO_READS_AT_ONCE)
PHOTO_DECODES_AT_ONCE = 4
_PHOTO_DECODES = threading.BoundedSemaphore(PHOTO_DECODES_AT_ONCE)
LONGEST_WAIT_FOR_THE_DECODES = 10
_CLOSING = threading.Event()
_IMAGE_FOLDERS: set[str] = set()
DADO_QUE_FALTA = {"title": "", "creator": "", "width": 0, "height": 0, "license": ""}


def _finish_the_decodes_before_the_program_ends() -> None:
    _CLOSING.set()
    deadline = time.monotonic() + LONGEST_WAIT_FOR_THE_DECODES
    for _ in range(PHOTO_DECODES_AT_ONCE):
        _PHOTO_DECODES.acquire(timeout=max(0, deadline - time.monotonic()))
    for folder in list(_IMAGE_FOLDERS):
        _remove_image_folder(folder)


atexit.register(_finish_the_decodes_before_the_program_ends)


def _remove_image_folder(folder: str) -> None:
    doomed = folder + ".removing"
    try:
        os.rename(folder, doomed)
    except OSError:
        shutil.rmtree(folder, ignore_errors=True)
    shutil.rmtree(doomed, ignore_errors=True)


@contextmanager
def image_folder(prefix: str):
    folder = tempfile.mkdtemp(prefix=prefix)
    _IMAGE_FOLDERS.add(folder)
    try:
        yield Path(folder)
    finally:
        _remove_image_folder(folder)
        _IMAGE_FOLDERS.discard(folder)


def _ler(url: str, limite: int) -> bytes | None:
    if urllib.parse.urlsplit(url).scheme not in ("http", "https"):
        return None
    pedido = urllib.request.Request(url, headers=_HEADERS)
    try:
        with urllib.request.urlopen(pedido, timeout=TEMPO_DO_PEDIDO, context=openai_http.contexto_tls()) as resposta:
            if resposta.status != 200:
                return None
            corpo = resposta.read(limite + 1)
    except urllib.error.HTTPError as erro:
        erro.close()
        return None
    return corpo if len(corpo) <= limite else None


def search_candidates(query: str, limit: int = 8, openverse_base: str = OPENVERSE_BASE) -> list[dict[str, Any]]:
    try:
        busca = urllib.parse.urlencode({"q": query, "page_size": limit, "license_type": "all", "mature": "false"})
        corpo = _ler(openverse_base + "/v1/images/?" + busca, 5 * 1024 * 1024)
        if corpo is None:
            return []
        resultados = json.loads(corpo.decode("utf-8")).get("results", [])
        return [candidata for candidata in (_candidata(item, query) for item in resultados) if candidata]
    except Exception:
        return []


def _candidata(item: dict[str, Any], query: str) -> dict[str, Any] | None:
    url = item.get("url") or item.get("thumbnail")
    if not url:
        return None
    return {
        "url": url,
        "thumbnail": item.get("thumbnail") or url,
        "title": _dado(item, "title"),
        "creator": _dado(item, "creator"),
        "source": "openverse",
        "query": query,
        "width": _dado(item, "width"),
        "height": _dado(item, "height"),
        "license": _dado(item, "license"),
    }


def _dado(item: dict[str, Any], campo: str) -> Any:
    return item.get(campo) or DADO_QUE_FALTA[campo]


def download_candidate(candidate: dict[str, Any], dest: Path) -> bool:
    return any(_gravou_a_foto(url, dest) for url in map(candidate.get, ("url", "thumbnail")) if url)


def _gravou_a_foto(url: str, dest: Path) -> bool:
    try:
        with _PHOTO_READS:
            conteudo = _ler(url, LIMITE_DA_FOTO)
        if conteudo is None or len(conteudo) < 32:
            return False
        with _PHOTO_DECODES:
            if _CLOSING.is_set():
                return False
            foto = normalize_image_bytes(conteudo, target_format="PNG")[0]
        dest.write_bytes(foto)
        return True
    except Exception:
        return False


def fetch(query: str, dest: Path) -> bool:
    for candidate in search_candidates(query):
        if download_candidate(candidate, dest):
            return True
    return False
