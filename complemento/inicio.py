import dataclasses
import os
from dataclasses import dataclass

from . import anki_de_teste, do_computador, pasta_de_dados, registro, tipo_de_nota
from .baralhos import ColecaoIndisponivel
from .configuracao import ATUALIZACAO_AUTOMATICA, PORTA, VERSAO
from .do_computador import ABRIDOR_DESTE_COMPUTADOR, PASSAGEM_DESTE_COMPUTADOR
from .esperas import Esperas
from .montagem_da_conexao import Ambiente, Fronteiras, Porta, montar
from .servicos_de_fora import ServicosDeFora
from .servidor import Conexao


@dataclass(frozen=True)
class Arredores:
    porta: int = PORTA
    colecao: object = None
    item_de_login: object = None
    servicos: object = ServicosDeFora()
    esperas: object = None
    abridor: object = ABRIDOR_DESTE_COMPUTADOR
    ao_abrir_o_perfil: object = None
    passagem: object = PASSAGEM_DESTE_COMPUTADOR
    anki_web: object = None
    atualizacao_automatica: bool = ATUALIZACAO_AUTOMATICA
    pasta_base_do_anki: object = None
    outras_copias: tuple = ()


def _montar_a_conexao(dados, ambiente, perfil_aberto, arredores):
    fronteiras = Fronteiras(
        colecao=arredores.colecao, item_de_login=do_computador.item_de_login(arredores.item_de_login),
        atualizacao=do_computador.atualizacao(dados, arredores.anki_web, arredores.atualizacao_automatica, ambiente))
    return Conexao(Porta(arredores.porta), montar(ambiente, arredores.servicos, arredores.esperas or Esperas(), fronteiras), perfil_aberto)


def iniciar(pasta_do_complemento, perfil_aberto, arredores=Arredores()):
    logger = registro.silencioso()
    try:
        dados = pasta_de_dados.preparar(pasta_do_complemento)
        logger = registro.criar(dados.logs)
        arredores = dataclasses.replace(arredores, porta=anki_de_teste.porta_da_conexao(os.environ, arredores.pasta_base_do_anki, arredores.porta))
        _registrar_as_outras_copias(logger, pasta_do_complemento, arredores.outras_copias)
        conexao = _montar_a_conexao(dados, Ambiente(dados, logger, VERSAO), perfil_aberto, arredores)
        conexao.outras_copias = arredores.outras_copias
        _cuidar_do_perfil(conexao, do_computador.abridor(arredores.abridor, pasta_do_complemento, dados, arredores.porta), arredores.ao_abrir_o_perfil, logger)
        return _subir(conexao, do_computador.passagem(arredores.passagem, arredores.porta))
    except Exception:
        logger.exception("O complemento não conseguiu iniciar")
        return None


def _registrar_as_outras_copias(logger, pasta_do_complemento, outras):
    if outras:
        logger.warning("Há outra pasta do PerpetualMiner ao lado desta (%s): %s. As cópias disputam a porta %d e o registro; nada foi apagado",
                       os.path.basename(os.path.abspath(pasta_do_complemento)), ", ".join(outras), PORTA)


def _subir(conexao, passagem):
    if passagem is not None and passagem.pendente(conexao):
        conexao.iniciar_depois(lambda cancelado: passagem.fazer(conexao, cancelado))
    elif not conexao.iniciar():
        return None
    conexao.atualizacao.iniciar()
    return conexao


def _preparar_a_colecao(conexao, logger):
    try:
        feito = tipo_de_nota.preparar(conexao.colecao)
    except ColecaoIndisponivel:
        return
    except Exception:
        logger.exception("A coleção não foi preparada")
        return
    if any(feito["tipos"].values()) or feito["baralhos"]:
        logger.info("A coleção foi preparada: tipos de nota criados %s, Baralhos criados %s", sorted(l for l, c in feito["tipos"].items() if c), feito["baralhos"])


def _atualizar_o_item_de_login(item, logger):
    if item is None:
        return
    try:
        if item.reescrever_se_difere():
            logger.info("O item de login de “Abrir o Anki com o computador” foi reescrito: %s", item.caminho)
    except Exception as erro:
        logger.warning("O item de login não foi conferido: %s", erro)


def _escrever_no_abridor(conexao, abridor, marcado, logger):
    try:
        perfis = conexao.colecao.perfis()
    except Exception:
        perfis = []
    if perfis and marcado not in perfis:
        marcado = None
    try:
        abridor.escrever(marcado)
    except Exception as erro:
        logger.warning("O abridor não foi escrito: %s", erro)


def _reagir_ao_perfil(conexao, abridor, logger):
    _atualizar_o_item_de_login(conexao.item_de_login, logger)
    try:
        marcado = conexao.perfil_fixo.marcar_se_falta(conexao.perfil_aberto())
    except Exception as erro:
        logger.warning("O perfil aberto não foi marcado: %s", erro)
        return
    _preparar_a_colecao(conexao, logger)
    if abridor is not None:
        _escrever_no_abridor(conexao, abridor, marcado, logger)


def _cuidar_do_perfil(conexao, abridor, ao_abrir_o_perfil, logger):
    def reagir():
        _reagir_ao_perfil(conexao, abridor, logger)

    conexao.ao_mudar_o_perfil = reagir
    reagir()
    if ao_abrir_o_perfil is not None:
        try:
            ao_abrir_o_perfil(reagir)
        except Exception:
            logger.exception("O perfil e o abridor não vão acompanhar o perfil que abrir")
