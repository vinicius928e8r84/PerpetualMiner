import argparse
import os
import signal
import sys
import threading

from complemento import pasta_de_dados, registro
from complemento.configuracao import PORTA, VERSAO
from complemento.esperas import Esperas
from complemento.montagem_da_conexao import Ambiente, Fronteiras, Porta, montar
from complemento.pareamento import Pareamento
from complemento.servicos_de_fora import ServicosDeFora

from . import segredo_do_canal
from .atendente_da_ponte import ConexaoDaPonte
from .canal import Canal
from .colecao_da_ponte import ColecaoDaPonte
from .colecao_fechada import ColecaoFechada
from .copia_da_colecao import CopiaDaColecao
from .envio_da_ponte import TrabalhoDaPonte
from .imagem_pelo_pillow import AdaptadorPillow
from .perfis_do_anki import PerfisDoAnki, pasta_padrao

ESPERA_DA_PORTA_S = 5


class Ponte:
    espera_da_porta_s = ESPERA_DA_PORTA_S

    def __init__(self, pasta_dos_dados, perfis, porta, leitor=ColecaoFechada):
        dados = pasta_de_dados.preparar(pasta_dos_dados)
        self.logger = registro.criar(dados.logs)
        self._copia = CopiaDaColecao(dados.raiz)
        self._raiz, self.canal = dados.raiz, Canal()
        self.colecao = colecao = ColecaoDaPonte(perfis, self._copia, self.canal, leitor)
        fronteiras = Fronteiras(colecao=colecao, adaptador_de_imagem=AdaptadorPillow(), trabalho=TrabalhoDaPonte)
        pecas = montar(Ambiente(dados, self.logger, VERSAO), ServicosDeFora(), Esperas(), fronteiras)
        do_canal = Pareamento(segredo_do_canal.caminho(self._raiz), self.logger)
        self.conexao = ConexaoDaPonte(Porta(porta), pecas, colecao.perfil_aberto).com_o_canal(self.canal, do_canal)
        self._sair = threading.Event()

    def sair(self, *_):
        self._sair.set()

    def rodar(self, avisar):
        try:
            while not self._sair.is_set() and not self.conexao.iniciar():
                avisar("a porta %d está ocupada; esperando" % self.conexao.porta)
                self._sair.wait(self.espera_da_porta_s)
            if self.conexao.no_ar:
                segredo_do_canal.preparar(self._raiz, self.conexao.porta)
                self._copia.limpar_o_que_sobrou()
                avisar("ouvindo em %d" % self.conexao.porta)
                self._sair.wait()
        finally:
            self.conexao.parar()
            self.canal.fechar()
            self._copia.descartar()


def _porta_de_teste(texto):
    porta = int(texto)
    if porta == PORTA:
        raise argparse.ArgumentTypeError("a porta %d é da Conexão de hoje; use outra" % PORTA)
    return porta


def _avisar(texto):
    if sys.stdout is not None:
        sys.stdout.write(texto + "\n")
        sys.stdout.flush()


def main(argumentos=None):
    leitor = argparse.ArgumentParser(prog="python -m ponte")
    leitor.add_argument("--dados", required=True)
    leitor.add_argument("--anki", default=pasta_padrao())
    leitor.add_argument("--porta", required=True, type=_porta_de_teste)
    escolhas = leitor.parse_args(argumentos)
    os.makedirs(escolhas.dados, exist_ok=True)
    ponte = Ponte(escolhas.dados, PerfisDoAnki(escolhas.anki), escolhas.porta)
    for sinal in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sinal, ponte.sair)
    ponte.rodar(_avisar)
