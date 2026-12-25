from .imagem_do_cartao import ParaOEnvio

O_ANKI_NAO_GRAVA_NELE = "anki_write_failed"


class BaralhoFiltrado(ParaOEnvio):
    def __init__(self):
        super().__init__(O_ANKI_NAO_GRAVA_NELE)


def recusar_o_filtrado(colecao, nome):
    baralho = colecao.decks.by_name(nome)
    if baralho and baralho["dyn"]:
        raise BaralhoFiltrado()


def nomes_sem_os_filtrados(colecao):
    return [baralho.name for baralho in colecao.decks.all_names_and_ids(include_filtered=False)]
