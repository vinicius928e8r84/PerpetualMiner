import json
import os
from collections import namedtuple

NOME_NO_MANIFESTO = "perpetualminer"

Copias = namedtuple("Copias", "esta outras")


def _e_do_perpetualminer(pasta):
    try:
        with open(os.path.join(pasta, "manifest.json"), encoding="utf-8") as arquivo:
            manifesto = json.load(arquivo)
        return str(manifesto["name"]).strip().casefold() == NOME_NO_MANIFESTO
    except Exception:
        return False


def _desativada_no_anki(pasta):
    try:
        with open(os.path.join(pasta, "meta.json"), encoding="utf-8") as arquivo:
            return json.load(arquivo).get("disabled") is True
    except Exception:
        return False


def _e_outra_pasta(pasta, esta):
    return os.path.realpath(pasta) != os.path.realpath(esta) and os.path.isdir(pasta)


def _carregada_pelo_anki(pasta, esta):
    try:
        return _e_outra_pasta(pasta, esta) and _e_do_perpetualminer(pasta) and not _desativada_no_anki(pasta)
    except Exception:
        return False


def achar(pasta_do_complemento):
    try:
        return _achar(pasta_do_complemento)
    except Exception:
        return Copias(os.path.basename(os.path.abspath(str(pasta_do_complemento))), ())


def _achar(pasta_do_complemento):
    esta = os.path.abspath(pasta_do_complemento)
    extensoes = os.path.dirname(esta)
    try:
        nomes = sorted(os.listdir(extensoes))
    except OSError:
        return Copias(os.path.basename(esta), ())
    outras = [nome for nome in nomes if _carregada_pelo_anki(os.path.join(extensoes, nome), esta)]
    return Copias(os.path.basename(esta), tuple(outras))
