import json
import os
import shutil
import sys
import tempfile

sys.path.insert(0, os.path.abspath(sys.argv[1]))

from complemento import configuracao, pasta_de_dados, registro, servidor  # noqa: E402
from complemento.esperas import Esperas  # noqa: E402
from complemento.montagem_da_conexao import Ambiente, Fronteiras, Porta, montar  # noqa: E402
from complemento.servicos_de_fora import ServicosDeFora  # noqa: E402
from complemento.test_chatgpt_de_mentira import ChatGPTDeMentira  # noqa: E402
from complemento.test_colecao_em_memoria import ColecaoEmMemoria  # noqa: E402

PASTAS = ("fila", "estado", "custos", "logs", "chaves")
FORA_DO_AR = "http://127.0.0.1:9"


def responder(dados):
    sys.stdout.write(json.dumps(dados, ensure_ascii=False) + "\n")
    sys.stdout.flush()


class ConexaoDaProva:
    def __init__(self, openai):
        self.openai = openai
        self.pasta = tempfile.mkdtemp(prefix="pm-prova1177-")
        dados = pasta_de_dados.PastaDeDados(raiz=self.pasta, **{nome: os.path.join(self.pasta, nome) for nome in PASTAS})
        for destino in dados[1:]:
            os.makedirs(destino, exist_ok=True)
        self.logger = registro.criar(dados.logs)
        colecao = ColecaoEmMemoria({"baralhos": []})
        servicos = ServicosDeFora(openai=FORA_DO_AR, openverse=FORA_DO_AR, voz=FORA_DO_AR, firestore=FORA_DO_AR, chatgpt=openai.base)
        pecas = montar(Ambiente(dados, self.logger, configuracao.VERSAO), servicos, Esperas(da_parada=0.005), Fronteiras(colecao=colecao))
        self.conexao = servidor.Conexao(Porta(0), pecas.sem_trabalhador(), lambda: colecao.perfil_aberto())

    def iniciar(self, _):
        return {"url": self.conexao.chatgpt.iniciar(self.conexao.porta)}

    def autorizar(self, pedido):
        return self.openai.autorizar(pedido["url"], erro=pedido.get("erro"))

    def trocar(self, comportamento):
        self.openai.troca = comportamento
        return {"ok": True}

    def estado(self, _):
        return self.conexao.chatgpt.estado()

    def apagar(self, _):
        self.conexao.chatgpt._apagar()
        return {"ok": True}

    def responder_ao(self, comando):
        nome, valor = next(iter(comando.items()))
        return COMANDOS[nome](self, valor)

    def fechar(self):
        self.conexao.parar()
        for handler in list(self.logger.handlers):
            handler.close()
        shutil.rmtree(self.pasta, ignore_errors=True)


COMANDOS = {
    "iniciar": ConexaoDaProva.iniciar,
    "autorizar": ConexaoDaProva.autorizar,
    "troca": ConexaoDaProva.trocar,
    "estado": ConexaoDaProva.estado,
    "apagar": ConexaoDaProva.apagar,
}


def main():
    with ChatGPTDeMentira() as openai:
        prova = ConexaoDaProva(openai)
        try:
            if not prova.conexao.iniciar():
                raise SystemExit("a porta devia estar livre")
            responder({"porta": prova.conexao.porta, "codigo": os.path.dirname(os.path.abspath(servidor.__file__))})
            for linha in sys.stdin:
                responder(prova.responder_ao(json.loads(linha)))
        finally:
            prova.fechar()


if __name__ == "__main__":
    main()
