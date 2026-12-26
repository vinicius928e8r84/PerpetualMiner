import logging
import os
import shutil
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import atualizacao, atualizacao_do_anki

ID = 12345678
PAREAMENTO = '{"navegadores": ["exemplo"]}'


class InstalouBem:
    pass


class DownloadFalhou:
    pass


class InstaladorDoAnki:
    def __init__(self, addons21, roteiro):
        self.pasta = os.path.join(addons21, str(ID))
        self.dados = os.path.join(self.pasta, "user_files")
        self.reserva = os.path.join(addons21, "files_backup")
        self.roteiro, self.tentativas = list(roteiro), 0

    def baixar_e_instalar(self, gerente, cliente, id_):
        self.tentativas += 1
        passo = self.roteiro.pop(0) if self.roteiro else "instala"
        if passo == "download cai com gravação no meio":
            os.makedirs(os.path.join(self.dados, "estado"))
        if passo.startswith("download cai"):
            return id_, DownloadFalhou()
        self._instalar(passo)
        return id_, InstalouBem()

    def _instalar(self, passo):
        if os.path.exists(self.pasta):
            if os.path.exists(self.dados):
                os.rename(self.dados, self.reserva)
            shutil.rmtree(self.pasta)
        if passo == "gravação no meio":
            os.makedirs(os.path.join(self.dados, "estado"))
        if passo == "código no meio":
            self.gravar("__init__.py", "")
        os.mkdir(self.pasta)
        if os.path.exists(self.reserva):
            os.rename(self.reserva, self.dados)
        if passo == "disco cheio":
            raise OSError(28, "No space left on device")
        self.gravar("__init__.py", "")
        self.gravar("configuracao.py", 'VERSAO = "0.9.1"\n')

    def gravar(self, nome, texto):
        caminho = os.path.join(self.pasta, nome)
        os.makedirs(os.path.dirname(caminho), exist_ok=True)
        with open(caminho, "w", encoding="utf-8") as escrito:
            escrito.write(texto)


class RetomadaDaInstalacao(unittest.TestCase):
    def montar(self, *roteiro):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.addons21 = pasta.name
        self.instalador = InstaladorDoAnki(self.addons21, roteiro)
        self.instalador.gravar("__init__.py", "")
        self.instalador.gravar("configuracao.py", 'VERSAO = "0.9.0"\n')
        self.instalador.gravar("user_files/pareamento.json", PAREAMENTO)
        addons = mock.Mock(InstallOk=InstalouBem, download_and_install_addon=self.instalador.baixar_e_instalar)
        modulos = mock.patch.dict(sys.modules, {"aqt": mock.Mock(addons=addons), "aqt.addons": addons})
        modulos.start()
        self.addCleanup(modulos.stop)
        return atualizacao_do_anki.AnkiWebDoAnki(mock.Mock(), self.instalador.pasta)

    def conferir_os_dados_da_pessoa(self):
        self.assertFalse(os.path.exists(self.instalador.reserva), "os dados ficaram em files_backup")
        with open(os.path.join(self.instalador.dados, "pareamento.json"), encoding="utf-8") as lido:
            self.assertEqual(lido.read(), PAREAMENTO)

    def conferir_que_tentar_de_novo_instala(self, anki):
        self.assertTrue(anki.instalar(ID))
        self.assertEqual(anki.versao_instalada(), "0.9.1")
        self.conferir_os_dados_da_pessoa()

    def test_o_download_que_cai_na_segunda_tentativa_devolve_os_dados(self):
        anki = self.montar("gravação no meio", "download cai")
        self.assertFalse(anki.instalar(ID))
        self.assertEqual(self.instalador.tentativas, 2)
        self.conferir_os_dados_da_pessoa()
        self.conferir_que_tentar_de_novo_instala(anki)

    def test_o_download_que_cai_na_ultima_tentativa_devolve_os_dados(self):
        anki = self.montar("gravação no meio", "gravação no meio", "download cai")
        self.assertFalse(anki.instalar(ID))
        self.assertEqual(self.instalador.tentativas, 3)
        self.conferir_os_dados_da_pessoa()
        self.conferir_que_tentar_de_novo_instala(anki)

    def test_uma_gravacao_durante_o_download_que_cai_nao_impede_os_dados_de_voltar(self):
        anki = self.montar("gravação no meio", "download cai com gravação no meio")
        self.assertFalse(anki.instalar(ID))
        self.conferir_os_dados_da_pessoa()
        self.conferir_que_tentar_de_novo_instala(anki)

    def test_o_tentar_de_novo_da_pessoa_instala_depois_do_download_que_caiu(self):
        anki = self.montar("gravação no meio", "download cai")
        logger = logging.getLogger("teste-da-retomada")
        logger.addHandler(logging.NullHandler())
        logger.propagate = False
        arquivo = os.path.join(self.instalador.dados, "atualizacao.json")
        registro = atualizacao.RegistroDaAtualizacao(arquivo, "0.9.0", logger)
        conexao = atualizacao.Atualizacao(registro=registro, anki_web=anki, logger=logger)
        self.assertEqual(conexao.verificar(a_pedido=True)["estado"], "falhou")
        self.assertEqual(conexao.verificar(a_pedido=True)["estado"], "instalada")
        self.conferir_os_dados_da_pessoa()

    def test_na_ultima_tentativa_uma_pasta_que_ficou_com_codigo_nao_e_afastada(self):
        anki = self.montar("gravação no meio", "gravação no meio", "código no meio")
        with self.assertRaises(FileExistsError):
            anki.instalar(ID)
        self.assertEqual(self.instalador.tentativas, 3)
        self.assertTrue(os.path.isfile(os.path.join(self.instalador.pasta, "__init__.py")))
        self.assertTrue(os.path.isfile(os.path.join(self.instalador.reserva, "pareamento.json")))

    def test_na_ultima_tentativa_os_dados_que_o_anki_ja_devolveu_ficam_onde_estao(self):
        anki = self.montar("gravação no meio", "gravação no meio", "disco cheio")
        with self.assertRaisesRegex(OSError, "No space left"):
            anki.instalar(ID)
        self.assertEqual(self.instalador.tentativas, 3)
        self.conferir_os_dados_da_pessoa()


if __name__ == "__main__":
    unittest.main()
