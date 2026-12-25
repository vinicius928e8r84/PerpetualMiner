import dataclasses
import os

from complemento.baralhos import ColecaoIndisponivel
from complemento.envio import Trabalho, guid_do_cartao
from complemento.fila_do_envio import NO_ANKI, TEXTO
from complemento.gravacao_de_json import gravar_bytes
from complemento.paradas_do_envio import Apagado, Interrompido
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

    def _tipo_agora(self, envio):
        try:
            return TipoDoEnvio.conferir(self.colecao, envio.pedido, lambda leitura: leitura())
        except ColecaoIndisponivel:
            return None

    def _os_cartoes(self, envio):
        self._com_a_colecao(envio.job_id, self.colecao.conferir_o_perfil)
        tipo = self._tipo_agora(envio)
        if tipo is not None and not tipo.serve:
            return self._parar_sem_o_tipo(envio, tipo)
        envio.ia.espera.antes_de_esperar = lambda: self._guardar_se_o_anki_deixar(envio)
        try:
            parada = self._preparar_os_cartoes(envio)
        except (Interrompido, Apagado):
            raise
        except Exception:
            self._guardar_o_que_falta(envio)
            raise
        self._encerrar(envio, parada)

    def _encerrar(self, envio, parada):
        if not self._ha_o_que_guardar(envio.job_id) and self._tipo_agora(envio) is None:
            return self._terminar(envio.job_id, envio.pedido, parada)
        com_tipo, ao_guardar = self._guardar_o_que_falta(envio)
        if com_tipo is not None:
            self._fechar(com_tipo, ao_guardar or parada)

    def _guardar_o_que_falta(self, envio):
        if self._ha_o_que_guardar(envio.job_id):
            self._etapa(envio.job_id, "wait_anki")
        com_tipo = self._com_o_tipo(envio)
        return com_tipo, None if com_tipo is None else self._guardar_os_prontos(com_tipo)

    def _guardar_se_o_anki_deixar(self, envio):
        if not self._ha_o_que_guardar(envio.job_id):
            return
        tipo = self._tipo_agora(envio)
        if tipo is None or not tipo.serve:
            return
        etapa = self.fila.estado(envio.job_id)["stage"]
        self._guardar_os_prontos(dataclasses.replace(envio, tipo=tipo))
        self._etapa(envio.job_id, etapa)

    def _cartao(self, job_id, cartao_id, **mudanca):
        def mudar(estado):
            cartao = estado["cards"][cartao_id]
            cartao.update(mudanca)
            if cartao["status"] != TEXTO:
                cartao.pop("ready", None)

        self.fila.mudar(job_id, mudar)

    def _pronto(self, job_id, cartao_id, cartao):
        return bool(cartao.get("ready")) and os.path.exists(self.fila.arquivo_do_texto(job_id, cartao_id))

    def _ha_o_que_guardar(self, job_id):
        cartoes = self.fila.estado(job_id)["cards"].items()
        return any(cartao["status"] not in NO_ANKI and self._pronto(job_id, cartao_id, cartao) for cartao_id, cartao in cartoes)

    def _preparar_os_cartoes(self, envio):
        parada = None
        for cartao_id, cartao in self._os_que_faltam(envio.job_id):
            if not self._pronto(envio.job_id, cartao_id, cartao) and not self._ja_chegou(envio.job_id, cartao_id):
                parada = self._preparar(envio, cartao_id, cartao, parada) or parada
            self._guardar_se_o_anki_deixar(envio)
        return parada

    def _ja_chegou(self, job_id, cartao_id):
        guid = guid_do_cartao(job_id, cartao_id)
        try:
            chegou = guid in self.colecao.guids_existentes([guid])
        except ColecaoIndisponivel:
            return False
        return chegou and self._ja_estava_no_anki(job_id, cartao_id, guid)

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
