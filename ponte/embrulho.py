import base64

from complemento import baralhos
from complemento.motor import send_to_anki
from complemento.nota_a_gravar import FrenteDoCartao, NotaAGravar

SIMPLES = (str, int, float, bool, type(None))


class NaoSeEmbrulha(TypeError):
    pass


def _lista(valores):
    return [embrulhar(valor) for valor in valores]


def _da_nota(nota):
    return _lista((nota.baralho, nota.tipo_de_nota, nota.campos, tuple(nota.etiquetas), nota.guid, nota.midia))


def _da_frente(frente):
    if not frente.lang:
        raise NaoSeEmbrulha("frente sem a língua")
    return _lista((frente.campos, frente.normalizada, frente.lang))


def _a_frente(partes):
    campos, normalizada, lang = _desfeitos(partes)
    return FrenteDoCartao(campos, normalizada, lambda valor: send_to_anki.normalize_front(valor, lang), lang)


def _desfeitos(partes):
    return [desembrulhar(parte) for parte in partes]


PARA_FORA = (
    (list, "lista", _lista),
    (tuple, "tupla", _lista),
    ((set, frozenset), "conjunto", _lista),
    (dict, "mapa", lambda mapa: [[embrulhar(chave), embrulhar(valor)] for chave, valor in mapa.items()]),
    (bytes, "bytes", lambda dados: base64.b64encode(dados).decode("ascii")),
    (NotaAGravar, "nota", _da_nota),
    (FrenteDoCartao, "frente", _da_frente),
)
PARA_DENTRO = {
    "lista": _desfeitos,
    "tupla": lambda partes: tuple(_desfeitos(partes)),
    "conjunto": lambda partes: set(_desfeitos(partes)),
    "mapa": lambda pares: {desembrulhar(chave): desembrulhar(valor) for chave, valor in pares},
    "bytes": lambda texto: base64.b64decode(texto, validate=True),
    "nota": lambda partes: NotaAGravar(*_desfeitos(partes)),
    "frente": _a_frente,
}


def embrulhar(valor):
    if isinstance(valor, SIMPLES):
        return valor
    for tipo, nome, converter in PARA_FORA:
        if isinstance(valor, tipo):
            return [nome, converter(valor)]
    raise NaoSeEmbrulha(type(valor).__name__)


def desembrulhar(valor):
    if isinstance(valor, SIMPLES):
        return valor
    nome, partes = valor
    return PARA_DENTRO[nome](partes)


class FalhaNoAnki(Exception):
    pass


def embrulhar_o_erro(erro):
    if isinstance(erro, baralhos.OutroPerfil):
        return ["OutroPerfil", [erro.aberto, erro.marcado]]
    if isinstance(erro, baralhos.PerfilSumiu):
        return ["PerfilSumiu", [erro.marcado, erro.aberto]]
    for tipo in (baralhos.ColecaoIndisponivel, baralhos.TipoDeNotaAusente, baralhos.TipoDeNotaAlterado):
        if isinstance(erro, tipo):
            return [tipo.__name__, [str(erro)]]
    return ["FalhaNoAnki", [type(erro).__name__]]


ERROS = {
    tipo.__name__: tipo
    for tipo in (baralhos.OutroPerfil, baralhos.PerfilSumiu, baralhos.ColecaoIndisponivel, baralhos.TipoDeNotaAusente, baralhos.TipoDeNotaAlterado, FalhaNoAnki)
}


def desembrulhar_o_erro(embrulhado):
    nome, partes = embrulhado
    return ERROS[nome](*partes)
