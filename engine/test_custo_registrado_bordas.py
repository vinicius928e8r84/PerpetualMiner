import json
import tempfile
import unittest
from datetime import date
from pathlib import Path

import cost_tracker

COM_TARIFA = "gpt-image-2.5-flare"


def gravados(pasta):
    return [json.loads(linha) for linha in (Path(pasta) / "costs.jsonl").read_text(encoding="utf-8").splitlines()]


def de_hoje(**campos):
    return dict(campos, date=date.today().isoformat())


class CustoDaImagem(unittest.TestCase):
    def test_a_foto_real_de_graca_fica_registrada_como_foto_de_hoje_sem_custo(self):
        with tempfile.TemporaryDirectory() as pasta:
            custo = cost_tracker.record_image(pasta, model="google_images", source="google", keyword="c1")
            registros = gravados(pasta)
        self.assertEqual(custo, 0.0)
        self.assertEqual(registros, [de_hoje(type="image", model="google_images", source="google", cost_usd=0.0, keyword="c1")])

    def test_a_imagem_sem_modelo_dito_e_registrada_como_dall_e_de_1024_a_quatro_centavos(self):
        with tempfile.TemporaryDirectory() as pasta:
            custo = cost_tracker.record_image(pasta)
            registros = gravados(pasta)
        self.assertEqual(custo, 0.04)
        self.assertEqual(registros, [de_hoje(type="image", model="dall-e-3-1024", source="dalle", cost_usd=0.04, keyword="")])

    def test_a_imagem_de_um_modelo_sem_preco_custa_quatro_centavos(self):
        with tempfile.TemporaryDirectory() as pasta:
            custos = [
                cost_tracker.record_image(pasta, model="modelo-sem-preco"),
                cost_tracker.record_generated_image(pasta, "modelo-sem-preco", {}),
            ]
            registros = gravados(pasta)
        self.assertEqual(custos, [0.04, 0.04])
        self.assertEqual(registros[1], de_hoje(type="image", model="modelo-sem-preco", source="dalle", cost_usd=0.04, keyword=""))

    def test_o_campo_que_a_resposta_nao_traz_conta_zero_token(self):
        usos = [{"saida": 1000}, {"entrada_de_texto": 100}, {"entrada_de_imagem": 30}]
        with tempfile.TemporaryDirectory() as pasta:
            for uso in usos:
                cost_tracker.record_generated_image(pasta, COM_TARIFA, uso)
            registros = gravados(pasta)
        self.assertEqual([(r["input_tokens"], r["output_tokens"]) for r in registros], [(0, 1000), (100, 0), (30, 0)])

    def test_o_caminho_que_a_imagem_fez_fica_registrado_com_a_data_de_hoje(self):
        with tempfile.TemporaryDirectory() as pasta:
            cost_tracker.record_image_pipeline(pasta, "c1", final_source="real", generated_attempted=False)
            registros = gravados(pasta)
        self.assertEqual(registros, [de_hoje(type="image_pipeline", keyword="c1", final_source="real", generated_attempted=False)])


class OQueAChaveTeriaCobrado(unittest.TestCase):
    def test_o_valor_que_a_chave_cobraria_fica_com_seis_casas(self):
        sete_tokens = cost_tracker.TokenUsage("gpt-5", 7, 0)
        with tempfile.TemporaryDirectory() as pasta:
            cost_tracker.record_plan_tokens(pasta, sete_tokens, "gpt-4o-mini")
            cost_tracker.record_terms(pasta, sete_tokens, "gpt-4o-mini", paid=False)
            registros = gravados(pasta)
        self.assertEqual([r["would_cost_usd"] for r in registros], [0.000001, 0.000001])


class ResumoDosCustos(unittest.TestCase):
    def test_sem_nenhum_registro_ainda_o_resumo_e_zero(self):
        with tempfile.TemporaryDirectory() as pasta:
            resumo = cost_tracker.summary(pasta)
        zerado = {"total_usd": 0.0, "by_model": {}, "n_cards": 0, "n_images_dalle": 0, "n_images_google": 0}
        self.assertEqual(resumo, {periodo: zerado for periodo in ("today", "week", "month", "alltime")})

    def test_o_registro_sem_custo_conta_zero_e_o_da_sessao_soma_o_dele(self):
        registros = [
            de_hoje(type="tokens", model="gpt-4o"),
            de_hoje(type="image", model="dall-e-3-1024", source="dalle"),
            de_hoje(type="session", n_cards=3, cost_usd=0.5),
        ]
        with tempfile.TemporaryDirectory() as pasta:
            (Path(pasta) / "costs.jsonl").write_text("\n".join(map(json.dumps, registros)), encoding="utf-8")
            hoje = cost_tracker.summary(pasta)["today"]
        self.assertEqual((hoje["total_usd"], hoje["by_model"], hoje["n_cards"]), (0.5, {"gpt-4o": 0.0, "dall-e-3-1024": 0.0}, 3))


if __name__ == "__main__":
    unittest.main()
