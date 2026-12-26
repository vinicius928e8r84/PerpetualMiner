from __future__ import annotations

import json
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import date, timedelta
from pathlib import Path
from typing import Callable, Iterator, NamedTuple, Optional


def _carregar_precos() -> dict:
    dados = json.loads(Path(__file__).with_name("precos.json").read_text(encoding="utf-8"))
    precos = {modelo: {"input": p["entrada"], "output": p["saida"], "cached": p["entrada_em_cache"]} for modelo, p in dados["texto"].items()}
    precos.update({modelo: p["usd"] for modelo, p in dados["imagem"].items()})
    return precos


def _carregar_tarifas_da_imagem() -> dict:
    dados = json.loads(Path(__file__).with_name("precos.json").read_text(encoding="utf-8"))
    return {modelo: p["tarifa_por_1m_de_tokens"] for modelo, p in dados["imagem"].items() if "tarifa_por_1m_de_tokens" in p}


PRICES = _carregar_precos()
IMAGE_RATES = _carregar_tarifas_da_imagem()
TOKENS_POR_PRECO = 1_000_000


def _log_path(log_dir: str | Path) -> Path:
    return Path(log_dir) / "costs.jsonl"


class TokenUsage(NamedTuple):
    model: str
    input_tokens: int
    output_tokens: int
    cached_tokens: int = 0

    @classmethod
    def from_usage(cls, model: str, usage: dict) -> "TokenUsage":
        return cls(model, usage.get("entrada", 0), usage.get("saida", 0), usage.get("em_cache", 0))

    def priced_as(self, model: str) -> float:
        price = PRICES.get(model, PRICES["gpt-4o"])
        cached = min(self.cached_tokens, self.input_tokens)
        return ((self.input_tokens - cached) * price["input"] + cached * price["cached"] + self.output_tokens * price["output"]) / TOKENS_POR_PRECO


def _token_record(kind: str, usage: TokenUsage, cost: float) -> dict:
    record = {
        "date": date.today().isoformat(),
        "type": kind,
        "model": usage.model,
        "input_tokens": usage.input_tokens,
        "output_tokens": usage.output_tokens,
        "cost_usd": round(cost, 6),
    }
    if usage.cached_tokens:
        record["cached_tokens"] = usage.cached_tokens
    return record


def record_tokens(log_dir: str | Path, usage: TokenUsage, keyword: str = "") -> float:
    cost = usage.priced_as(usage.model)
    _append(log_dir, dict(_token_record("tokens", usage, cost), keyword=keyword))
    return cost


def record_plan_tokens(log_dir: str | Path, usage: TokenUsage, key_model: str, keyword: str = "") -> float:
    would = usage.priced_as(key_model)
    _append(log_dir, dict(_token_record("plan_tokens", usage, 0.0), would_cost_usd=round(would, 6), keyword=keyword))
    return would


def record_correction(log_dir: str | Path, usage: TokenUsage, paid: bool = True) -> float:
    cost = usage.priced_as(usage.model) if paid else 0.0
    _append(log_dir, _token_record("correction_tokens", usage, cost))
    return cost


def image_priced_from(model: str, usage: dict) -> Optional[float]:
    rates = IMAGE_RATES.get(model)
    if not rates or not usage:
        return None
    paid = (
        usage.get("entrada_de_texto", 0) * rates["entrada_de_texto"]
        + usage.get("entrada_de_imagem", 0) * rates["entrada_de_imagem"]
        + usage.get("saida", 0) * rates["saida_de_imagem"]
    )
    return paid / TOKENS_POR_PRECO


def record_image(
    log_dir: str | Path,
    model: str = "dall-e-3-1024",
    keyword: str = "",
    source: str = "dalle",
) -> float:
    cost = PRICES.get(model, 0.040) if source == "dalle" else 0.0
    _append(log_dir, {
        "date": date.today().isoformat(),
        "type": "image",
        "model": model,
        "source": source,
        "cost_usd": round(cost, 6),
        "keyword": keyword,
    })
    return cost


def record_generated_image(log_dir: str | Path, model: str, usage: dict, keyword: str = "") -> float:
    from_usage = image_priced_from(model, usage)
    cost = PRICES.get(model, 0.040) if from_usage is None else from_usage
    record = {
        "date": date.today().isoformat(),
        "type": "image",
        "model": model,
        "source": "dalle",
        "cost_usd": round(cost, 6),
        "keyword": keyword,
    }
    if from_usage is not None:
        record["input_tokens"] = usage.get("entrada_de_texto", 0) + usage.get("entrada_de_imagem", 0)
        record["output_tokens"] = usage.get("saida", 0)
    _append(log_dir, record)
    return cost


def record_image_pipeline(
    log_dir: str | Path,
    keyword: str,
    **fields,
) -> None:
    record = {
        "date": date.today().isoformat(),
        "type": "image_pipeline",
        "keyword": keyword,
    }
    record.update(fields)
    _append(log_dir, record)


def record_terms(log_dir: str | Path, usage: TokenUsage, key_model: str, paid: bool = True) -> float:
    cost = usage.priced_as(usage.model) if paid else 0.0
    record = _token_record("terms_tokens", usage, cost)
    if not paid:
        record["would_cost_usd"] = round(usage.priced_as(key_model), 6)
    _append(log_dir, record)
    return cost


class CostNotRecorded(OSError):
    def __init__(self, record: dict):
        super().__init__("cost_not_recorded")
        self.record = record


_KEEPER: ContextVar[Optional[Callable[[str | Path, dict], None]]] = ContextVar("cost_keeper", default=None)


@contextmanager
def unrecorded_costs_go_to(keep: Callable[[str | Path, dict], None]) -> Iterator[None]:
    token = _KEEPER.set(keep)
    try:
        yield
    finally:
        _KEEPER.reset(token)


def _append(log_dir: str | Path, record: dict) -> None:
    p = _log_path(log_dir)
    try:
        p.parent.mkdir(exist_ok=True)
        with p.open("a", encoding="utf-8") as f:
            f.write(json.dumps(record, ensure_ascii=False) + "\n")
    except OSError as error:
        keep = _KEEPER.get()
        if keep is None:
            raise CostNotRecorded(record) from error
        keep(log_dir, record)


def _load(log_dir: str | Path) -> list[dict]:
    p = _log_path(log_dir)
    if not p.exists():
        return []
    records = []
    for line in p.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            try:
                records.append(json.loads(line))
            except json.JSONDecodeError:
                pass
    return records


class _Contribution(NamedTuple):
    cost: float
    model: Optional[str] = None
    n_cards: int = 0
    n_images_dalle: int = 0
    n_images_google: int = 0


def _read_tokens(r: dict) -> _Contribution:
    return _Contribution(r.get("cost_usd", 0.0), model=r["model"])


def _read_image(r: dict) -> _Contribution:
    cost = r.get("cost_usd", 0.0)
    if r.get("source") == "google":
        return _Contribution(cost, n_images_google=1)
    return _Contribution(cost, model=r["model"], n_images_dalle=1)


def _read_session(r: dict) -> _Contribution:
    return _Contribution(r.get("cost_usd", 0.0), n_cards=r.get("n_cards", 0))


def _read_other(r: dict) -> _Contribution:
    return _Contribution(r.get("cost_usd", 0.0))


_READERS = {"tokens": _read_tokens, "image": _read_image, "session": _read_session}


def _read_record(r: dict) -> _Contribution:
    return _READERS.get(r["type"], _read_other)(r)


class _Period:
    def __init__(self) -> None:
        self.total = 0.0
        self.by_model: dict[str, float] = {}
        self.n_cards = 0
        self.n_images_dalle = 0
        self.n_images_google = 0

    def add(self, read: _Contribution) -> None:
        self.total += read.cost
        if read.model is not None:
            self.by_model[read.model] = self.by_model.get(read.model, 0.0) + read.cost
        self.n_cards += read.n_cards
        self.n_images_dalle += read.n_images_dalle
        self.n_images_google += read.n_images_google

    def summary(self) -> dict:
        return {
            "total_usd": round(self.total, 4),
            "by_model": {k: round(v, 4) for k, v in self.by_model.items()},
            "n_cards": self.n_cards,
            "n_images_dalle": self.n_images_dalle,
            "n_images_google": self.n_images_google,
        }


def _sum_period(records: list[dict], since: date) -> dict:
    period = _Period()
    for r in records:
        if date.fromisoformat(r["date"]) >= since:
            period.add(_read_record(r))
    return period.summary()


def summary(log_dir: str | Path) -> dict:
    records = _load(log_dir)
    today = date.today()
    return {
        "today":   _sum_period(records, today),
        "week":    _sum_period(records, today - timedelta(days=today.weekday())),
        "month":   _sum_period(records, today.replace(day=1)),
        "alltime": _sum_period(records, date(2000, 1, 1)),
    }
