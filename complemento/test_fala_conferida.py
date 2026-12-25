import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import fala_conferida

LONGA = "He decided to give up his job and move to another city."

ACEITAS = [
    ("Hello, this is how I sound.", "hello this is how I sound"),
    ("ice cream", "ice-cream"),
    ("I can't do it", "I cannot do it"),
    ("I can’t do it", "I can't do it"),
    ("I won't", "I will not"),
    ("I'm gonna go", "I am going to go"),
    ("OK", "Okay"),
    ("Её ёлка", "Ее елка"),
    ("мой", "мой"),
    ("за́мок", "замок"),
    ("1984", "1984"),
    ("1984", "nineteen eighty-four"),
    ("24/7", "twenty-four seven"),
    ("24/7", "24/7"),
    ("I was born in 1984.", "I was born in nineteen eighty-four."),
    ("Ему 25 лет.", "Ему двадцать пять лет."),
    ("Ему 25 лет.", "Ему 25 лет"),
    ("It costs $5 today", "It costs five dollars today"),
    ("It costs $5 today", "It costs 5 dollars today"),
    ("the 3rd time", "the third time"),
    ("в 90-е годы", "в девяностые годы"),
    ("1,000 people", "one thousand people"),
    ("Dr. Smith is here.", "Doctor Smith is here."),
    ("Doctor Smith is here.", "Dr. Smith is here."),
    ("Mr. Brown left.", "Mister Brown left."),
    ("Mr. Brown left.", "Mr. Brown left."),
    ("Tom & Jerry", "Tom and Jerry"),
    ("Tom & Jerry", "Tom & Jerry"),
    ("R&D costs money.", "R and D costs money."),
    ("Apples, pears, etc.", "apples pears et cetera"),
    ("Apples, pears, etc.", "apples pears etc"),
]

RECUSADAS = [
    ("gave up", "give up"),
    ("Dr. Smith is here.", "Smith is here."),
    ("Mr. Brown left.", "Mrs. Brown left."),
    ("Tom & Jerry", "Tom Jerry"),
    ("Apples, pears, etc.", "apples pears"),
    ("The drum is loud.", "The doctorum is loud."),
    ("affect", "effect"),
    ("walk", "walked"),
    ("делать", "сделать"),
    ("замок", "замки"),
    ("I can do it now.", "I can't do it now."),
    ("Я люблю её", "Я не люблю её"),
    (LONGA, "Sure, here it is. " + LONGA),
    ("Could you tell me where the nearest pharmacy is?", "Could you tell me where the nearest"),
    ("1984", "1985"),
    ("1984", "Sure, here it is"),
    ("I was born in 1984.", "I was born in"),
    ("I was born in 1984.", "He was born in nineteen eighty-four."),
    ("I was born in 1984.", "I was born in nineteen eighty-four. That is a famous book by George Orwell."),
    ("Ему 25 лет.", "Ей двадцать пять лет."),
    ("gave up", ""),
    ("gave up", None),
    ("...", "..."),
]


class AFalaDizOTexto(unittest.TestCase):
    def test_a_mesma_sequencia_de_palavras_vale_com_outra_pontuacao_forma_reduzida_ou_numero_por_extenso(self):
        for texto, dito in ACEITAS:
            with self.subTest(texto=texto, dito=dito):
                self.assertTrue(fala_conferida.disse_o_texto(dito, texto))

    def test_uma_palavra_trocada_a_mais_ou_a_menos_nao_e_o_texto(self):
        for texto, dito in RECUSADAS:
            with self.subTest(texto=texto, dito=dito):
                self.assertFalse(fala_conferida.disse_o_texto(dito, texto))


if __name__ == "__main__":
    unittest.main()
