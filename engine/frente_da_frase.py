import re
from typing import Iterator, List, Optional, Tuple

if __package__:
    from .send_to_anki import _BACK_RE, _FRONT_RE
else:
    from send_to_anki import _BACK_RE, _FRONT_RE

_PAR_DO_ALIGNMENT = re.compile(r"^([^\S\n]*\d+[^\S\n]*\|[^\S\n]*)(.+?)([^\S\n]*\|.+)$", re.MULTILINE)
_SEM_YO = str.maketrans("ёЁ", "еЕ")
_ACENTO_TONICO = "\u0301"
_TALVEZ_ACENTO = _ACENTO_TONICO + "?"
_DA_MAIS_IGUAL_A_MAIS_PARECIDA = ((None, 0), (_SEM_YO, 0), (_SEM_YO, re.IGNORECASE))


def com_a_frente_da_frase(cartao: str, frase: str) -> str:
    achou = _FRONT_RE.search(cartao)
    if not achou or not _BACK_RE.search(cartao, achou.end()):
        return cartao
    verso = cartao[achou.end(1):]
    palavras = iter(_como_na_frase([par.group(2) for par in _PAR_DO_ALIGNMENT.finditer(verso)], frase))
    verso = _PAR_DO_ALIGNMENT.sub(lambda par: par.group(1) + next(palavras) + par.group(3), verso)
    return "%sFront: %s%s" % (cartao[:achou.start()], frase, verso)


def _como_na_frase(trechos: List[str], frase: str) -> List[str]:
    ocupados: List[Tuple[int, int]] = []
    com_yo = {i: _ocupar(trecho, frase, None, ocupados) for i, trecho in enumerate(trechos) if _tem_yo(trecho)}
    return [com_yo.get(i) or _ocupar(trecho, frase, _SEM_YO, ocupados) or trecho for i, trecho in enumerate(trechos)]


def _tem_yo(trecho: str) -> bool:
    return trecho != trecho.translate(_SEM_YO)


def _ocupar(trecho: str, frase: str, troca: Optional[dict], ocupados: List[Tuple[int, int]]) -> Optional[str]:
    livre = next((lugar for lugar in _lugares(trecho, frase, troca) if _esta_livre(lugar, ocupados)), None)
    if livre is None:
        return None
    ocupados.append(livre)
    return frase[livre[0]:livre[1]]


def _esta_livre(lugar: Tuple[int, int], ocupados: List[Tuple[int, int]]) -> bool:
    return all(lugar[1] <= inicio or fim <= lugar[0] for inicio, fim in ocupados)


def _lugares(trecho: str, frase: str, troca: Optional[dict]) -> Iterator[Tuple[int, int]]:
    letras = "".join(re.escape(letra) + _TALVEZ_ACENTO for letra in trecho.replace(_ACENTO_TONICO, "").translate(troca or {}))
    inteira = r"(?<![\w%s])%s(?![\w%s])" % (_ACENTO_TONICO, letras, _ACENTO_TONICO)
    for opcoes in (0, re.IGNORECASE):
        for achado in re.finditer(inteira, frase.translate(troca or {}), opcoes):
            yield achado.span()


def como_no_texto(trecho: str, texto: str) -> str:
    for troca, opcoes in _DA_MAIS_IGUAL_A_MAIS_PARECIDA:
        lugar = _palavra_inteira(trecho, texto, troca, opcoes)
        if lugar:
            return texto[lugar.start():lugar.end()]
    return trecho


def _palavra_inteira(trecho: str, texto: str, troca: Optional[dict], opcoes: int) -> Optional[re.Match]:
    if troca:
        trecho, texto = trecho.translate(troca), texto.translate(troca)
    return re.search(r"(?<!\w)%s(?!\w)" % re.escape(trecho), texto, opcoes)
