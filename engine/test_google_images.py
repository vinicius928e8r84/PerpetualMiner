import unittest
from urllib.parse import parse_qs, urlsplit

import google_images
from test_servidor_de_mentira import ServidorDeMentira


def resposta(*resultados):
    return 200, {"results": list(resultados)}


class BuscarCandidatas(unittest.TestCase):
    def test_a_busca_pede_a_consulta_o_limite_e_as_licencas_e_devolve_as_candidatas_com_os_dados_de_cada_uma(self):
        achado = {"url": "https://x/a.jpg", "thumbnail": "https://x/a_t.jpg", "title": "Eye", "creator": "Ana", "width": 800, "height": 600, "license": "by",
                  "license_version": "2.0", "license_url": "https://creativecommons.org/licenses/by/2.0/", "foreign_landing_url": "https://flickr/ana/1"}
        with ServidorDeMentira({"/v1/images/": resposta(achado, {"title": "sem endereço"})}) as openverse:
            candidatas = google_images.search_candidates("eye", limit=5, openverse_base=openverse.base)
            pedido = openverse.pedidos[0]
        self.assertEqual(urlsplit(pedido["caminho"]).path, "/v1/images/")
        self.assertEqual(
            {chave: valor[0] for chave, valor in parse_qs(urlsplit(pedido["caminho"]).query).items()},
            {"q": "eye", "page_size": "5", "license": "cc0,by,by-sa", "mature": "false"},
        )
        self.assertIn("PerpetualMiner", pedido["cabecalhos"]["User-Agent"])
        self.assertEqual(candidatas, [{
            "url": "https://x/a.jpg", "thumbnail": "https://x/a_t.jpg", "title": "Eye", "creator": "Ana", "source": "openverse",
            "query": "eye", "width": 800, "height": 600, "license": "by", "license_version": "2.0",
            "license_url": "https://creativecommons.org/licenses/by/2.0/", "page": "https://flickr/ana/1",
        }])

    def test_a_candidata_sem_miniatura_usa_o_endereco_dela_como_miniatura(self):
        with ServidorDeMentira({"/v1/images/": resposta({"url": "https://x/a.jpg", "license": "cc0"})}) as openverse:
            candidatas = google_images.search_candidates("eye", openverse_base=openverse.base)
        self.assertEqual(candidatas[0]["thumbnail"], "https://x/a.jpg")

    def test_o_que_o_openverse_manda_nulo_ou_vazio_vira_texto_vazio_ou_zero_e_a_ordem_dos_dados_e_a_de_sempre(self):
        resultados = [
            {"url": "", "thumbnail": "https://x/t.jpg", "title": None, "creator": "", "width": None, "height": 0, "license": "by"},
            {"url": None, "thumbnail": None, "title": "sem endereco nenhum"},
            {"url": "https://x/b.jpg", "thumbnail": "", "title": "B", "creator": "Bia", "width": 10, "height": 20, "license": "cc0"},
        ]
        with ServidorDeMentira({"/v1/images/": resposta(*resultados)}) as openverse:
            candidatas = google_images.search_candidates("olho", openverse_base=openverse.base)
        self.assertEqual([list(c.items()) for c in candidatas], [
            [("url", "https://x/t.jpg"), ("thumbnail", "https://x/t.jpg"), ("title", ""), ("creator", ""), ("source", "openverse"),
             ("query", "olho"), ("width", 0), ("height", 0), ("license", "by"), ("license_version", ""), ("license_url", ""), ("page", "")],
            [("url", "https://x/b.jpg"), ("thumbnail", "https://x/b.jpg"), ("title", "B"), ("creator", "Bia"), ("source", "openverse"),
             ("query", "olho"), ("width", 10), ("height", 20), ("license", "cc0"), ("license_version", ""), ("license_url", ""), ("page", "")],
        ])

    def test_so_a_foto_de_licenca_comercial_vira_candidata_mesmo_que_o_openverse_mande_outra(self):
        licencas = ("by", "by-nc", "cc0", "by-nd", "BY-SA", "by-nc-sa", "by-nc-nd", "pdm", None)
        resultados = [{"url": "https://x/%s.jpg" % licenca, "license": licenca} for licenca in licencas]
        with ServidorDeMentira({"/v1/images/": resposta(*resultados)}) as openverse:
            candidatas = google_images.search_candidates("eye", openverse_base=openverse.base)
        self.assertEqual([c["license"] for c in candidatas], ["by", "cc0", "by-sa"])

    def test_uma_resposta_sem_a_lista_ou_com_um_resultado_que_nao_e_objeto_nao_acha_nada(self):
        respostas = {
            "sem results": {"outra": []},
            "results nulo": {"results": None},
            "uma lista": [{"url": "https://x/a.jpg"}],
            "um resultado que e texto": {"results": [{"url": "https://x/a.jpg"}, "https://x/b.jpg"]},
            "utf-8 quebrado": ("application/json", b'{"results": [{"url": "\xff"}]}'),
        }
        achado = {}
        for nome, corpo in respostas.items():
            with ServidorDeMentira({"/v1/images/": (200, corpo)}) as openverse:
                achado[nome] = google_images.search_candidates("eye", openverse_base=openverse.base)
        self.assertEqual(achado, {nome: [] for nome in respostas})

    def test_o_openverse_recusando_ou_fora_do_ar_ou_respondendo_lixo_nao_levanta_e_nao_acha_nada(self):
        with ServidorDeMentira({"/v1/images/": (503, {"detail": "slow down"})}) as openverse:
            recusada = google_images.search_candidates("eye", openverse_base=openverse.base)
        with ServidorDeMentira({"/v1/images/": (200, "<html>nao e json</html>")}) as openverse:
            lixo = google_images.search_candidates("eye", openverse_base=openverse.base)
        with ServidorDeMentira() as fora:
            base = fora.base
        self.assertEqual((recusada, lixo, google_images.search_candidates("eye", openverse_base=base)), ([], [], []))


class OCreditoDaFoto(unittest.TestCase):
    def credito(self, **dados):
        foto = {"url": "https://x/a.jpg", "title": "Eye", "creator": "Ana", "license": "by-sa", "license_version": "4.0",
                "license_url": "https://creativecommons.org/licenses/by-sa/4.0/", "page": "https://flickr/ana/1"}
        return tuple(google_images.credito_da_foto(dict(foto, **dados)))

    def test_o_credito_traz_o_titulo_o_autor_a_licenca_e_os_dois_enderecos(self):
        self.assertEqual(self.credito(), ("Eye", "Ana", "CC BY-SA 4.0", "https://flickr/ana/1", "https://creativecommons.org/licenses/by-sa/4.0/"))

    def test_o_cc0_se_escreve_sem_o_espaco_e_a_licenca_sem_versao_vai_so_com_o_nome(self):
        self.assertEqual([self.credito(license="cc0", license_version="1.0")[2], self.credito(license="by", license_version="")[2]], ["CC0 1.0", "CC BY"])

    def test_sem_pagina_da_web_o_link_e_o_da_propria_foto_e_a_licenca_fica_sem_link(self):
        for pagina in ("", "javascript:alert(1)"):
            with self.subTest(pagina=pagina):
                self.assertEqual(self.credito(page=pagina, license_url=pagina)[3:], ("https://x/a.jpg", ""))

    def test_o_endereco_que_nem_se_le_nao_vira_link_e_nao_levanta(self):
        self.assertEqual(self.credito(page="https://[x", license_url="https://[x")[3:], ("https://x/a.jpg", ""))

    def test_o_titulo_o_autor_e_a_versao_que_vem_como_numero_viram_texto(self):
        achado = {"url": "https://x/a.jpg", "license": "by", "title": 1984, "creator": 42, "license_version": 2.0}
        with ServidorDeMentira({"/v1/images/": resposta(achado)}) as openverse:
            foto, = google_images.search_candidates("eye", openverse_base=openverse.base)
        self.assertEqual(tuple(google_images.credito_da_foto(foto))[:3], ("1984", "42", "CC BY 2.0"))

    def test_o_autor_so_com_espacos_e_o_mesmo_que_nenhum_autor(self):
        with ServidorDeMentira({"/v1/images/": resposta({"url": "https://x/a.jpg", "license": "by", "creator": "   "})}) as openverse:
            foto, = google_images.search_candidates("eye", openverse_base=openverse.base)
        self.assertEqual(google_images.credito_da_foto(foto).autor, "")


if __name__ == "__main__":
    unittest.main()
