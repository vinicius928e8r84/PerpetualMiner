import html
import re
from dataclasses import dataclass

from .motor import estilos, generate_audio, generate_cards, nota_do_cartao, send_to_anki
from .motor.parser import CardJob, MiningEntry
from .normalizacao import extract_bold_texts
from .nota_a_gravar import FrenteDoCartao

CARTAO_SIMPLES_LIGADO = False
PRODUCAO = "producao"
_COMECO_DE_TAG = re.compile(r"<[a-z/!?]", re.IGNORECASE)


@dataclass(frozen=True)
class FraseComTermo:
    lang: str
    frase: str
    termo: str
    contexto: str = ""


def _numa_linha(texto):
    return " ".join(texto.split())


def _como_campo(texto):
    return html.escape(texto, quote=False)


def _o_navegador_leria_como_html(texto):
    return html.unescape(texto) != texto or _COMECO_DE_TAG.search(texto) is not None


def _como_a_ia_grava(texto):
    return texto


def _o_termo_inteiro(termo):
    letras = re.sub("[её]", "[её]", re.escape(termo), flags=re.IGNORECASE)
    return re.compile(r"(?<!\w)%s(?!\w)" % letras, re.IGNORECASE)


def _com_o_termo_marcado(frase, termo, escrever):
    if not termo:
        return escrever(frase)
    marcada, fim = "", 0
    for achou in _o_termo_inteiro(termo).finditer(frase):
        marcada += "%s<b>%s</b>" % (escrever(frase[fim:achou.start()]), escrever(achou.group(0)))
        fim = achou.end()
    return marcada + escrever(frase[fim:])


def _frase_da_nota(minerada):
    escrever = _como_campo if _o_navegador_leria_como_html(minerada.frase) else _como_a_ia_grava
    return _com_o_termo_marcado(minerada.frase, minerada.termo, escrever)


def _pergunta_da_producao(valores):
    return valores["lacuna"] or valores["palavra"]


def _nota(minerada, da_frase, da_palavra, frente):
    frase, contexto = _frase_da_nota(minerada), _numa_linha(minerada.contexto)
    nomes = estilos.idioma(minerada.lang)["campos"]
    valores = {
        "frase": frase,
        "palavra": _como_campo(minerada.termo),
        "lacuna": nota_do_cartao._frase_com_lacuna(_com_o_termo_marcado(minerada.frase, minerada.termo, _como_campo), ""),
        "fonte": _como_campo(contexto),
        "audio_da_frase": "[sound:%s]" % da_frase,
        "audio_da_palavra": "[sound:%s]" % da_palavra,
    }
    if frente == PRODUCAO:
        valores["definicao"] = _pergunta_da_producao(valores)
    return {
        "campos": {nomes[chave]: valor for chave, valor in valores.items() if valor},
        "campo_da_frente": nomes["frase"],
        "frente_normalizada": send_to_anki.normalize_front(frase, minerada.lang),
        "etiquetas": send_to_anki._extract_tags_from_card("Source Context: %s" % contexto),
    }


class FrenteDoCartaoSimples(FrenteDoCartao):
    def __init__(self, campos, nota, lang):
        super().__init__(campos, nota["frente_normalizada"], lambda valor: send_to_anki.normalize_front(valor, lang))
        self._campo_da_palavra = estilos.idioma(lang)["campos"]["palavra"]
        self._termos = self._termos_marcados(nota["campos"])

    def esta_em(self, cartao):
        return super().esta_em(cartao) and not self._ensina_outro_termo(dict(cartao["campos"]))

    def _termos_marcados(self, campos):
        return {self.normalizar(marcado) for nome in self.campos for marcado in extract_bold_texts(campos.get(nome))}

    def _ensina_outro_termo(self, campos):
        marcados = self._termos_marcados(campos)
        palavra = self.normalizar(generate_cards._strip_back_headword_separator(campos.get(self._campo_da_palavra)))
        return bool(self._termos and marcados) and self._termos.isdisjoint(marcados | {palavra})


class CartaoSimples:
    def __init__(self, voz_do_google):
        self.voz_do_google = voz_do_google

    def montar(self, minerada, guid, config, frente):
        frase, termo = _numa_linha(minerada.frase), _numa_linha(minerada.termo)
        trabalho = CardJob(keyword=termo, phrase=frase, is_generated=False, entry=MiningEntry([termo], frase))
        fala_da_palavra, fala_da_frase = generate_audio.voices(trabalho, None, config)
        da_palavra, da_frase = guid + "_word.mp3", guid + "_phrase.mp3"
        arquivos = {da_palavra: self.voz_do_google.audio(*fala_da_palavra), da_frase: self.voz_do_google.audio(*fala_da_frase)}
        return _nota(FraseComTermo(minerada.lang, frase, termo, minerada.contexto), da_frase, da_palavra, frente), arquivos


def cartao_simples(voz_do_google, ligado=CARTAO_SIMPLES_LIGADO):
    return CartaoSimples(voz_do_google) if ligado else None
