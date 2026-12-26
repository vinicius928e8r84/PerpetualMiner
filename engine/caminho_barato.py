import logging
from dataclasses import dataclass
from typing import Any, Callable

if __package__:
    from .texto_na_imagem import texto_demais
else:
    from texto_na_imagem import texto_demais

LOGGER = logging.getLogger("perpetualminer.motor")

CONSULTAS_POR_RODADA = 3
RODADAS_DE_FOTO = 2
TENTATIVAS_BARATAS = 2

FOTO, BARATA, CARA, NENHUMA = "foto", "barata", "cara", "nenhuma"


@dataclass(frozen=True)
class Fornecedores:
    buscar: Callable
    julgar: Callable
    gerar: Callable
    ler: Callable


@dataclass(frozen=True)
class Escolha:
    origem: str
    imagem: Any = None


def _ou_nada(etapa: str, chamar: Callable, *pedido) -> Any:
    try:
        return chamar(*pedido)
    except Exception as erro:
        LOGGER.warning("caminho_barato: %s falhou (%s)", etapa, type(erro).__name__)
        return None


def _endereco(foto: dict) -> str:
    return foto["meta"].get("url") or foto["meta"].get("thumbnail") or ""


class CaminhoBarato:
    def __init__(self, fornecedores: Fornecedores):
        self.fornecedores = fornecedores

    def escolher(self, consultas: list) -> Escolha:
        return self._foto(consultas) or self._barata() or self._cara() or Escolha(NENHUMA)

    def _foto(self, consultas: list):
        vistas = set()
        for rodada in range(RODADAS_DE_FOTO):
            comeco = rodada * CONSULTAS_POR_RODADA
            novas = self._fotos_novas(consultas[comeco:comeco + CONSULTAS_POR_RODADA], vistas)
            for foto in self.fornecedores.julgar(novas) if novas else []:
                if self._tem_pouco_texto(foto):
                    return Escolha(FOTO, foto)
        return None

    def _fotos_novas(self, consultas: list, vistas: set) -> list:
        novas = []
        for consulta in consultas:
            for foto in _ou_nada("a busca", self.fornecedores.buscar, consulta) or []:
                endereco = _endereco(foto)
                if endereco and endereco not in vistas:
                    vistas.add(endereco)
                    novas.append(foto)
        return novas

    def _barata(self):
        for pedido in range(1, TENTATIVAS_BARATAS + 1):
            imagem = self._gerada_sem_texto_demais(BARATA, pedido)
            if imagem and self.fornecedores.julgar([imagem]):
                return Escolha(BARATA, imagem)
        return None

    def _cara(self):
        imagem = self._gerada_sem_texto_demais(CARA, TENTATIVAS_BARATAS + 1)
        return Escolha(CARA, imagem) if imagem else None

    def _gerada_sem_texto_demais(self, qualidade: str, pedido: int):
        imagem = _ou_nada("a geração %s" % qualidade, self.fornecedores.gerar, qualidade, pedido)
        return imagem if imagem and self._tem_pouco_texto(imagem) else None

    def _tem_pouco_texto(self, imagem: dict) -> bool:
        return not texto_demais(self.fornecedores.ler, imagem)
