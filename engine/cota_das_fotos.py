import threading
import time
from typing import Optional

HORA = 60 * 60
UM_DIA = 24 * HORA
FOLGA = 60


class CotaEsgotada(Exception):
    def __init__(self, segundos: float = HORA):
        super().__init__("photo_quota_reached")
        self.segundos = segundos


def segundos_ate_a_volta(retry_after: Optional[str]) -> int:
    try:
        segundos = int(retry_after or "")
    except ValueError:
        return HORA
    return min(segundos, UM_DIA) if segundos >= 0 else HORA


class CotaDasFotos:
    def __init__(self, folga: float = FOLGA, relogio=time.time, volta: float = 0.0, guardar=lambda volta: None):
        self._folga, self._relogio, self._guardar = folga, relogio, guardar
        self._volta = volta
        self._tranca = threading.Lock()

    def esgotar(self, segundos: float) -> None:
        with self._tranca:
            self._esquecer_a_volta_impossivel()
            self._volta = max(self._volta, self._relogio() + segundos + self._folga)
            self._guardar(self._volta)

    def falta(self) -> float:
        with self._tranca:
            self._esquecer_a_volta_impossivel()
            return max(0, self._volta - self._relogio())

    def _esquecer_a_volta_impossivel(self) -> None:
        possivel = self._volta <= self._relogio() + UM_DIA + self._folga
        if not possivel:
            self._volta = 0
            self._guardar(self._volta)

    def acabou(self) -> bool:
        return self.falta() > 0
