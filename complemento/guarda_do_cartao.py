import hashlib


class SemGuarda:
    def guardado_ou(self, cartao, nome, fazer):
        return fazer()


def nome_pelo_conteudo(extensao, *partes):
    return hashlib.sha1("\x1f".join(str(parte) for parte in partes).encode("utf-8")).hexdigest()[:16] + extensao
