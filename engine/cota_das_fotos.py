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
    def __init__(self, folga: float = FOLGA, relogio=time.time):
        self._folga, self._relogio = folga, relogio
        self._volta = 0.0
        self._tranca = threading.Lock()

    def esgotar(self, segundos: float) -> None:
        with self._tranca:
            self._volta = max(self._volta, self._relogio() + segundos + self._folga)

    def falta(self) -> float:
        with self._tranca:
            return max(0, self._volta - self._relogio())

    def acabou(self) -> bool:
        return self.falta() > 0
