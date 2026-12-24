from __future__ import annotations

import atexit
import json
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, NamedTuple

if __package__:
    from . import openai_http
    from .cota_das_fotos import CotaEsgotada, segundos_ate_a_volta
    from .image_utils import normalize_image_bytes
else:
    import openai_http
    from cota_das_fotos import CotaEsgotada, segundos_ate_a_volta
    from image_utils import normalize_image_bytes


_HEADERS = {
    "User-Agent": "PerpetualMiner/1.0 (Anki flashcard generator)"
}

OPENVERSE_BASE = "https://api.openverse.org"
TEMPO_DO_PEDIDO = 20
LIMITE_DE_PEDIDOS = 429
LIMITE_DA_FOTO = 25 * 1024 * 1024
PHOTO_READS_AT_ONCE = 8
_PHOTO_READS = threading.BoundedSemaphore(PHOTO_READS_AT_ONCE)
PHOTO_DECODES_AT_ONCE = 4
_PHOTO_DECODES = threading.BoundedSemaphore(PHOTO_DECODES_AT_ONCE)
LONGEST_WAIT_FOR_THE_DECODES = 10
_CLOSING = threading.Event()
DADO_QUE_FALTA = {"title": "", "creator": "", "width": 0, "height": 0, "license_version": "", "license_url": "", "foreign_landing_url": ""}
LICENCAS_COMERCIAIS = ("cc0", "by", "by-sa")


class CreditoDaFoto(NamedTuple):
    titulo: str
    autor: str
    licenca: str
    pagina: str
    pagina_da_licenca: str


def _finish_the_decodes_before_the_program_ends() -> None:
    _CLOSING.set()
    deadline = time.monotonic() + LONGEST_WAIT_FOR_THE_DECODES
    for _ in range(PHOTO_DECODES_AT_ONCE):
        _PHOTO_DECODES.acquire(timeout=max(0, deadline - time.monotonic()))


atexit.register(_finish_the_decodes_before_the_program_ends)


def _ler(url: str, limite: int) -> bytes | None:
    if not _e_da_web(url):
        return None
    pedido = urllib.request.Request(url, headers=_HEADERS)
    try:
        with urllib.request.urlopen(pedido, timeout=TEMPO_DO_PEDIDO, context=openai_http.contexto_tls()) as resposta:
            if resposta.status != 200:
                return None
            corpo = resposta.read(limite + 1)
    except urllib.error.HTTPError as erro:
        erro.close()
        if erro.code == LIMITE_DE_PEDIDOS:
            raise CotaEsgotada(segundos_ate_a_volta(erro.headers.get("Retry-After"))) from None
        return None
    return corpo if len(corpo) <= limite else None


def search_candidates(query: str, limit: int = 8, openverse_base: str = OPENVERSE_BASE) -> list[dict[str, Any]]:
    try:
        busca = urllib.parse.urlencode({"q": query, "page_size": limit, "license": ",".join(LICENCAS_COMERCIAIS), "mature": "false"})
        corpo = _ler(openverse_base + "/v1/images/?" + busca, 5 * 1024 * 1024)
        if corpo is None:
            return []
        resultados = json.loads(corpo.decode("utf-8")).get("results", [])
        return [candidata for candidata in (_candidata(item, query) for item in resultados) if candidata]
    except CotaEsgotada:
        raise
    except Exception:
        return []


def _candidata(item: dict[str, Any], query: str) -> dict[str, Any] | None:
    url = item.get("url") or item.get("thumbnail")
    licenca = str(item.get("license") or "").lower()
    if not url or licenca not in LICENCAS_COMERCIAIS:
        return None
    return {
        "url": url,
        "thumbnail": item.get("thumbnail") or url,
        "title": _texto(item, "title"),
        "creator": _texto(item, "creator"),
        "source": "openverse",
        "query": query,
        "width": _dado(item, "width"),
        "height": _dado(item, "height"),
        "license": licenca,
        "license_version": _texto(item, "license_version"),
        "license_url": _texto(item, "license_url"),
        "page": _texto(item, "foreign_landing_url"),
    }


def _dado(item: dict[str, Any], campo: str) -> Any:
    return item.get(campo) or DADO_QUE_FALTA[campo]


def _texto(item: dict[str, Any], campo: str) -> str:
    return str(_dado(item, campo)).strip()


def _e_da_web(endereco: str) -> bool:
    try:
        return urllib.parse.urlsplit(endereco).scheme in ("http", "https")
    except ValueError:
        return False


def _nome_da_licenca(foto: dict[str, Any]) -> str:
    nome = "CC0" if foto["license"] == "cc0" else "CC " + foto["license"].upper()
    return (nome + " " + foto["license_version"]).strip()


def credito_da_foto(foto: dict[str, Any]) -> CreditoDaFoto:
    return CreditoDaFoto(
        titulo=foto["title"],
        autor=foto["creator"],
        licenca=_nome_da_licenca(foto),
        pagina=foto["page"] if _e_da_web(foto["page"]) else foto["url"],
        pagina_da_licenca=foto["license_url"] if _e_da_web(foto["license_url"]) else "",
    )


def download_candidate(candidate: dict[str, Any], dest: Path) -> bool:
    original, miniatura = candidate.get("url"), candidate.get("thumbnail")
    try:
        if original and _gravou_a_foto(original, dest):
            return True
    except CotaEsgotada:
        if miniatura == original:
            return False
    return bool(miniatura) and _gravou_a_foto(miniatura, dest)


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
    except CotaEsgotada:
        raise
    except Exception:
        return False


def fetch(query: str, dest: Path) -> bool:
    for candidate in search_candidates(query):
        if download_candidate(candidate, dest):
            return True
    return False
