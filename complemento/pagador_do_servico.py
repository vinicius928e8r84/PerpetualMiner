import uuid

SERVICO = "servico"


def identificador_do_cartao(cartao):
    return str(uuid.uuid5(uuid.UUID(cartao.job_id), cartao.id))


def dados_do_cartao(cartao, trabalho):
    estilo = cartao.config["estilo"]
    return {
        "cartao": identificador_do_cartao(cartao),
        "frase": trabalho.entry.phrase,
        "termo": trabalho.keyword,
        "contexto": trabalho.entry.context_str or None,
        "idioma": cartao.pedido["lang"],
        "nivel": estilo["nivel"],
        "explicacao": estilo["explicacao"],
    }


class PagadorDoServico:
    def __init__(self, motor, credencial, base=None):
        self._motor, self._credencial, self._base = motor, credencial, base

    def pedido_do_texto(self, cartao, trabalho):
        dados = dados_do_cartao(cartao, trabalho)

        def pedir(_sistema, _mensagem, _rotulo):
            cred = {"provedor": SERVICO, "segredo": self._credencial.ler(), "base": self._base}
            texto, _uso = self._motor.provedores.texto(cred, self._motor.servico_http.TEXTO_DO_CARTAO, dados)
            return texto

        return pedir
