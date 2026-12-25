import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

PROGRAMA = r'''
import sys, types
from pathlib import Path

motor, pasta = Path(sys.argv[1]), Path(sys.argv[2])
pacote = types.ModuleType("motor")
pacote.__path__ = [str(motor)]
sys.modules["motor"] = pacote
from motor import config_loader, cost_tracker, extract_prompts

palavra = "дверь"
config = config_loader.load_config(openai_api_key="sk-x")
assert config["anki"]["note_type"] == "Básico"

cost_tracker.record_tokens(pasta, cost_tracker.TokenUsage("gpt-4o", 1000, 1000), palavra)
assert palavra in (pasta / "costs.jsonl").read_bytes().decode("utf-8")
assert cost_tracker.summary(pasta)["today"]["total_usd"] == 0.0125

env = pasta / ".env"
env.write_bytes(("# " + palavra + "\nOPENAI_API_KEY=sk-do-env\n").encode("utf-8"))
assert config_loader.load_config(openai_api_key=None, env_file=env)["openai_api_key"] == "sk-do-env"

nome_que_o_locale_c_grava = "door"
(pasta / (nome_que_o_locale_c_grava + ".txt")).write_bytes(("Image: a sign that says " + palavra).encode("utf-8"))
entrada = types.SimpleNamespace(filename_stem=nome_que_o_locale_c_grava)
extract_prompts.get_card_jobs = lambda _: [entrada]
extract_prompts.run(["x"], {"paths": {"output_dir": str(pasta), "prompts_file": str(pasta / "prompts.out")}})
assert (pasta / "prompts.out").read_bytes().decode("utf-8") == "door:a sign that says " + palavra
print("ok")
'''


class ComputadorQueNaoUsaUtf8ComoOWindows(unittest.TestCase):
    def test_custo_chave_configuracao_e_prompts_com_acento_e_cirilico_funcionam(self):
        ambiente = dict(os.environ, LC_ALL="C", LANG="C", PYTHONUTF8="0", PYTHONCOERCECLOCALE="0")
        ambiente.pop("OPENAI_API_KEY", None)
        with tempfile.TemporaryDirectory() as pasta:
            programa = Path(pasta) / "programa.py"
            programa.write_text(PROGRAMA, encoding="utf-8")
            feito = subprocess.run(
                [sys.executable, "-B", str(programa), str(Path(__file__).parent), pasta],
                env=ambiente, capture_output=True, text=True, errors="replace",
            )
        self.assertEqual((feito.stdout, feito.returncode), ("ok\n", 0), feito.stderr)


if __name__ == "__main__":
    unittest.main()
