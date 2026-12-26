import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

import cost_tracker


def linhas(pasta):
    return [json.loads(linha) for linha in (Path(pasta) / "costs.jsonl").read_text(encoding="utf-8").splitlines()]


class RegistroDeTokens(unittest.TestCase):
    def assertGravado(self, custos, esperados, gravado, linhas_esperadas):
        self.assertEqual(len(custos), len(esperados))
        for obtido, esperado in zip(custos, esperados):
            self.assertAlmostEqual(obtido, esperado, places=12)
        hoje = date.today().isoformat()
        self.assertEqual([list(linha.items()) for linha in gravado], [[("date", hoje)] + linha for linha in linhas_esperadas])

    def test_os_tokens_da_chave_custam_o_preco_do_modelo_e_o_modelo_sem_preco_custa_o_do_gpt_4o(self):
        with tempfile.TemporaryDirectory() as pasta:
            custos = [
                cost_tracker.record_tokens(pasta, cost_tracker.TokenUsage("gpt-4o-mini", 1000, 2000), "olho"),
                cost_tracker.record_tokens(pasta, cost_tracker.TokenUsage(model="modelo-sem-preco", input_tokens=4, output_tokens=7)),
            ]
            gravado = linhas(pasta)
        self.assertGravado(custos, [(1000 * 0.15 + 2000 * 0.6) / 1e6, (4 * 2.5 + 7 * 10) / 1e6], gravado, [
            [("type", "tokens"), ("model", "gpt-4o-mini"), ("input_tokens", 1000), ("output_tokens", 2000),
             ("cost_usd", 0.00135), ("keyword", "olho")],
            [("type", "tokens"), ("model", "modelo-sem-preco"), ("input_tokens", 4), ("output_tokens", 7),
             ("cost_usd", 8e-05), ("keyword", "")],
        ])

    def test_os_tokens_do_plano_custam_zero_e_guardam_o_que_a_chave_teria_cobrado_pelo_modelo_dela(self):
        with tempfile.TemporaryDirectory() as pasta:
            teria = [
                cost_tracker.record_plan_tokens(pasta, cost_tracker.TokenUsage("gpt-5", 1234, 567), "gpt-4.1", "olho"),
                cost_tracker.record_plan_tokens(pasta, cost_tracker.TokenUsage("gpt-5", 10, 20), "modelo-sem-preco"),
            ]
            gravado = linhas(pasta)
        self.assertGravado(teria, [(1234 * 2 + 567 * 8) / 1e6, (10 * 2.5 + 20 * 10) / 1e6], gravado, [
            [("type", "plan_tokens"), ("model", "gpt-5"), ("input_tokens", 1234), ("output_tokens", 567),
             ("cost_usd", 0.0), ("would_cost_usd", 0.007004), ("keyword", "olho")],
            [("type", "plan_tokens"), ("model", "gpt-5"), ("input_tokens", 10), ("output_tokens", 20),
             ("cost_usd", 0.0), ("would_cost_usd", 0.000225), ("keyword", "")],
        ])

    def test_a_correcao_paga_pela_chave_custa_o_preco_e_pelo_plano_custa_zero(self):
        with tempfile.TemporaryDirectory() as pasta:
            custos = [
                cost_tracker.record_correction(pasta, cost_tracker.TokenUsage("gpt-4.1-mini", 500, 100)),
                cost_tracker.record_correction(pasta, cost_tracker.TokenUsage("gpt-4.1-mini", 500, 100), paid=False),
                cost_tracker.record_correction(pasta, cost_tracker.TokenUsage("modelo-sem-preco", 1, 1), True),
            ]
            gravado = linhas(pasta)
        self.assertGravado(custos, [(500 * 0.4 + 100 * 1.6) / 1e6, 0.0, (2.5 + 10) / 1e6], gravado, [
            [("type", "correction_tokens"), ("model", "gpt-4.1-mini"), ("input_tokens", 500), ("output_tokens", 100),
             ("cost_usd", 0.00036)],
            [("type", "correction_tokens"), ("model", "gpt-4.1-mini"), ("input_tokens", 500), ("output_tokens", 100),
             ("cost_usd", 0.0)],
            [("type", "correction_tokens"), ("model", "modelo-sem-preco"), ("input_tokens", 1), ("output_tokens", 1),
             ("cost_usd", 1.3e-05)],
        ])

    def test_os_termos_pagos_pela_chave_custam_o_preco_e_pelo_plano_custam_zero_e_guardam_o_que_a_chave_cobraria(self):
        with tempfile.TemporaryDirectory() as pasta:
            custos = [
                cost_tracker.record_terms(pasta, cost_tracker.TokenUsage("gpt-4o-mini", 400, 60), "gpt-4o-mini"),
                cost_tracker.record_terms(pasta, cost_tracker.TokenUsage("gpt-6-luna", 400, 60), "gpt-4o-mini", paid=False),
            ]
            gravado = linhas(pasta)
        self.assertGravado(custos, [(400 * 0.15 + 60 * 0.6) / 1e6, 0.0], gravado, [
            [("type", "terms_tokens"), ("model", "gpt-4o-mini"), ("input_tokens", 400), ("output_tokens", 60), ("cost_usd", 9.6e-05)],
            [("type", "terms_tokens"), ("model", "gpt-6-luna"), ("input_tokens", 400), ("output_tokens", 60), ("cost_usd", 0.0), ("would_cost_usd", 9.6e-05)],
        ])

    def test_o_registro_cria_a_pasta_e_acrescenta_sem_apagar_o_que_ja_estava(self):
        with tempfile.TemporaryDirectory() as raiz:
            pasta = Path(raiz) / "log"
            cost_tracker.record_tokens(pasta, cost_tracker.TokenUsage("gpt-4o", 1, 1), "a")
            cost_tracker.record_plan_tokens(str(pasta), cost_tracker.TokenUsage("gpt-5", 1, 1), "gpt-4o", "b")
            cost_tracker.record_correction(pasta, cost_tracker.TokenUsage("gpt-4o", 1, 1))
            tipos = [(linha["type"], linha.get("keyword")) for linha in linhas(pasta)]
        self.assertEqual(tipos, [("tokens", "a"), ("plan_tokens", "b"), ("correction_tokens", None)])

    def test_o_resumo_soma_o_custo_dos_tokens_por_modelo_e_o_plano_e_a_correcao_so_no_total(self):
        with tempfile.TemporaryDirectory() as pasta:
            cost_tracker.record_tokens(pasta, cost_tracker.TokenUsage("gpt-4o", 1000, 1000), "a")
            cost_tracker.record_plan_tokens(pasta, cost_tracker.TokenUsage("gpt-5", 1000, 1000), "gpt-4o", "b")
            cost_tracker.record_correction(pasta, cost_tracker.TokenUsage("gpt-4o-mini", 1000, 1000))
            resumo = cost_tracker.summary(pasta)
        self.assertEqual(resumo["today"], {
            "total_usd": round(0.0125 + 0.00075, 4), "by_model": {"gpt-4o": 0.0125}, "n_cards": 0, "n_images_dalle": 0, "n_images_google": 0,
        })
        self.assertEqual(resumo["alltime"], resumo["today"])


class RegistroPeloUsoDevolvido(unittest.TestCase):
    def test_os_tokens_de_entrada_que_vieram_do_cache_custam_a_tarifa_do_cache(self):
        with tempfile.TemporaryDirectory() as pasta:
            custo = cost_tracker.record_tokens(pasta, cost_tracker.TokenUsage("gpt-4o", 1000, 200, 600), "olho")
            [gravado] = linhas(pasta)
        self.assertAlmostEqual(custo, (400 * 2.5 + 600 * 1.25 + 200 * 10.0) / 1e6, places=12)
        self.assertEqual((gravado["input_tokens"], gravado["cached_tokens"], gravado["cost_usd"]), (1000, 600, round(custo, 6)))

    def test_o_uso_sem_cache_custa_o_mesmo_de_antes_e_o_registro_nao_ganha_campo(self):
        with tempfile.TemporaryDirectory() as pasta:
            cost_tracker.record_tokens(pasta, cost_tracker.TokenUsage("gpt-4o", 1000, 200))
            [gravado] = linhas(pasta)
        self.assertNotIn("cached_tokens", gravado)
        self.assertEqual(gravado["cost_usd"], round((1000 * 2.5 + 200 * 10.0) / 1e6, 6))

    def test_o_uso_do_motor_vira_tokens_gastos_com_o_cache_junto(self):
        gasto = cost_tracker.TokenUsage.from_usage("gpt-4.1-mini", {"entrada": 27000, "saida": 50, "em_cache": 26000})
        self.assertEqual(gasto, cost_tracker.TokenUsage("gpt-4.1-mini", 27000, 50, 26000))
        self.assertEqual(cost_tracker.TokenUsage.from_usage("gpt-4o", {}), cost_tracker.TokenUsage("gpt-4o", 0, 0, 0))

    def test_os_tokens_escritos_no_cache_custam_a_tarifa_da_escrita(self):
        gasto = cost_tracker.TokenUsage.from_usage("gpt-6-luna", {"entrada": 2000, "saida": 300, "em_cache": 100, "escrito_no_cache": 1500})
        with tempfile.TemporaryDirectory() as pasta:
            custo = cost_tracker.record_tokens(pasta, gasto)
            [gravado] = linhas(pasta)
        self.assertAlmostEqual(custo, (400 * 0.1 + 100 * 0.01 + 1500 * 0.125 + 300 * 0.5) / 1e6, places=12)
        self.assertEqual(gravado["cache_write_tokens"], 1500)

    def test_o_cache_o_plano_e_a_correcao_tambem_descontam(self):
        gasto = cost_tracker.TokenUsage("gpt-4o", 1000, 0, 1000)
        with tempfile.TemporaryDirectory() as pasta:
            hipotetico = cost_tracker.record_plan_tokens(pasta, gasto, "gpt-4o", "a")
            paga = cost_tracker.record_correction(pasta, gasto)
        self.assertAlmostEqual(hipotetico, 1000 * 1.25 / 1e6, places=12)
        self.assertAlmostEqual(paga, 1000 * 1.25 / 1e6, places=12)

    def test_a_imagem_custa_o_que_o_uso_diz_e_o_resumo_soma_esse_valor(self):
        uso = {"entrada_de_texto": 20, "entrada_de_imagem": 40, "saida": 1756}
        with tempfile.TemporaryDirectory() as pasta:
            custo = cost_tracker.record_generated_image(pasta, "gpt-image-2.5-flare", uso, keyword="gato")
            [gravado] = linhas(pasta)
            resumo = cost_tracker.summary(pasta)
        esperado = (20 * 5.0 + 40 * 8.0 + 1756 * 30.0) / 1e6
        self.assertAlmostEqual(custo, esperado, places=12)
        self.assertEqual((gravado["cost_usd"], gravado["input_tokens"], gravado["output_tokens"]), (round(esperado, 6), 60, 1756))
        self.assertEqual((resumo["today"]["total_usd"], resumo["today"]["n_images_dalle"]), (round(esperado, 4), 1))

    def test_a_imagem_sem_uso_ou_de_modelo_sem_tarifa_custa_o_preco_do_arquivo(self):
        uso = {"entrada_de_texto": 20, "entrada_de_imagem": 0, "saida": 1756}
        with tempfile.TemporaryDirectory() as pasta:
            sem_uso = cost_tracker.record_generated_image(pasta, "gpt-image-2.5-flare", {})
            sem_tarifa = cost_tracker.record_generated_image(pasta, "gpt-image-1", uso)
        self.assertEqual((sem_uso, sem_tarifa), (cost_tracker.PRICES["gpt-image-2.5-flare"], cost_tracker.PRICES["gpt-image-1"]))


if __name__ == "__main__":
    unittest.main()
