import unittest

import test_image_real_first_outcomes as outcomes
from test_image_real_first_outcomes import SIX_QUERIES, SIX_QUERIES_CARD, Scenario, shipped_judge


def photo(name, title="", tags=(), **others):
    return dict({"url": f"mock://{name}", "title": title, "tags": list(tags), "query": SIX_QUERIES[0]}, **others)


def without_words(count):
    return [photo(f"plain-{n}", title="Harbour at dusk", tags=["sea"]) for n in range(count)]


def urls(*names):
    return [f"mock://{name}" for name in names]


class PhotosSentToTheJudge(unittest.TestCase):
    choose = outcomes.RealFirstOutcomes.choose

    def judged(self, photos, later_photos=(), score=95, judge_cfg=None):
        found = {SIX_QUERIES[0]: photos, SIX_QUERIES[3]: later_photos}
        rounds = []

        def judge(**kwargs):
            if kwargs["mode"] == "real_vs_generated":
                return outcomes._compare(1, 0, 90)
            rounds.append([candidate["meta"]["url"] for candidate in kwargs["candidates"]])
            return {"best_index": 0, "best_score": score}

        self.choose(Scenario(
            card_text=SIX_QUERIES_CARD,
            search=lambda query, limit=8, **hosts: list(found.get(query, [])),
            judge=judge,
            judge_cfg=shipped_judge() if judge_cfg is None else judge_cfg,
        ))
        return rounds

    def test_the_eight_photos_with_more_words_of_the_queries_go_and_not_the_first_eight_of_the_search(self):
        photos = without_words(9) + [
            photo("one", tags=["cake"]),
            photo("three", title="Slice of cake", tags=["smile"]),
            photo("two", title="Exam", tags=["desk"]),
        ]
        self.assertEqual(self.judged(photos), [urls("three", "two", "one", "plain-0", "plain-1", "plain-2", "plain-3", "plain-4")])

    def test_photos_with_the_same_number_of_words_stay_in_the_order_of_the_search(self):
        photos = [photo("z", tags=["cake"]), photo("none"), photo("a", title="Desk"), photo("m", tags=["smile"])]
        self.assertEqual(self.judged(photos), [urls("z", "a", "m", "none")])

    def test_a_photo_without_tags_counts_by_the_title_and_stays_in_the_list(self):
        no_tags = {"url": "mock://no-tags", "title": "Exam desk"}
        empty = {"url": "mock://empty"}
        self.assertEqual(self.judged([empty, photo("tagged", tags=["cake"]), no_tags]), [urls("no-tags", "tagged", "empty")])

    def test_fewer_than_eight_photos_all_go_in_order(self):
        self.assertEqual(self.judged(without_words(2) + [photo("cake", tags=["cake"])]), [urls("cake", "plain-0", "plain-1")])

    def test_size_shape_and_category_drop_no_photo(self):
        odd = [
            photo("tiny", tags=["cake"], width=1, height=1),
            photo("strip", tags=["cake"], width=9000, height=10),
            photo("drawing", tags=["cake", "logo", "clipart"], category="illustration"),
        ]
        self.assertEqual(self.judged(without_words(8) + odd)[0][:3], urls("tiny", "strip", "drawing"))

    def test_a_word_counts_once_whole_and_in_any_case(self):
        photos = [
            photo("repeated", title="cake cake", tags=["cake", "Cake"]),
            photo("inside-another-word", tags=["cakewalk", "examine", "desktop"]),
            photo("two", title="CAKE", tags=["Birthday Smile"]),
        ]
        self.assertEqual(self.judged(photos), [urls("two", "repeated", "inside-another-word")])

    def test_words_of_the_queries_not_searched_yet_count_too(self):
        self.assertEqual(self.judged([photo("plain"), photo("last-query", tags=["cake"])]), [urls("last-query", "plain")])

    def test_neither_round_sends_more_than_eight(self):
        later = [photo(f"later-{n}") for n in range(11)] + [photo("later-cake", tags=["cake"])]
        first, second = self.judged(without_words(12), later, score=10)
        self.assertEqual((len(first), second), (8, urls("later-cake", *(f"later-{n}" for n in range(7)))))

    def test_the_limit_comes_from_the_config_and_a_config_without_it_sends_eight(self):
        without_it = {name: value for name, value in shipped_judge().items() if name != "judge_candidate_limit"}
        sent = [len(self.judged(without_words(12), judge_cfg=cfg)[0]) for cfg in (shipped_judge(), without_it, dict(without_it, judge_candidate_limit=5))]
        self.assertEqual((shipped_judge().get("judge_candidate_limit"), sent), (8, [8, 8, 5]))

    def test_the_photo_kept_is_the_one_the_judge_chose_with_its_own_licence_and_credit(self):
        photos = [dict(item, creator=f"author of {item['url']}", license=f"licence of {item['url']}") for item in without_words(9) + [photo("cake", tags=["cake"])]]
        compared = []

        def judge(**kwargs):
            if kwargs["mode"] == "real_only":
                return {"best_index": 0, "best_score": 10}
            compared.append(kwargs["candidates"][0]["meta"])
            return outcomes._compare(0, 80, 10)

        _, sources, saved, _ = self.choose(Scenario(
            card_text=SIX_QUERIES_CARD,
            search=lambda query, limit=8, **hosts: photos if query == SIX_QUERIES[0] else [],
            judge=judge,
            judge_cfg=shipped_judge(),
        ))
        self.assertEqual((sources, saved), ({"bone": "real"}, b"mock://cake"))
        self.assertEqual([(meta["creator"], meta["license"]) for meta in compared], [("author of mock://cake", "licence of mock://cake")])


if __name__ == "__main__":
    unittest.main()
