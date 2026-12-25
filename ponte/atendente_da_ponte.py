import select
import socket
from dataclasses import dataclass

from complemento.servidor import Atendente, Conexao

from .canal import OutroAnki

ESPERA_DA_PERGUNTA_S = 20
LIMITE_DA_RESPOSTA = 64 * 1024 * 1024
OLA, PROXIMO, FEITO = "/complemento/ola", "/complemento/proximo", "/complemento/feito"
PERFIL, SAIR = "/complemento/perfil", "/complemento/sair"


@dataclass(frozen=True)
class Pergunta:
    ligacao: object
    espera_s: float = ESPERA_DA_PERGUNTA_S

    def ainda_ouve(self):
        try:
            tem_algo = select.select([self.ligacao], [], [], 0)[0]
            return not tem_algo or bool(self.ligacao.recv(1, socket.MSG_PEEK))
        except (OSError, ValueError):
            return False


def _ola(conexao, corpo):
    return conexao.pareamento_do_canal.conferir(corpo.get("cliente"), corpo.get("desafio"))


def _feito(conexao, corpo):
    return 200, {"valeu": conexao.canal.feito(corpo.get("anki"), corpo.get("numero"), corpo.get("resposta"))}


def _perfil(conexao, corpo):
    conexao.canal.perfil_mudou(corpo.get("anki"), corpo.get("perfil"))
    return 200, {}


def _sair(conexao, corpo):
    conexao.canal.sair(corpo.get("anki"))
    return 200, {}


ROTAS_DO_COMPLEMENTO = {("POST", OLA): _ola, ("POST", FEITO): _feito, ("POST", PERFIL): _perfil, ("POST", SAIR): _sair}


class AtendenteDaPonte(Atendente):
    rotas = {**Atendente.rotas, **ROTAS_DO_COMPLEMENTO}
    limites = {**Atendente.limites, ("POST", FEITO): LIMITE_DA_RESPOSTA}

    def _do_complemento(self):
        return self.path.startswith("/complemento/")

    @property
    def pareamento(self):
        return self.conexao.pareamento_do_canal if self._do_complemento() else self.conexao.pareamento

    def _origem_e_aceita(self, aberta):
        return self.headers.get("Origin") is None if self._do_complemento() else super()._origem_e_aceita(aberta)

    def _dispensa_a_assinatura(self, caminho):
        return caminho == OLA if self._do_complemento() else super()._dispensa_a_assinatura(caminho)

    def _atender_a_rota(self, caminho, bruto, origem):
        if (self.command, caminho) != ("POST", PROXIMO):
            return super()._atender_a_rota(caminho, bruto, origem)
        corpo = self._json_do_corpo(bruto) or {}
        try:
            pedido = self.conexao.canal.proximo(corpo.get("anki"), corpo.get("perfil"), Pergunta(self.connection))
        except OutroAnki:
            return self._responder(409, {"error": "other_anki"})
        return self._responder(200, {"pedido": pedido})


class ConexaoDaPonte(Conexao):
    atendente = AtendenteDaPonte
    _ja_avisou_da_porta = False

    def porta_recusada(self, erro):
        if not self._ja_avisou_da_porta:
            self._ja_avisou_da_porta = True
            super().porta_recusada(erro)

    def com_o_canal(self, canal, pareamento):
        self.canal, self.pareamento_do_canal = canal, pareamento
        return self
