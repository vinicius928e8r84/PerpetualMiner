import importlib.util
import os
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import config_loader


class ChaveDaOpenai(unittest.TestCase):
    def test_a_chave_de_exemplo_nao_vale_como_chave(self):
        with self.assertRaisesRegex(EnvironmentError, "OPENAI_API_KEY"):
            config_loader.load_config(openai_api_key="your-openai-api-key-here")

    def test_sem_caminho_dito_a_chave_vem_do_env_que_esta_ao_lado_do_motor(self):
        with tempfile.TemporaryDirectory() as pasta:
            for nome in ("config_loader.py", "config.json"):
                shutil.copy(Path(__file__).with_name(nome), pasta)
            (Path(pasta) / ".env").write_text("OPENAI_API_KEY=sk-ao-lado\n", encoding="utf-8")
            especificacao = importlib.util.spec_from_file_location("config_loader_ao_lado", Path(pasta) / "config_loader.py")
            copia = importlib.util.module_from_spec(especificacao)
            especificacao.loader.exec_module(copia)
            with mock.patch.dict(os.environ, {}, clear=True):
                config = copia.load_config()
        self.assertEqual(config["openai_api_key"], "sk-ao-lado")


if __name__ == "__main__":
    unittest.main()
