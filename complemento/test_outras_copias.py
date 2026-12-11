import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import outras_copias

MANIFESTO = {"package": "1108882947", "name": "PerpetualMiner", "mod": 0, "min_point_version": 50}


class OutrasCopiasTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.addons = os.path.join(self._tmp.name, "addons21")
        os.makedirs(self.addons)

    def _pasta(self, nome, manifesto=MANIFESTO, meta=None):
        pasta = os.path.join(self.addons, nome)
        os.makedirs(pasta)
        if manifesto is not None:
            self._json(os.path.join(pasta, "manifest.json"), manifesto)
        if meta is not None:
            self._json(os.path.join(pasta, "meta.json"), meta)
        return pasta

    @staticmethod
    def _json(caminho, conteudo):
        with open(caminho, "w", encoding="utf-8") as arquivo:
            arquivo.write(conteudo if isinstance(conteudo, str) else json.dumps(conteudo))

    def test_uma_so_pasta_do_perpetualminer_nao_tem_outra_copia(self):
        esta = self._pasta("1108882947")
        achado = outras_copias.achar(esta)
        self.assertEqual((achado.esta, achado.outras), ("1108882947", ()))

    def test_a_pasta_perpetualminer_ao_lado_da_do_ankiweb_e_outra_copia(self):
        esta = self._pasta("1108882947")
        self._pasta("perpetualminer", dict(MANIFESTO, package="perpetualminer"))
        self.assertEqual(outras_copias.achar(esta).outras, ("perpetualminer",))

    def test_vale_do_ponto_de_vista_das_duas_pastas(self):
        self._pasta("1108882947")
        velha = self._pasta("perpetualminer", dict(MANIFESTO, package="perpetualminer"))
        self.assertEqual(outras_copias.achar(velha).outras, ("1108882947",))

    def test_outras_extensoes_do_anki_nao_contam(self):
        esta = self._pasta("1108882947")
        self._pasta("123456", {"package": "123456", "name": "Outra Extensão"})
        self._pasta("sem_manifesto", None)
        self._pasta("manifesto_quebrado", None)
        self._json(os.path.join(self.addons, "manifesto_quebrado", "manifest.json"), "{não é json")
        self.assertEqual(outras_copias.achar(esta).outras, ())

    def test_uma_copia_desativada_no_anki_nao_conta_porque_o_anki_nao_a_carrega(self):
        esta = self._pasta("1108882947")
        self._pasta("perpetualminer", MANIFESTO, meta={"disabled": True})
        self.assertEqual(outras_copias.achar(esta).outras, ())

    def test_uma_copia_com_o_meta_ilegivel_conta_porque_o_anki_a_carrega(self):
        esta = self._pasta("1108882947")
        self._pasta("perpetualminer", MANIFESTO, meta="não é json")
        self.assertEqual(outras_copias.achar(esta).outras, ("perpetualminer",))

    def test_um_arquivo_solto_com_o_nome_de_pasta_nao_conta(self):
        esta = self._pasta("1108882947")
        self._json(os.path.join(self.addons, "perpetualminer"), "um arquivo")
        self.assertEqual(outras_copias.achar(esta).outras, ())

    def test_a_pasta_das_extensoes_que_nao_existe_nao_derruba_o_carregamento(self):
        achado = outras_copias.achar(os.path.join(self._tmp.name, "nao_existe", "1108882947"))
        self.assertEqual(achado.outras, ())

    def test_varias_copias_saem_em_ordem_de_nome(self):
        esta = self._pasta("1108882947")
        self._pasta("perpetualminer")
        self._pasta("PerpetualMiner-novo")
        self.assertEqual(outras_copias.achar(esta).outras, ("PerpetualMiner-novo", "perpetualminer"))

    def test_o_caminho_com_barra_no_fim_acha_a_mesma_pasta(self):
        esta = self._pasta("1108882947")
        self._pasta("perpetualminer")
        self.assertEqual(outras_copias.achar(esta + os.sep).outras, ("perpetualminer",))

    @unittest.skipIf(os.name == "nt", "o link simbólico do Windows pede permissão")
    def test_um_link_para_a_propria_pasta_nao_e_outra_copia(self):
        esta = self._pasta("1108882947")
        os.symlink(esta, os.path.join(self.addons, "perpetualminer"))
        self.assertEqual(outras_copias.achar(esta).outras, ())

    def test_um_manifesto_vizinho_com_mil_colchetes_aninhados_nao_derruba_a_busca(self):
        esta = self._pasta("1108882947")
        self._pasta("perpetualminer", manifesto="[" * 1000 + "]" * 1000)
        self._pasta("PerpetualMiner-novo")
        self.assertEqual(outras_copias.achar(esta).outras, ("PerpetualMiner-novo",))

    def test_um_meta_vizinho_com_mil_colchetes_aninhados_conta_a_pasta_como_ativa(self):
        esta = self._pasta("1108882947")
        self._pasta("perpetualminer", meta="[" * 1000 + "]" * 1000)
        self.assertEqual(outras_copias.achar(esta).outras, ("perpetualminer",))


if __name__ == "__main__":
    unittest.main()
