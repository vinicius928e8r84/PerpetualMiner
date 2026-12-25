import itertools
import threading
import time
from collections import OrderedDict

from complemento.baralhos import ColecaoIndisponivel

from .embrulho import desembrulhar, desembrulhar_o_erro, embrulhar

LIMITE_DO_PEDIDO_S = 15
FOLGA_ENTRE_PERGUNTAS_S = 5
OLHAR_A_CADA_S = 0.25


class OutroAnki(Exception):
    pass


class _Pedido:
    def __init__(self, numero, recado):
        self.numero, self.recado = numero, recado
        self.resposta = None

    def desistir(self, codigo):
        self.resposta = {"erro": ["ColecaoIndisponivel", [codigo]]}


class Canal:
    def __init__(self, limite_s=LIMITE_DO_PEDIDO_S, folga_s=FOLGA_ENTRE_PERGUNTAS_S, relogio=time.monotonic):
        self._limite_s, self._folga_s, self._relogio = limite_s, folga_s, relogio
        self._mudou = threading.Condition()
        self._numeros = itertools.count(1)
        self._na_fila, self._com_o_anki = OrderedDict(), OrderedDict()
        self._anki, self._perfil = None, None
        self._perguntando = 0
        self._visto_ate = 0.0

    def _ligado(self):
        return self._anki is not None and any((self._perguntando, self._com_o_anki, self._relogio() < self._visto_ate))

    def ligado(self):
        with self._mudou:
            return self._ligado()

    def perfil(self):
        with self._mudou:
            return self._perfil if self._ligado() else None

    def pedir(self, acao, argumentos, perfil):
        recado = {"acao": acao, "argumentos": embrulhar(list(argumentos)), "perfil": perfil}
        with self._mudou:
            if not self._ligado():
                raise ColecaoIndisponivel("anki_closed")
            pedido = _Pedido(next(self._numeros), recado)
            self._na_fila[pedido.numero] = pedido
            self._mudou.notify_all()
            respondeu = self._mudou.wait_for(lambda: pedido.resposta is not None, self._limite_s)
            self._na_fila.pop(pedido.numero, None)
            self._com_o_anki.pop(pedido.numero, None)
            if not respondeu:
                pedido.desistir("anki_busy" if self._ligado() else "anki_closed")
        if "erro" in pedido.resposta:
            raise desembrulhar_o_erro(pedido.resposta["erro"])
        return desembrulhar(pedido.resposta["valor"])

    def _receber(self, anki, perfil):
        if anki != self._anki:
            if self._ligado():
                raise OutroAnki()
            self._largar()
        self._anki, self._perfil = anki, perfil

    def _largar(self):
        for pedidos in (self._com_o_anki, self._na_fila):
            for pedido in pedidos.values():
                pedido.desistir("anki_closed")
            pedidos.clear()
        self._anki, self._perfil, self._visto_ate = None, None, 0.0
        self._mudou.notify_all()

    def proximo(self, anki, perfil, pergunta):
        with self._mudou:
            self._receber(anki, perfil)
            self._perguntando += 1
            try:
                return self._esperar_um_pedido(anki, pergunta)
            finally:
                self._perguntando -= 1
                self._visto_agora(anki)

    def _visto_agora(self, anki):
        if self._anki == anki:
            self._visto_ate = self._relogio() + self._folga_s

    def _esperar_um_pedido(self, anki, pergunta):
        ate = self._relogio() + pergunta.espera_s
        while self._anki == anki:
            if not pergunta.ainda_ouve():
                self._largar()
            elif self._na_fila:
                numero, pedido = self._na_fila.popitem(last=False)
                self._com_o_anki[numero] = pedido
                return {"numero": numero, **pedido.recado}
            elif self._relogio() >= ate:
                return None
            else:
                self._mudou.wait(OLHAR_A_CADA_S)
        return None

    def perfil_mudou(self, anki, perfil):
        with self._mudou:
            if self._anki == anki:
                self._perfil = perfil

    def feito(self, anki, numero, resposta):
        with self._mudou:
            pedido = self._com_o_anki.pop(numero, None) if anki == self._anki else None
            if pedido is None:
                return False
            pedido.resposta = resposta
            self._perfil = resposta.get("perfil")
            self._visto_agora(anki)
            self._mudou.notify_all()
            return True

    def fechar(self):
        with self._mudou:
            self._largar()

    def sair(self, anki):
        with self._mudou:
            if anki == self._anki:
                self._largar()
