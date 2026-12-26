import threading
import time

from . import retencao_dos_envios
from .leitura_da_fila import FilaIlegivel
from .paradas_do_envio import Interrompido

RETENCAO_A_CADA_S = 6 * 60 * 60


class Trabalhador:
    def __init__(self, trabalho, intervalo=1.0, contato=None, espera_do_contato=0.0):
        self.trabalho = trabalho
        self.fila = trabalho.fila
        self.parar = trabalho.parar
        self.intervalo = intervalo
        self.contato = contato
        self.espera_do_contato = espera_do_contato
        self._proxima_retencao = None
        self._recuperada = True
        self._thread = None

    def _reter_se_for_a_hora(self):
        agora = time.monotonic()
        if self._proxima_retencao is not None and agora < self._proxima_retencao:
            return
        self._proxima_retencao = agora + RETENCAO_A_CADA_S
        retencao_dos_envios.reter(self.fila)

    def _esperar_a_extensao(self):
        if self.contato is None or self.espera_do_contato <= 0:
            return
        self.trabalho.logger.info("Envio: esperando até %g s o primeiro pedido de Envio da extensão antes de retomar", self.espera_do_contato)
        fim = time.monotonic() + self.espera_do_contato
        while not self._a_extensao_chamou_ou_parou() and time.monotonic() < fim:
            self.contato.wait(min(self.intervalo, max(fim - time.monotonic(), 0)))

    def _a_extensao_chamou_ou_parou(self):
        return self.contato.is_set() or self.parar.is_set()

    def iniciar(self):
        try:
            self.fila.recuperar_os_interrompidos()
        except FilaIlegivel as erro:
            self._esperar_a_fila(erro)
        self._thread = threading.Thread(target=self._rodar, name="perpetualminer-envio", daemon=True)
        self._thread.start()

    def _esperar_a_fila(self, erro):
        if self._recuperada:
            self.trabalho.logger.warning("Envio: %s; nenhum Envio anda até ela voltar", erro)
        self._recuperada = False

    def _recuperar_se_a_fila_falhou(self):
        if not self._recuperada:
            self.fila.recuperar_os_interrompidos()
            self._recuperada = True

    def _rodar(self):
        logger = self.trabalho.logger
        self._reter_se_for_a_hora()
        self._esperar_a_extensao()
        while not self.parar.is_set():
            job_id = None
            try:
                self._recuperar_se_a_fila_falhou()
                self._reter_se_for_a_hora()
                job_id = self.fila.reservar_o_proximo()
                if job_id is None:
                    self.fila.mudou.wait(self.intervalo)
                    self.fila.mudou.clear()
                    continue
                logger.info("Envio %s: começou", job_id)
                self.trabalho.fazer(job_id)
            except Interrompido:
                return
            except FilaIlegivel as erro:
                self._esperar_a_fila(erro)
                self.parar.wait(self.intervalo)
            except Exception as erro:
                logger.error("Envio: erro inesperado na thread de trabalho (%s)", type(erro).__name__, exc_info=True)
                if job_id is not None:
                    self._falhou(job_id)
                self.parar.wait(self.intervalo)

    def _falhou(self, job_id):
        try:
            self.trabalho._terminar(job_id, self.fila.pedido(job_id) or {}, "internal_error")
        except Exception:
            self.trabalho.logger.exception("Envio %s: não deu para gravar a falha", job_id)

    def encerrar(self):
        self.parar.set()
        self.fila.mudou.set()
        self.fila.despertador.set()
        if self._thread is not None:
            self._thread.join(timeout=5)
            self._thread = None
