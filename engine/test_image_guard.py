import json
import tempfile
import unittest
from pathlib import Path

import image_guard
import provedores
from test_servidor_de_mentira import ServidorDeMentira


def resposta(letra):
    return 200, {"choices": [{"message": {"content": letra}}], "usage": {"prompt_tokens": 80, "completion_tokens": 1}}


class ImageGuardTests(unittest.TestCase):
    def decidir(self, palavra, rota, **mais):
        with tempfile.TemporaryDirectory() as td, ServidorDeMentira({"/v1/chat/completions": rota}) as openai:
            decisao = image_guard.should_generate_image(palavra, provedores.PelaChave("sk-proj-0000", openai.base), td, **mais)
            custos = [json.loads(linha) for linha in (Path(td) / "costs.jsonl").read_text(encoding="utf-8").splitlines()] if (Path(td) / "costs.jsonl").exists() else []
            return decisao, openai.pedidos, custos

    def test_a_concrete_word_is_asked_to_the_model_and_the_cost_is_logged(self):
        decisao, pedidos, custos = self.decidir("bicycle", resposta("C"))
        self.assertTrue(decisao)
        corpo = pedidos[0]["corpo"]
        self.assertEqual(
            (corpo["model"], corpo["max_completion_tokens"], corpo["reasoning_effort"], corpo["messages"][1]),
            ("gpt-6-luna", 16, "none", {"role": "user", "content": "bicycle"}),
        )
        self.assertNotIn("temperature", corpo)
        self.assertEqual([(c["type"], c["model"], c["keyword"]) for c in custos], [("tokens", "gpt-6-luna", "[image_guard] bicycle")])

    def test_an_abstract_answer_skips_the_image(self):
        self.assertFalse(self.decidir("bicycle", resposta("A"))[0])

    def test_a_concrete_answer_with_punctuation_still_generates_the_image(self):
        for letra in ("C.", "**C**", "_C_", "(C)", "c - concrete", "Concrete."):
            self.assertTrue(self.decidir("bicycle", resposta(letra))[0], letra)

    def test_another_word_that_starts_with_c_is_not_a_concrete_answer(self):
        for outra in ("Category: A", "Can't tell"):
            self.assertFalse(self.decidir("bicycle", resposta(outra))[0], outra)

    def test_an_abstract_pattern_is_decided_without_asking_the_model(self):
        decisao, pedidos, _ = self.decidir("resilience", resposta("C"))
        self.assertEqual((decisao, pedidos), (False, []))

    def test_any_error_from_the_model_defaults_to_generating_the_image(self):
        self.assertTrue(self.decidir("bicycle", (500, {"error": {"message": "x"}}))[0])

    def test_the_cost_label_can_be_something_other_than_the_word(self):
        _, _, custos = self.decidir("bicycle", resposta("C"), label="1760000000000-0")
        self.assertEqual([c["keyword"] for c in custos], ["[image_guard] 1760000000000-0"])

    def test_a_passing_429_is_asked_again_and_the_model_still_decides(self):
        vezes = []
        decisao, pedidos, _ = self.decidir("bicycle", lambda pedido: (vezes.append(1), (429, {"error": {"code": "rate_limit_exceeded"}}) if len(vezes) == 1 else resposta("A"))[1])
        self.assertEqual((decisao, len(pedidos)), (False, 2))


if __name__ == "__main__":
    unittest.main()
