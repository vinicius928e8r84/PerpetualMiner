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
    except (OSError, ValueError, KeyError, TypeError):
        return False


def _desativada_no_anki(pasta):
    try:
        with open(os.path.join(pasta, "meta.json"), encoding="utf-8") as arquivo:
            return json.load(arquivo).get("disabled") is True
    except (OSError, ValueError, AttributeError):
        return False


def achar(pasta_do_complemento):
    esta = os.path.abspath(pasta_do_complemento)
    extensoes = os.path.dirname(esta)
    try:
        nomes = sorted(os.listdir(extensoes))
    except OSError:
        return Copias(os.path.basename(esta), ())
    outras = []
    for nome in nomes:
        pasta = os.path.join(extensoes, nome)
        if os.path.realpath(pasta) != os.path.realpath(esta) and os.path.isdir(pasta) and _e_do_perpetualminer(pasta) and not _desativada_no_anki(pasta):
            outras.append(nome)
    return Copias(os.path.basename(esta), tuple(outras))
