import unittest

import config_loader
import generate_audio
import parser as mining_parser


def vozes_da_linha(config, linha, ru=False, card_text=None):
    entrada = (mining_parser.parse_mining_line_ru if ru else mining_parser.parse_mining_line)(linha)
    palavra, frase = generate_audio.voices(mining_parser.get_card_jobs(entrada)[0], card_text, config)
    return [palavra, frase]


def falado(linha, ru=False, card_text=None, profiles=None):
    config = config_loader.base_config()
    if profiles:
        config["tts"]["profiles"].update(profiles)
    return vozes_da_linha(config, linha, ru, card_text)


def falado_no_idioma(lang, linha):
    return vozes_da_linha(dict(config_loader.base_config(), lang=lang), linha, ru=lang == "ru")


class WhatACardSays(unittest.TestCase):
    def test_a_card_speaks_its_word_and_the_phrase_of_its_card_file_with_the_accents_of_the_config(self):
        texto = "Front: She *gave up* smoking [Phrase with keyword highlighted:]\n\nBack: give up\n"
        self.assertEqual(falado("give up : She gave up smoking", card_text=texto),
                         [("give up", "en", "com"), ("She gave up smoking", "en", "co.uk")])

    def test_the_accents_of_a_job_override_the_profile_of_its_language(self):
        profiles = {"en": {"word": {"lang": "en", "tld": "com.au"}, "phrase": {"lang": "en", "tld": "ca"}}}
        self.assertEqual(falado("give up : She gave up smoking", profiles=profiles),
                         [("give up", "en", "com.au"), ("She gave up smoking", "en", "ca")])

    def test_cyrillic_text_is_spoken_with_the_russian_profile(self):
        self.assertEqual(falado("Я не мальчик!", ru=True), [("Я не", "ru", "ru"), ("Я не мальчик!", "ru", "ru")])

    def test_the_brackets_of_the_mining_line_are_not_spoken(self):
        dito = falado("give up : She gave up smoking [Context: Série - The Office - S01E01]")
        self.assertEqual([texto for texto, _, _ in dito], ["give up", "She gave up smoking"])

    def test_a_russian_card_that_names_its_own_word_speaks_that_word_and_not_the_first_two_words_of_the_line(self):
        texto = "Front\nОна приходила вчера.\n\nBack\nWord: приходила\n\nStress: приходи\u0301ла\n"
        self.assertEqual(
            falado("Она приходила вчера.", ru=True, card_text=texto),
            [("приходила", "ru", "ru"), ("Она приходила вчера.", "ru", "ru")])
        self.assertEqual(generate_audio.word_from_card_text(texto), "приходила")

    def test_the_stress_mark_of_the_word_of_a_card_is_not_spoken(self):
        self.assertEqual(generate_audio.word_from_card_text("Back\nWord: приходи\u0301ла\n"), "приходила")

    def test_a_card_that_does_not_name_a_word_keeps_the_keyword_of_its_line(self):
        self.assertIsNone(generate_audio.word_from_card_text("Front\nЯ не мальчик!\n\nBack\nPronunciation: ia ni MAL-tchik\n"))
        self.assertEqual(falado("Я не мальчик!", ru=True, card_text="Front\nЯ не мальчик!\n\nBack\nPronunciation: ia\n")[0], ("Я не", "ru", "ru"))

    def test_the_card_of_each_new_language_is_spoken_in_its_own_language(self):
        casos = [
            ("es", "es", "dejar : Quiero dejar de fumar"),
            ("fr", "fr", "pain : Je mange du pain"),
            ("ja", "ja", "学生 : 私は学生です"),
            ("de", "de", "Gift : Das ist Gift"),
            ("ko", "ko", "학생 : 저는 학생입니다"),
            ("it", "it", "pane : Mangio il pane"),
            ("zh", "zh-CN", "学生 : 我是学生"),
            ("pt", "pt", "pão : Eu como pão"),
        ]
        for lang, codigo, linha in casos:
            with self.subTest(lang=lang):
                palavra, frase = linha.split(" : ")
                self.assertEqual(falado_no_idioma(lang, linha), [(palavra, codigo, "com"), (frase, codigo, "com")])

    def test_a_cyrillic_word_inside_a_card_of_a_new_language_does_not_change_its_voice(self):
        self.assertEqual(falado_no_idioma("fr", "мир : Le mot мир veut dire paix"),
                         [("мир", "fr", "com"), ("Le mot мир veut dire paix", "fr", "com")])

    def test_the_english_and_russian_cards_keep_the_voice_of_the_alphabet_of_each_text(self):
        self.assertEqual(falado_no_idioma("en", "give up : She gave up smoking"), [("give up", "en", "com"), ("She gave up smoking", "en", "co.uk")])
        self.assertEqual(falado_no_idioma("ru", "Я не мальчик!"), [("Я не", "ru", "ru"), ("Я не мальчик!", "ru", "ru")])
        self.assertEqual(falado_no_idioma("ru", "iPhone : Мой iPhone сломался"), [("iPhone", "en", "com"), ("Мой iPhone сломался", "ru", "ru")])


    def test_a_language_without_a_voice_raises_its_own_error_and_no_code_goes_on(self):
        for lang in ("xx", "pt-BR", "zh-TW", "EN", "Fr", "RU"):
            with self.subTest(lang=lang):
                with self.assertRaises(generate_audio.IdiomaSemVoz) as falhou:
                    falado_no_idioma(lang, "give up : She gave up smoking")
                self.assertEqual(falhou.exception.codigo, "tts_lang_unsupported")

    def test_a_card_without_a_language_keeps_the_voice_of_the_alphabet_of_each_text(self):
        for lang in ("", None):
            with self.subTest(lang=lang):
                self.assertEqual(falado_no_idioma(lang, "give up : She gave up smoking"), falado("give up : She gave up smoking"))
                self.assertEqual(falado_no_idioma(lang, "мир : The word мир means peace"), falado("мир : The word мир means peace"))


if __name__ == "__main__":
    unittest.main()
