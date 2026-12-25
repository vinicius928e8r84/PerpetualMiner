import queue
import tempfile
import threading
from concurrent.futures import Future, wait
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

if __package__:
    from . import generate_images, google_images, image_judge
    from .image_order import most_query_words_first
    from .image_queries import _card_phrase_and_context_from_text
else:
    import generate_images
    import google_images
    import image_judge
    from image_order import most_query_words_first
    from image_queries import _card_phrase_and_context_from_text

PHOTOS_AT_ONCE = 6


def _in_daemon_threads(at_once, work, *arguments) -> list:
    waiting, answers = queue.SimpleQueue(), []
    for these in zip(*arguments):
        answers.append(Future())
        waiting.put((answers[-1], these))

    def work_until_empty():
        while True:
            try:
                answer, these = waiting.get_nowait()
            except queue.Empty:
                return
            try:
                answer.set_result(work(*these))
            except BaseException as error:
                answer.set_exception(error)

    for _ in range(min(at_once, len(answers))):
        threading.Thread(target=work_until_empty, name="perpetualminer-photos", daemon=True).start()
    wait(answers)
    return [answer.result() for answer in answers]


@dataclass(frozen=True)
class Card:
    stem: str
    prompt: str
    dest: Path


@dataclass(frozen=True)
class GenerationPolicy:
    name: str = "normal"
    paid_generation_blocked_by_guard: bool = False

    @property
    def free_only(self) -> bool:
        return self.name == "free_only"

    def fields(self) -> dict:
        return {"generation_policy": self.name, "paid_generation_blocked_by_guard": self.paid_generation_blocked_by_guard}


@dataclass(frozen=True)
class Outcome:
    final_source: str
    result: str
    generated_attempted: bool
    strategy: str = "multi_query_visual"
    skip_reason: Optional[str] = None


@dataclass
class RealFirst:
    pipeline: object
    card: Card
    policy: GenerationPolicy
    card_text: str = field(init=False)
    phrase: str = field(init=False)
    context: str = field(init=False)
    keyword: str = field(init=False)
    queries: list = field(init=False)
    query_stats: list = field(init=False, default_factory=list)
    collected: list = field(init=False, default_factory=list)
    seen_urls: set = field(init=False, default_factory=set)
    real_candidates: list = field(init=False, default_factory=list)
    best_real: Optional[dict] = field(init=False, default=None)
    best_real_score: int = field(init=False, default=0)
    min_real_score: int = field(init=False)
    judge_errors: dict = field(init=False, default_factory=dict)

    def __post_init__(self):
        self.card_text = self.pipeline.card_content(self.card)
        self.phrase, self.context = _card_phrase_and_context_from_text(self.card_text)
        self.keyword = self.pipeline.visual_subject(self.card)
        self.queries = self.pipeline.search_queries(self.card)
        self.min_real_score = int(self.pipeline.judge_cfg.get("real_min_score", 74))

    def choose(self) -> bool:
        if self.policy.free_only and not self.queries:
            return self._leave_without_image(Outcome("skipped", "skipped_no_real_queries", False), {"best_real_score": 0})
        with tempfile.TemporaryDirectory(prefix="anki_imgjudge_") as tmpdir:
            for queries in self._first_queries_then_the_others():
                self._look_for_photos(queries, Path(tmpdir))
                if self._no_need_to_search_more():
                    break
            return self._choose_among_the_photos(Path(tmpdir))

    def _first_queries_then_the_others(self) -> list:
        first = self.pipeline.first_queries
        return [self.queries[:first], self.queries[first:]]

    def _look_for_photos(self, queries: list, tmpdir: Path) -> None:
        already_seen = len(self.collected)
        self._search(queries)
        downloaded = self._download(tmpdir, already_seen)
        self.real_candidates += downloaded
        if downloaded and self.pipeline.judge_enabled:
            ordered = most_query_words_first(downloaded, self.queries)
            self._rank_the_photos(ordered[:self.pipeline.judge_candidate_limit])

    def _no_need_to_search_more(self) -> bool:
        if not self.pipeline.judge_enabled:
            return bool(self.real_candidates)
        return bool(self.judge_errors) or self._a_photo_fits()

    def _a_photo_fits(self) -> bool:
        return self.best_real is not None and self.best_real_score >= self.min_real_score

    def _search(self, queries: list) -> None:
        pending = list(queries)
        while pending and not self._search_is_full():
            size = self._searches_a_full_page_each_would_still_need()
            wave, pending = pending[:size], pending[size:]
            found = _in_daemon_threads(len(wave), self._search_one, wave)
            for query, raw_candidates in zip(wave, found):
                if self._search_is_full():
                    return
                unique_for_query = self._collect(raw_candidates)
                self.query_stats.append({"query": query, "raw_candidates": len(raw_candidates), "unique_candidates": unique_for_query})

    def _searches_a_full_page_each_would_still_need(self) -> int:
        missing = self.pipeline.real_total_candidate_limit - len(self.collected)
        return max(1, -(-missing // max(1, self.pipeline.real_candidate_limit)))

    def _search_one(self, query: str) -> list:
        return google_images.search_candidates(query, limit=self.pipeline.real_candidate_limit, **self.pipeline.openverse_hosts)

    def _search_is_full(self) -> bool:
        return len(self.collected) >= self.pipeline.real_total_candidate_limit

    def _collect(self, raw_candidates: list) -> int:
        added = 0
        for meta in raw_candidates:
            if self._search_is_full():
                break
            url = meta.get("url") or meta.get("thumbnail")
            if not url or url in self.seen_urls:
                continue
            self.seen_urls.add(url)
            self.collected.append(meta)
            added += 1
        return added

    def _choose_among_the_photos(self, tmpdir: Path) -> bool:
        if not self.collected:
            return self._without_real("no_real_candidates")
        if not self.real_candidates:
            return self._without_real("real_download_failed")
        if not self.pipeline.judge_enabled:
            return self._keep_real(Outcome("real", "judge_disabled", False))
        if self.best_real_score >= int(self.pipeline.judge_cfg.get("real_skip_generate_score", 88)):
            return self._keep_real(Outcome("real", "real_won_before_generation", False), self._ranked_scores())
        if self._a_photo_fits():
            return self._keep_real(Outcome("real", "real_accepted_before_generation", False, "aggressive_real_first"), self._ranked_scores())
        return self._the_best_photo_is_weak(tmpdir / "generated.png")

    def _download(self, tmpdir: Path, start: int = 0) -> list:
        photos = self.collected[start:]
        paths = [tmpdir / f"real_{idx}.png" for idx in range(start, len(self.collected))]
        got = _in_daemon_threads(PHOTOS_AT_ONCE, google_images.download_candidate, photos, paths)
        return [{"path": str(path), "meta": {**meta, "kind": "real"}} for meta, path, ok in zip(photos, paths, got) if ok]

    def _ask_the_judge(self, candidates: list, mode: str) -> dict:
        card = image_judge.CardForTheJudge(self.keyword, self.phrase, self.context, self.card_text)
        judge = image_judge.TheJudge(
            **self.pipeline.judge_extra(self.card),
            model=self.pipeline.config["openai"].get("image_judge_model", "gpt-4.1-mini"),
            log_dir=self.pipeline.log_dir,
        )
        return image_judge.rank_candidates(card=card, judge=judge, candidates=candidates, mode=mode)

    def _rank_the_photos(self, photos: list) -> None:
        rank = self._ask_the_judge(photos, "real_only")
        score = int(rank.get("best_score", 0) or 0)
        if self.best_real is None or score > self.best_real_score:
            self.best_real = photos[max(0, min(int(rank.get("best_index", 0)), len(photos) - 1))]
            self.best_real_score = score
        if rank.get("error"):
            self.judge_errors["judge_error"] = rank["error"]

    def _ranked_scores(self) -> dict:
        return {"best_real_query": self.best_real["meta"].get("query", ""), "best_real_score": self.best_real_score}

    def _the_best_photo_is_weak(self, gen_path: Path) -> bool:
        if self.policy.free_only:
            outcome = Outcome("skipped", "skipped_real_not_found", False, skip_reason="real_too_weak")
            return self._leave_without_image(outcome, self._ranked_scores())
        if not self.card.prompt:
            return self._leave_without_image(Outcome("none", "no_generation_prompt_and_real_too_weak", False), self._ranked_scores())
        if not generate_images.generate_one(self.pipeline.config, self.card.stem, self.card.prompt, dest=gen_path):
            return self._leave_without_image(Outcome("none", "generation_failed_real_too_weak", True), self._ranked_scores())
        return self._compare_with_the_generated_image(gen_path)

    def _compare_with_the_generated_image(self, gen_path: Path) -> bool:
        compare = self._ask_the_judge([
            {"path": self.best_real["path"], "meta": {**self.best_real["meta"], "kind": "real-final"}},
            {"path": str(gen_path), "meta": {"source": "openai", "query": self.card.prompt, "kind": "generated"}},
        ], "real_vs_generated")
        if compare.get("error"):
            self.judge_errors["compare_judge_error"] = compare["error"]
        winner = int(compare.get("best_index", 0) or 0)
        scores = {item.get("index"): int(item.get("score", 0) or 0) for item in compare.get("candidates", [])}
        gen_score, real_score = scores.get(1, 0), scores.get(0, self.best_real_score)
        margin = int(self.pipeline.judge_cfg.get("generated_win_margin", 4))
        if winner == 1 and gen_score >= real_score + margin:
            return self._keep_generated(gen_path, Outcome("gerada", "generated_won", True), dict(self._ranked_scores(), generated_score=gen_score))
        compared = dict(self._ranked_scores(), best_real_score=real_score, generated_score=gen_score)
        if real_score >= self.min_real_score:
            return self._keep_real(Outcome("real", "real_won_after_compare", True), compared)
        return self._keep_generated(gen_path, Outcome("gerada", "generated_defaulted", True), compared)

    def _without_real(self, reason: str) -> bool:
        if self.policy.free_only:
            outcome = Outcome("skipped", "skipped_real_not_found", False, skip_reason=reason)
            return self._leave_without_image(outcome, {"best_real_query": "", "best_real_score": 0})
        if not self.card.prompt:
            return self._leave_without_image(Outcome("none", reason, False))
        if not generate_images.generate_one(self.pipeline.config, self.card.stem, self.card.prompt, dest=self.card.dest):
            return self._leave_without_image(Outcome("none", f"{reason}_generation_failed", True))
        self.pipeline.count_generated(self.card)
        self._record(Outcome("gerada", reason, True))
        return True

    def _photo_to_keep(self) -> str:
        return (self.best_real or self.real_candidates[0])["path"]

    def _keep_real(self, outcome: Outcome, scores: Optional[dict] = None) -> bool:
        self.pipeline.save_real(self._photo_to_keep(), self.card)
        self._record(outcome, scores)
        return True

    def _keep_generated(self, gen_path: Path, outcome: Outcome, scores: dict) -> bool:
        self.pipeline.save_generated(gen_path, self.card)
        self._record(outcome, scores)
        return True

    def _leave_without_image(self, outcome: Outcome, scores: Optional[dict] = None) -> bool:
        self._record(outcome, scores)
        return False

    def _costs(self, final_source: str) -> dict:
        cost = self.pipeline.generated_image_cost
        paid = cost if final_source == "gerada" else 0.0
        saved = {"real": cost, "skipped": cost if self.card.prompt else 0.0}.get(final_source, 0.0)
        return {"actual_cost_usd": paid, "cost_saved_vs_generated_usd": saved}

    def _record(self, outcome: Outcome, scores: Optional[dict] = None) -> None:
        fields = {
            "strategy": outcome.strategy,
            "query_count": len(self.queries),
            "queries": self.queries,
            "query_stats": self.query_stats,
            "openverse_candidate_count": len(self.collected),
            "unique_real_candidates": len(self.real_candidates),
            **(scores or {}),
            "final_source": outcome.final_source,
            "result": outcome.result,
        }
        if outcome.skip_reason:
            fields["skip_reason"] = outcome.skip_reason
        fields["generated_attempted"] = outcome.generated_attempted
        fields.update(self._costs(outcome.final_source), **self.judge_errors, **self.policy.fields())
        self.pipeline.record_pipeline(self.card, fields)
