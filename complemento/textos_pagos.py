class _IaQueLembra:
    def __init__(self, ia, pagos_antes):
        self._ia, self._pagos_antes, self.pagos = ia, pagos_antes, {}

    def pedido_do_texto(self, config):
        pedir = self._ia.pedido_do_texto(config)

        def pedir_o_que_falta(sistema, mensagem, nome):
            pergunta = (sistema, mensagem)
            texto = self._pagos_antes.get(pergunta) or pedir(sistema, mensagem, nome)
            if texto:
                self.pagos[pergunta] = texto
            return texto

        return pedir_o_que_falta

    def esperar_o_plano(self):
        self._ia.esperar_o_plano()


class TextosPagos:
    def __init__(self):
        self._sem_arquivo = {}

    def escrever(self, motor_do_cartao, cartao, ia):
        dono = (cartao.job_id, cartao.id)
        que_lembra = _IaQueLembra(ia, self._sem_arquivo.get(dono, {}))
        try:
            codigo = motor_do_cartao.escrever(cartao, que_lembra)
        except OSError:
            if que_lembra.pagos:
                self._sem_arquivo[dono] = que_lembra.pagos
            raise
        self._sem_arquivo.pop(dono, None)
        return codigo

    def esquecer(self):
        self._sem_arquivo.clear()
