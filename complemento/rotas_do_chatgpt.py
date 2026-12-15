import os

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "pagina_do_retorno.html"), "rb") as arquivo:
    PAGINA_DO_RETORNO = arquivo.read()


def estado_do_chatgpt(conexao, corpo):
    return 200, conexao.chatgpt.estado()


def entrar_com_o_chatgpt(conexao, corpo):
    return 200, {"url": conexao.chatgpt.iniciar(conexao.porta)}


def sair_do_chatgpt(conexao, corpo):
    return 200, {"ok": True, "revogada": conexao.chatgpt.sair()}


def retorno_do_login(conexao, consulta, host):
    try:
        conexao.chatgpt.receber(consulta, host, conexao.porta)
    except Exception as erro:
        conexao.logger.error("Entrar com o ChatGPT: erro no retorno (%s)", type(erro).__name__)
    return PAGINA_DO_RETORNO
