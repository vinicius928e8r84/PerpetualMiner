import os

from complemento.baralhos import ColecaoIndisponivel
from complemento.envio import Trabalho, guid_do_cartao
from complemento.fila_do_envio import NO_ANKI, TEXTO
from complemento.gravacao_de_json import gravar_bytes
from complemento.paradas_do_envio import Apagado
from complemento.tipo_do_envio import TipoDoEnvio


class GuardaEmDisco:
    def __init__(self, fila):
        self._fila = fila

    def guardado_ou(self, cartao, nome, fazer):
        caminho = os.path.join(self._fila.pasta_dos_textos(cartao.job_id), cartao.id + "." + nome)
        try:
            with open(caminho, "rb") as arquivo:
                return arquivo.read()
        except FileNotFoundError:
            return self._guardar(cartao.job_id, caminho, fazer())

    def _guardar(self, job_id, caminho, dados):
        with self._fila.tranca:
            if self._fila.estado(job_id).get("wiped"):
                raise Apagado()
            gravar_bytes(caminho, dados)
        return dados


class TrabalhoDaPonte(Trabalho):
    def __init__(self, pecas, motor_do_cartao):
        super().__init__(pecas, motor_do_cartao.com_a_guarda(GuardaEmDisco(pecas.fila)))

    def _tipo_que_nao_serve(self, envio):
        try:
            tipo = TipoDoEnvio.conferir(self.colecao, envio.pedido, lambda leitura: leitura())
        except ColecaoIndisponivel:
            return None
        return None if tipo.serve else tipo

    def _os_cartoes(self, envio):
        recusado = self._tipo_que_nao_serve(envio)
        if recusado is not None:
            return self._parar_sem_o_tipo(envio, recusado)
        parada = self._preparar_os_cartoes(envio)
        if not self._ha_o_que_guardar(envio.job_id):
            return self._terminar(envio.job_id, envio.pedido, parada)
        self._etapa(envio.job_id, "wait_anki")
        com_tipo = self._com_o_tipo(envio)
        if com_tipo is not None:
            self._fechar(com_tipo, self._guardar_os_prontos(com_tipo) or parada)

    def _pronto(self, job_id, cartao_id, cartao):
        return bool(cartao.get("ready")) and os.path.exists(self.fila.arquivo_do_texto(job_id, cartao_id))

    def _ha_o_que_guardar(self, job_id):
        cartoes = self.fila.estado(job_id)["cards"].items()
        return any(cartao["status"] not in NO_ANKI and self._pronto(job_id, cartao_id, cartao) for cartao_id, cartao in cartoes)

    def _preparar_os_cartoes(self, envio):
        parada = None
        for cartao_id, cartao in self._os_que_faltam(envio.job_id):
            if not self._pronto(envio.job_id, cartao_id, cartao):
                parada = self._preparar(envio, cartao_id, cartao, parada) or parada
        return parada

    def _preparar(self, envio, cartao_id, cartao, parada):
        job_id = envio.job_id
        self._etapa(job_id, "generate_cards")
        if cartao.get("ready"):
            self._cartao(job_id, cartao_id, ready=False)
        tem_o_texto, codigo = self._ter_o_texto(envio, cartao_id, cartao, parada)
        if not tem_o_texto:
            return codigo
        return self._ate_a_parada(job_id, cartao_id, lambda: self._deixar_pronto(envio, cartao_id))

    def _deixar_pronto(self, envio, cartao_id):
        if self._montar_a_nota(envio, cartao_id, guid_do_cartao(envio.job_id, cartao_id)) is not None:
            self._cartao(envio.job_id, cartao_id, status=TEXTO, error=None, ready=True)

    def _ao_montar(self, job_id, cartao_id, etapa):
        if not self.fila.estado(job_id)["cards"][cartao_id].get("ready"):
            super()._ao_montar(job_id, cartao_id, etapa)

    def _guardar_os_prontos(self, envio):
        parada = None
        for cartao_id, cartao in self._os_que_faltam(envio.job_id):
            if self._pronto(envio.job_id, cartao_id, cartao):
                parada = self._ate_a_parada(envio.job_id, cartao_id, lambda: self._guardar(envio, cartao_id)) or parada
        return parada

    def _guardar(self, envio, cartao_id):
        guid = guid_do_cartao(envio.job_id, cartao_id)
        if not self._ja_estava_no_anki(envio.job_id, cartao_id, guid):
            self._gravar_a_nota(envio, cartao_id, guid)
