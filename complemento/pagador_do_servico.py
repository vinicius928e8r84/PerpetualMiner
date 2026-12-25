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
        "termo_secundario": trabalho.is_generated or None,
    }


class PagadorDoServico:
    def __init__(self, motor, credencial, base=None):
        self._motor, self._credencial, self._base = motor, credencial, base

    def _correcoes(self, trabalho):
        motor, servico = self._motor.generate_cards, self._motor.servico_http
        primeira = motor._build_message(trabalho)
        return {
            motor._build_keyword_retry_message(primeira, trabalho.keyword): servico.TERMO_ERRADO,
            motor._build_phrase_retry_message(primeira, motor._strip_inline_context(trabalho.entry.phrase)): servico.FRASE_ALTERADA,
        }

    def pedido_do_texto(self, cartao, trabalho):
        dados, correcoes = dados_do_cartao(cartao, trabalho), self._correcoes(trabalho)

        def pedir(_sistema, mensagem, _rotulo):
            cred = {"provedor": SERVICO, "segredo": self._credencial.ler(), "base": self._base}
            do_pedido = dict(dados, correcao=correcoes.get(mensagem))
            texto, _uso = self._motor.provedores.texto(cred, self._motor.servico_http.TEXTO_DO_CARTAO, do_pedido)
            return texto

        return pedir
