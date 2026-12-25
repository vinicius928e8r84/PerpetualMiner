import itertools
import re
import unicodedata

_REDUZIDAS = (
    (r"\bcan't\b|\bcannot\b", "can not"), (r"\bwon't\b", "will not"), (r"\bshan't\b", "shall not"), (r"n't\b", " not"),
    (r"\bi'm\b", "i am"), (r"'re\b", " are"), (r"'ve\b", " have"), (r"'ll\b", " will"),
    (r"\b(it|he|she|that|what|there|here|who|where|how)'s\b", r"\1 is"),
    (r"\bgonna\b", "going to"), (r"\bwanna\b", "want to"), (r"\bgotta\b", "got to"), (r"\bokay\b", "ok"),
    (r"\bdr\b", "doctor"), (r"\bmr\b", "mister"), (r"&", " and "), (r"\betc\b", "et cetera"),
)
_FIM_DO_NUMERO = re.compile(r"(\d)(?:'?s|st|nd|rd|th|-[а-я]{1,3})\b")
_PALAVRA = re.compile(r"\d+|[^\W\d_]+")
_COMECO_DE_NUMERO = (
    "zero|oh|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twel|thir|for|fif|twen|first|second|a hundred|a thousand|minus|plus|number|"
    "нол|нул|од[ин]|перв|дв[аеу]|втор|тр[иеь]|четв|четы|пят|шест|сем|седьм|вос|девя|дес|сорок|ст[оа]|тысяч|миллион|полтор|минус|плюс|номер"
)


def _palavras(texto):
    limpo = unicodedata.normalize("NFC", str(texto or "").casefold()).replace("ё", "е").replace("’", "'")
    limpo = "".join(letra for letra in limpo if unicodedata.category(letra) != "Mn")
    for reduzida, inteira in _REDUZIDAS:
        limpo = re.sub(reduzida, inteira, limpo)
    return _PALAVRA.findall(_FIM_DO_NUMERO.sub(r"\1", limpo))


def _com_espaco_ou_sem(palavras):
    return " ?".join("".join(palavras))


def _numero_falado(algarismos):
    escrito = _com_espaco_ou_sem(algarismos) + r"(?: [^\W\d]+)?"
    por_extenso = r"(?=%s)[^\W\d]+(?: [^\W\d]+){0,%d}" % (_COMECO_DE_NUMERO, len("".join(algarismos)) + 1)
    return "(?:%s|%s)" % (escrito, por_extenso)


def disse_o_texto(dito, texto):
    pedidas = _palavras(texto)
    if not pedidas:
        return False
    partes = [_numero_falado(list(grupo)) if numero else _com_espaco_ou_sem(grupo) for numero, grupo in itertools.groupby(pedidas, str.isdigit)]
    return re.fullmatch(" ?".join(partes), " ".join(_palavras(dito))) is not None
