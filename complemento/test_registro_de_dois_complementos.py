"""Dois complementos PerpetualMiner no mesmo Anki (as pastas 1108882947 e perpetualminer) dividem o `logging` do processo.

O 0.3.8, que o Anki carrega depois, faz no logger "perpetualminer" o mesmo que `registro.criar` fazia: tira todos os
handlers e põe o seu. Aqui está a parte dele, como no commit 40d69806, para provar que o registro de hoje não perde o arquivo.
"""
import logging
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import registro

MOTOR = "perpetualminer.motor"


def o_0_3_8_carrega(pasta_dos_logs):
    logger = logging.getLogger("perpetualminer")
    for antigo in list(logger.handlers):
        logger.removeHandler(antigo)
        antigo.close()
    arquivo = logging.FileHandler(os.path.join(pasta_dos_logs, "complemento.log"), encoding="utf-8")
    logger.setLevel(logging.INFO)
    logger.propagate = False
    logger.addHandler(arquivo)
    return logger


def lido(pasta_dos_logs):
    caminho = os.path.join(pasta_dos_logs, "complemento.log")
    if not os.path.exists(caminho):
        return ""
    with open(caminho, encoding="utf-8") as arquivo:
        return arquivo.read()


class DoisComplementosNoMesmoAnkiTest(unittest.TestCase):
    def setUp(self):
        self._pasta = tempfile.TemporaryDirectory()
        self.addCleanup(self._pasta.cleanup)
        self.addCleanup(self._soltar_tudo)
        self.nova = self._logs("1108882947")
        self.velha = self._logs("perpetualminer")

    def _logs(self, complemento):
        logs = os.path.join(self._pasta.name, complemento, "user_files", "logs")
        os.makedirs(logs)
        return logs

    def _soltar_tudo(self):
        nomes = ["perpetualminer", MOTOR] + [n for n in list(logging.root.manager.loggerDict) if n.startswith("perpetualminer.")]
        for nome in nomes:
            logger = logging.getLogger(nome)
            for handler in list(logger.handlers):
                logger.removeHandler(handler)
                handler.close()

    def test_o_registro_da_conexao_continua_no_arquivo_dela_quando_o_outro_complemento_carrega_depois(self):
        conexao = registro.criar(self.nova)
        o_0_3_8_carrega(self.velha)
        conexao.info("Envio X: a Conexão de hoje continua registrando")
        self.assertIn("a Conexão de hoje continua registrando", lido(self.nova))

    def test_o_outro_complemento_nao_recebe_o_que_a_conexao_registra(self):
        conexao = registro.criar(self.nova)
        o_0_3_8_carrega(self.velha)
        conexao.info("Envio X: só do arquivo da Conexão")
        self.assertNotIn("só do arquivo da Conexão", lido(self.velha))

    def test_o_motor_continua_no_arquivo_da_conexao_quando_o_outro_complemento_carrega_depois(self):
        registro.criar(self.nova)
        o_0_3_8_carrega(self.velha)
        logging.getLogger(MOTOR).info("o motor julgou a imagem")
        self.assertIn("o motor julgou a imagem", lido(self.nova))

    def test_o_motor_registra_no_arquivo_mesmo_sem_o_outro_complemento(self):
        registro.criar(self.nova)
        logging.getLogger(MOTOR).info("o motor julgou a imagem")
        self.assertIn("o motor julgou a imagem", lido(self.nova))

    def test_dois_registros_criados_nao_tiram_o_handler_um_do_outro(self):
        um, outro = registro.criar(self.nova), registro.criar(self.velha)
        um.info("do primeiro")
        outro.info("do segundo")
        self.assertEqual(("do primeiro" in lido(self.nova), "do segundo" in lido(self.nova)), (True, False))
        self.assertEqual(("do primeiro" in lido(self.velha), "do segundo" in lido(self.velha)), (False, True))

    def test_criar_de_novo_para_a_mesma_pasta_troca_so_o_handler_dela(self):
        registro.criar(self.nova)
        de_novo = registro.criar(self.nova)
        de_novo.info("registro da Conexão")
        logging.getLogger(MOTOR).info("registro do motor")
        texto = lido(self.nova)
        self.assertEqual((texto.count("registro da Conexão"), texto.count("registro do motor")), (1, 1))

    def test_fechar_o_registro_tambem_o_tira_do_motor(self):
        conexao = registro.criar(self.nova)
        for handler in list(conexao.handlers):
            conexao.removeHandler(handler)
            handler.close()
        logging.getLogger(MOTOR).info("depois de fechar")
        self.assertNotIn("depois de fechar", lido(self.nova))


if __name__ == "__main__":
    unittest.main()
