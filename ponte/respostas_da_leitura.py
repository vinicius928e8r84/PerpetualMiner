from complemento import baralhos

BARALHO = "PerpetualMiner::Inglês"
SITUACOES = ("all", "new", "recent", "mature")


def _sem_a_hora(resposta):
    return {chave: valor for chave, valor in resposta.items() if chave != "generatedAt"}


def respostas(colecao, baralho=BARALHO):
    pedidos = [{"deckName": baralho, "lang": "en"}, {"deckName": "Nenhum", "lang": "en"}]
    return {
        "nomes": baralhos.nomes_dos_baralhos(colecao),
        "numeros": _sem_a_hora(baralhos.numeros_dos_baralhos(colecao, pedidos)),
        "vocabulario": [_sem_a_hora(baralhos.vocabulario(colecao, baralho, "en", {"status": situacao})) for situacao in SITUACOES],
    }
