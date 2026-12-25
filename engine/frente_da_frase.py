import re
from typing import Optional

if __package__:
    from .send_to_anki import _BACK_RE, _FRONT_RE
else:
    from send_to_anki import _BACK_RE, _FRONT_RE

_PAR_DO_ALIGNMENT = re.compile(r"^([^\S\n]*\d+[^\S\n]*\|[^\S\n]*)(.+?)([^\S\n]*\|.+)$", re.MULTILINE)
_SEM_YO = str.maketrans("ёЁ", "еЕ")
_DA_MAIS_IGUAL_A_MAIS_PARECIDA = ((None, 0), (_SEM_YO, 0), (_SEM_YO, re.IGNORECASE))


def com_a_frente_da_frase(cartao: str, frase: str) -> str:
    achou = _FRONT_RE.search(cartao)
    if not achou or not _BACK_RE.search(cartao, achou.end()):
        return cartao
    verso = _PAR_DO_ALIGNMENT.sub(lambda par: par.group(1) + como_no_texto(par.group(2), frase) + par.group(3), cartao[achou.end(1):])
    return "%sFront: %s%s" % (cartao[:achou.start()], frase, verso)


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
