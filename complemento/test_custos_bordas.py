import json
import os
import subprocess
import sys
import tempfile
import unittest
from datetime import date

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import custos


class ACobrancaDaVoz(unittest.TestCase):
    def test_a_primeira_fala_cria_a_pasta_dos_custos_e_cada_fala_fica_anotada(self):
        with tempfile.TemporaryDirectory() as raiz:
            pasta = os.path.join(raiz, "custos", "envio")
            custos.anotar_a_voz(pasta, "tts-1", 40, 0.0000016)
            custos.anotar_a_voz(pasta, "tts-1-hd", 10, 0.0003)
            lidos = custos.registros(pasta)
        hoje = date.today().isoformat()
        self.assertEqual(lidos, [
            {"date": hoje, "type": "tts", "model": "tts-1", "characters": 40, "cost_usd": 0.000002},
            {"date": hoje, "type": "tts", "model": "tts-1-hd", "characters": 10, "cost_usd": 0.0003},
        ])


class ALeituraDosRegistros(unittest.TestCase):
    def test_os_registros_sao_lidos_em_utf8_mesmo_no_computador_de_outra_codificacao(self):
        registro = {"type": "tokens", "keyword": "[image_judge] ёлка", "cost_usd": 0.01}
        pacotes = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        ambiente = dict(os.environ, LANG="C", LC_ALL="C", PYTHONUTF8="0", PYTHONCOERCECLOCALE="0", PYTHONPATH=pacotes)
        programa = "import json, sys; from complemento import custos; print(json.dumps(custos.registros(sys.argv[1])))"
        with tempfile.TemporaryDirectory() as pasta:
            with open(os.path.join(pasta, "costs.jsonl"), "w", encoding="utf-8") as arquivo:
                arquivo.write(json.dumps(registro, ensure_ascii=False) + "\n")
            saida = subprocess.run([sys.executable, "-c", programa, pasta], env=ambiente, stdout=subprocess.PIPE, check=True).stdout
        self.assertEqual(json.loads(saida), [registro])


class AEconomiaDasImagens(unittest.TestCase):
    def test_a_economia_e_somada_ate_o_milionesimo_de_dolar(self):
        imagem = {"date": "2026-10-20", "type": "image_pipeline", "final_source": "real", "cost_saved_vs_generated_usd": 0.000003}
        self.assertEqual(custos.resumir([imagem], None, None, None)["images"]["savingsUsd"], 0.000003)


if __name__ == "__main__":
    unittest.main()
