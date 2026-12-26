import tempfile
import unittest
from dataclasses import dataclass, field
from pathlib import Path
from unittest import mock

import google_images
import test_image_real_first_outcomes as desfechos
from cota_das_fotos import HORA, UM_DIA, CotaDasFotos, CotaEsgotada
from test_servidor_de_mentira import ServidorDeMentira


class Relogio:
    def __init__(self):
        self.agora = 1000.0

    def __call__(self):
        return self.agora


@dataclass
class Busca:
    aceitas: int = 0
    feitas: list = field(default_factory=list)

    def __call__(self, query, limit=8, **hosts):
        self.feitas.append(query)
        if len(self.feitas) > self.aceitas:
            raise CotaEsgotada(3600)
        return desfechos._photos(query)


@dataclass
class CenarioDaCota(desfechos.Scenario):
    cota: object = None
    paga_sem_busca: bool = False

    def config(self, log_dir):
        return dict(super().config(log_dir), cota_das_fotos=self.cota, paga_sem_busca=self.paga_sem_busca)


class ARecusaDoOpenverse(unittest.TestCase):
    def buscar(self, status, cabecalhos=None):
        with ServidorDeMentira({"/v1/images/": (status, {}, cabecalhos or {})}) as openverse:
            return google_images.search_candidates("eye", openverse_base=openverse.base)

    def test_a_busca_recusada_por_limite_diz_que_a_cota_acabou_e_em_quantos_segundos_ela_volta(self):
        with self.assertRaises(CotaEsgotada) as recusa:
            self.buscar(429, {"Retry-After": "120"})
        self.assertEqual(recusa.exception.segundos, 120)

    def test_sem_prazo_que_se_leia_a_cota_volta_em_uma_hora_e_nunca_passa_de_um_dia(self):
        lidos = []
        for prazo in ({}, {"Retry-After": "amanha"}, {"Retry-After": "-5"}, {"Retry-After": "999999999"}):
            with self.assertRaises(CotaEsgotada) as recusa:
                self.buscar(429, prazo)
            lidos.append(recusa.exception.segundos)
        self.assertEqual(lidos, [HORA, HORA, HORA, UM_DIA])

    def test_outra_falha_do_openverse_continua_sendo_nenhuma_foto(self):
        self.assertEqual([self.buscar(status) for status in (403, 500, 503)], [[], [], []])

    def test_o_limite_ao_baixar_a_foto_so_deixa_aquela_foto_de_fora(self):
        with ServidorDeMentira({"/a.jpg": (429, {})}) as fotos:
            foto = {"url": fotos.base + "/a.jpg", "thumbnail": ""}
            self.assertFalse(google_images.download_candidate(foto, None))

    def test_a_miniatura_recusada_por_limite_e_do_openverse_e_diz_que_a_cota_acabou(self):
        with ServidorDeMentira({"/thumb": (429, {}, {"Retry-After": "120"})}) as fotos:
            with self.assertRaises(CotaEsgotada) as recusa:
                google_images.download_candidate({"url": fotos.base + "/fora.jpg", "thumbnail": fotos.base + "/thumb"}, None)
        self.assertEqual(recusa.exception.segundos, 120)

    def test_a_original_recusada_por_limite_no_site_dela_da_lugar_a_miniatura_boa(self):
        rotas = {"/original": (429, {}), "/thumb": (200, ("image/png", b"x" * 40))}
        with tempfile.TemporaryDirectory() as pasta, ServidorDeMentira(rotas) as fotos:
            foto = {"url": fotos.base + "/original", "thumbnail": fotos.base + "/thumb"}
            with mock.patch.object(google_images, "normalize_image_bytes", lambda conteudo, target_format: (conteudo, "image/png")):
                self.assertTrue(google_images.download_candidate(foto, Path(pasta) / "foto.png"))

    def test_a_foto_que_so_tem_miniatura_tambem_diz_que_a_cota_acabou(self):
        achado = {"url": None, "license": "by"}
        with ServidorDeMentira({"/thumb": (429, {}, {"Retry-After": "120"})}) as fotos:
            foto = google_images._candidata(dict(achado, thumbnail=fotos.base + "/thumb"), "eye")
            with self.assertRaises(CotaEsgotada):
                google_images.download_candidate(foto, None)


class QuandoACotaVolta(unittest.TestCase):
    def test_a_cota_fica_esgotada_ate_o_prazo_com_a_folga_e_uma_recusa_mais_curta_nao_adianta_a_volta(self):
        relogio = Relogio()
        cota = CotaDasFotos(folga=10, relogio=relogio)
        antes = cota.acabou()
        cota.esgotar(100)
        cota.esgotar(5)
        faltam = cota.falta()
        relogio.agora += 109
        quase = cota.acabou()
        relogio.agora += 1
        self.assertEqual((antes, faltam, quase, cota.acabou(), cota.falta()), (False, 110, True, False, 0))

    def test_a_volta_e_guardada_e_quem_reabre_continua_esperando_ate_ela(self):
        relogio, guardadas = Relogio(), []
        CotaDasFotos(folga=10, relogio=relogio, guardar=guardadas.append).esgotar(100)
        reaberta = CotaDasFotos(folga=10, relogio=relogio, volta=guardadas[-1])
        self.assertEqual((guardadas, reaberta.falta()), ([1110], 110))

    def test_uma_volta_guardada_que_nao_pode_ser_verdade_nao_prende_nem_atrapalha_a_recusa_seguinte(self):
        for volta in (10 ** 12, float("inf"), float("nan"), 1000 + UM_DIA + 11, 5):
            with self.subTest(volta=volta):
                cota, recusada = (CotaDasFotos(folga=10, relogio=Relogio(), volta=volta) for _ in range(2))
                recusada.esgotar(100)
                self.assertEqual((cota.falta(), recusada.falta()), (0, 110))

    def test_o_relogio_que_estava_adiantado_e_foi_acertado_solta_a_espera(self):
        relogio = Relogio()
        cota = CotaDasFotos(folga=10, relogio=relogio)
        relogio.agora += 30 * UM_DIA
        cota.esgotar(HORA)
        relogio.agora -= 30 * UM_DIA
        solta = cota.falta()
        cota.esgotar(HORA)
        self.assertEqual((solta, cota.falta()), (0, HORA + 10))

    def test_a_volta_impossivel_e_esquecida_e_nao_prende_quando_o_dia_dela_chega(self):
        relogio, guardadas = Relogio(), []
        cota = CotaDasFotos(folga=10, relogio=relogio, volta=1000 + 30 * UM_DIA, guardar=guardadas.append)
        cota.falta()
        relogio.agora += 30 * UM_DIA - HORA
        self.assertEqual((guardadas, cota.falta()), ([0], 0))

    def test_a_espera_mais_longa_de_um_dia_com_a_folga_vale_inteira(self):
        cota = CotaDasFotos(folga=10, relogio=Relogio())
        cota.esgotar(UM_DIA)
        self.assertEqual(cota.falta(), UM_DIA + 10)


@dataclass
class CenarioDaMiniatura(CenarioDaCota):
    baixam: tuple = ()

    def download_candidate(self, meta, dest):
        if meta["url"] in self.baixam:
            return super().download_candidate(meta, dest)
        raise CotaEsgotada(3600)


class AMiniaturaRecusada(unittest.TestCase):
    choose = desfechos.RealFirstOutcomes.choose

    def cenario(self, **mudancas):
        return CenarioDaMiniatura(cota=CotaDasFotos(), judge_cfg={"real_candidate_limit": 24}, **mudancas)

    def test_sem_nenhuma_foto_baixada_nao_paga_a_imagem_sem_aviso_e_a_cota_fica_esgotada(self):
        cenario = self.cenario()
        with self.assertRaises(CotaEsgotada):
            self.choose(cenario)
        self.assertTrue(cenario.cota.acabou())

    def test_com_a_escolha_de_pagar_o_registro_diz_que_foi_a_cota(self):
        _, fontes, _, (registro,) = self.choose(self.cenario(paga_sem_busca=True))
        self.assertEqual((fontes, registro["result"]), ({"bone": "gerada"}, "photo_quota_reached"))

    def test_a_foto_boa_que_baixou_serve_e_nada_espera(self):
        boa = desfechos._photos("dinosaur bone")[0]["url"]
        _, fontes, _, _ = self.choose(self.cenario(baixam=(boa,), judge=desfechos._judge(95)))
        self.assertEqual(fontes, {"bone": "real"})


class ACotaNoMeioDoCartao(unittest.TestCase):
    choose = desfechos.RealFirstOutcomes.choose

    def escolher(self, busca, cota=None, **cenario):
        return self.choose(CenarioDaCota(search=busca, cota=cota or CotaDasFotos(), **cenario))

    def test_na_primeira_consulta_o_cartao_para_de_buscar_e_nao_paga_a_imagem_sem_aviso(self):
        busca = Busca()
        with self.assertRaises(CotaEsgotada):
            self.escolher(busca, judge_cfg={"real_total_candidate_limit": 1})
        self.assertEqual(busca.feitas, ["dinosaur bone"])

    def test_no_meio_do_cartao_a_foto_boa_que_ja_veio_serve_e_nada_espera(self):
        busca = Busca(aceitas=1)
        voltou, fontes, _, (registro,) = self.escolher(busca, judge=desfechos._judge(95), judge_cfg={"real_candidate_limit": 24})
        self.assertEqual((voltou, fontes, registro["openverse_candidate_count"], len(busca.feitas)), (True, {"bone": "real"}, 2, 2))

    def test_no_meio_do_cartao_so_com_foto_fraca_nao_paga_a_imagem_sem_aviso(self):
        busca = Busca(aceitas=1)
        with self.assertRaises(CotaEsgotada):
            self.escolher(busca, judge=desfechos._judge(30), judge_cfg={"real_candidate_limit": 24})
        self.assertEqual(len(busca.feitas), 2)

    def test_no_cartao_seguinte_nada_e_buscado_ate_a_cota_voltar(self):
        relogio = Relogio()
        cota, busca = CotaDasFotos(relogio=relogio), Busca()
        for _ in range(2):
            with self.assertRaises(CotaEsgotada):
                self.escolher(busca, cota, judge_cfg={"real_candidate_limit": 24})
        durante = len(busca.feitas)
        relogio.agora += 2 * HORA
        busca.aceitas = 99
        voltou, fontes, _, _ = self.escolher(busca, cota, judge=desfechos._judge(95))
        self.assertEqual((durante, voltou, fontes), (1, True, {"bone": "real"}))

    def test_com_a_escolha_de_pagar_a_imagem_e_gerada_e_o_registro_diz_que_foi_a_cota(self):
        voltou, fontes, _, (registro,) = self.escolher(Busca(), paga_sem_busca=True)
        self.assertEqual((voltou, fontes, registro["result"]), (True, {"bone": "gerada"}, "photo_quota_reached"))

    def test_sem_quem_pague_a_imagem_o_cartao_sai_sem_foto_e_sem_esperar(self):
        voltou, _, _, (registro,) = self.escolher(Busca(), policy="free_only")
        self.assertEqual((voltou, registro["skip_reason"], registro["generated_attempted"]), (False, "photo_quota_reached", False))

    def test_sem_descricao_da_imagem_nada_seria_pago_e_o_cartao_nao_espera(self):
        voltou, _, _, (registro,) = self.escolher(Busca(), prompt="")
        self.assertEqual((voltou, registro["result"]), (False, "photo_quota_reached"))


if __name__ == "__main__":
    unittest.main()
