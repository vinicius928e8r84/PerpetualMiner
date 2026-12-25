import unittest
from dataclasses import dataclass, field

from caminho_barato import BARATA, CARA, FOTO, NENHUMA, CaminhoBarato, Escolha, Fornecedores

CONSULTAS = ["maçã", "maçã vermelha", "fruta", "pomar", "feira", "torta", "suco"]
PLACA = ["PADARIA"] * 6
TODOS_OS_PEDIDOS = [(BARATA, 1), (BARATA, 2), (CARA, 3)]


def _foto(nome):
    return {"path": f"{nome}.png", "meta": {"url": f"mock://{nome}"}}


def _gerada(nome):
    return {"path": f"{nome}.png", "meta": {"kind": "generated"}}


@dataclass
class Chamadas:
    buscas: list = field(default_factory=list)
    julgadas: list = field(default_factory=list)
    pedidas: list = field(default_factory=list)
    lidas: list = field(default_factory=list)


@dataclass
class Mundo:
    fotos: dict = field(default_factory=dict)
    aprovadas: tuple = ()
    geradas: dict = field(default_factory=lambda: {BARATA: ["barata1", "barata2"], CARA: ["cara1"]})
    textos: dict = field(default_factory=dict)
    erros: dict = field(default_factory=dict)
    chamadas: Chamadas = field(default_factory=Chamadas)

    def _ou_erro(self, chave):
        if chave in self.erros:
            raise self.erros[chave]

    def buscar(self, consulta):
        self.chamadas.buscas.append(consulta)
        self._ou_erro(consulta)
        return [_foto(nome) for nome in self.fotos.get(consulta, [])]

    def julgar(self, imagens):
        nomes = [imagem["path"][:-4] for imagem in imagens]
        self.chamadas.julgadas.append(nomes)
        self._ou_erro(("juiz", len(self.chamadas.julgadas)))
        return [imagens[nomes.index(nome)] for nome in self.aprovadas if nome in nomes]

    def gerar(self, qualidade, pedido):
        self.chamadas.pedidas.append((qualidade, pedido))
        nome = self.geradas[qualidade][[feita for feita, _ in self.chamadas.pedidas].count(qualidade) - 1]
        self._ou_erro(nome)
        return nome and _gerada(nome)

    def ler(self, imagem):
        nome = imagem["path"][:-4]
        self.chamadas.lidas.append(nome)
        self._ou_erro(("leitor", nome))
        return self.textos.get(nome, [])

    def escolher(self, consultas=None):
        fornecedores = Fornecedores(buscar=self.buscar, julgar=self.julgar, gerar=self.gerar, ler=self.ler)
        return CaminhoBarato(fornecedores).escolher(CONSULTAS if consultas is None else consultas)


def _fotos_em_todas():
    return {consulta: [f"foto{posicao}"] for posicao, consulta in enumerate(CONSULTAS, 1)}


PRIMEIRAS, SEGUINTES = ["foto1", "foto2", "foto3"], ["foto4", "foto5", "foto6"]


class AFoto(unittest.TestCase):
    def test_foto_aprovada_nas_tres_primeiras_consultas_encerra_ali(self):
        mundo = Mundo(fotos=_fotos_em_todas(), aprovadas=("foto2", "foto1"))
        self.assertEqual(mundo.escolher(), Escolha(FOTO, _foto("foto2")))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:3], julgadas=[PRIMEIRAS], pedidas=[], lidas=["foto2"]))

    def test_nenhuma_aprovada_busca_mais_tres_e_julga_so_as_novas(self):
        mundo = Mundo(fotos=_fotos_em_todas(), aprovadas=("foto5",))
        self.assertEqual(mundo.escolher(), Escolha(FOTO, _foto("foto5")))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:6], julgadas=[PRIMEIRAS, SEGUINTES], pedidas=[], lidas=["foto5"]))

    def test_foto_repetida_vai_ao_juiz_uma_vez(self):
        fotos = {"maçã": ["foto1"], "fruta": ["foto1", "foto3"], "feira": ["foto3", "foto5"]}
        mundo = Mundo(fotos=fotos, aprovadas=("barata1",))
        mundo.escolher()
        self.assertEqual(mundo.chamadas.julgadas, [["foto1", "foto3"], ["foto5"], ["barata1"]])

    def test_foto_sem_endereco_proprio_vale_pela_miniatura(self):
        mundo = Mundo()
        mundo.buscar = lambda consulta: [{"path": "foto1.png", "meta": {"url": "", "thumbnail": "mock://mini"}}]
        mundo.aprovadas = ("foto1",)
        self.assertEqual(mundo.escolher().origem, FOTO)
        self.assertEqual(mundo.chamadas.julgadas, [["foto1"]])

    def test_foto_sem_endereco_nenhum_nao_vai_ao_juiz(self):
        mundo = Mundo()
        mundo.buscar = lambda consulta: [{"path": "foto1.png", "meta": {}}]
        mundo.escolher()
        self.assertEqual(mundo.chamadas.julgadas, [["barata1"], ["barata2"]])

    def test_rodada_sem_foto_nao_chama_o_juiz(self):
        mundo = Mundo(fotos={"pomar": ["foto4"]}, aprovadas=("foto4",))
        self.assertEqual(mundo.escolher().origem, FOTO)
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:6], julgadas=[["foto4"]], pedidas=[], lidas=["foto4"]))

    def test_foto_com_texto_demais_da_a_vez_a_proxima_aprovada(self):
        mundo = Mundo(fotos=_fotos_em_todas(), aprovadas=("foto2", "foto1"), textos={"foto2": PLACA})
        self.assertEqual(mundo.escolher(), Escolha(FOTO, _foto("foto1")))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:3], julgadas=[PRIMEIRAS], pedidas=[], lidas=["foto2", "foto1"]))

    def test_todas_as_aprovadas_com_texto_demais_valem_como_nenhuma(self):
        mundo = Mundo(fotos=_fotos_em_todas(), aprovadas=("foto2", "foto6"), textos={"foto2": PLACA})
        self.assertEqual(mundo.escolher(), Escolha(FOTO, _foto("foto6")))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:6], julgadas=[PRIMEIRAS, SEGUINTES], pedidas=[], lidas=["foto2", "foto6"]))

    def test_com_tres_consultas_nao_ha_segunda_rodada(self):
        mundo = Mundo(fotos=_fotos_em_todas(), aprovadas=("barata1",))
        mundo.escolher(CONSULTAS[:3])
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:3], julgadas=[PRIMEIRAS, ["barata1"]], pedidas=TODOS_OS_PEDIDOS[:1], lidas=["barata1"]))


class AGerada(unittest.TestCase):
    def test_a_primeira_barata_aprovada_encerra(self):
        mundo = Mundo(aprovadas=("barata1",))
        self.assertEqual(mundo.escolher(), Escolha(BARATA, _gerada("barata1")))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:6], julgadas=[["barata1"]], pedidas=TODOS_OS_PEDIDOS[:1], lidas=["barata1"]))

    def test_a_segunda_barata_so_vem_quando_a_primeira_nao_passa(self):
        mundo = Mundo(aprovadas=("barata2",))
        self.assertEqual(mundo.escolher(), Escolha(BARATA, _gerada("barata2")))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:6], julgadas=[["barata1"], ["barata2"]], pedidas=TODOS_OS_PEDIDOS[:2], lidas=["barata1", "barata2"]))

    def test_a_cara_vem_depois_de_duas_baratas_e_nao_vai_ao_juiz(self):
        mundo = Mundo()
        self.assertEqual(mundo.escolher(), Escolha(CARA, _gerada("cara1")))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:6], julgadas=[["barata1"], ["barata2"]], pedidas=TODOS_OS_PEDIDOS, lidas=["barata1", "barata2", "cara1"]))

    def test_quem_liga_manda_outra_cena_em_cada_pedido(self):
        cenas = {1: "a red apple", 2: "an orchard in autumn", 3: "an apple pie"}
        enviadas = []
        mundo = Mundo()
        mundo.gerar = lambda qualidade, pedido: enviadas.append(cenas[pedido]) or _gerada(f"cena{pedido}")
        self.assertEqual(mundo.escolher(), Escolha(CARA, _gerada("cena3")))
        self.assertEqual(enviadas, ["a red apple", "an orchard in autumn", "an apple pie"])

    def test_barata_com_texto_demais_nao_gasta_o_juiz(self):
        mundo = Mundo(aprovadas=("barata1", "barata2"), textos={"barata1": PLACA})
        self.assertEqual(mundo.escolher(), Escolha(BARATA, _gerada("barata2")))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:6], julgadas=[["barata2"]], pedidas=TODOS_OS_PEDIDOS[:2], lidas=["barata1", "barata2"]))

    def test_cara_com_texto_demais_deixa_o_cartao_sem_imagem(self):
        mundo = Mundo(textos={"cara1": PLACA})
        self.assertEqual(mundo.escolher(), Escolha(NENHUMA))
        self.assertEqual(mundo.chamadas.pedidas, TODOS_OS_PEDIDOS)

    def test_sem_consulta_nenhuma_comeca_na_barata(self):
        mundo = Mundo(aprovadas=("barata1",))
        self.assertEqual(mundo.escolher([]).origem, BARATA)
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:0], julgadas=[["barata1"]], pedidas=TODOS_OS_PEDIDOS[:1], lidas=["barata1"]))


class ErroNoMeio(unittest.TestCase):
    def test_busca_que_falha_nao_derruba_as_outras_nem_se_repete(self):
        mundo = Mundo(fotos=_fotos_em_todas(), aprovadas=("foto3",), erros={"maçã": OSError("rede")})
        with self.assertLogs("perpetualminer.motor", "WARNING"):
            self.assertEqual(mundo.escolher(), Escolha(FOTO, _foto("foto3")))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:3], julgadas=[["foto2", "foto3"]], pedidas=[], lidas=["foto3"]))

    def test_erro_do_juiz_na_foto_sobe_e_nada_mais_e_chamado(self):
        mundo = Mundo(fotos=_fotos_em_todas(), erros={("juiz", 1): RuntimeError("limite do plano")})
        with self.assertRaisesRegex(RuntimeError, "limite do plano"):
            mundo.escolher()
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:3], julgadas=[PRIMEIRAS], pedidas=[], lidas=[]))

    def test_erro_do_juiz_na_barata_sobe_sem_pagar_outra_imagem(self):
        mundo = Mundo(erros={("juiz", 1): RuntimeError("limite do plano")})
        with self.assertRaisesRegex(RuntimeError, "limite do plano"):
            mundo.escolher()
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:6], julgadas=[["barata1"]], pedidas=TODOS_OS_PEDIDOS[:1], lidas=["barata1"]))

    def test_barata_que_falha_da_a_vez_a_segunda(self):
        mundo = Mundo(aprovadas=("barata2",), erros={"barata1": OSError("rede")})
        with self.assertLogs("perpetualminer.motor", "WARNING"):
            self.assertEqual(mundo.escolher(), Escolha(BARATA, _gerada("barata2")))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:6], julgadas=[["barata2"]], pedidas=TODOS_OS_PEDIDOS[:2], lidas=["barata2"]))

    def test_gerador_que_so_falha_e_chamado_tres_vezes_e_fica_sem_imagem(self):
        mundo = Mundo(erros={nome: OSError("rede") for nome in ("barata1", "barata2", "cara1")})
        with self.assertLogs("perpetualminer.motor", "WARNING") as avisos:
            self.assertEqual(mundo.escolher(), Escolha(NENHUMA))
        self.assertEqual(len(avisos.output), 3)
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:6], julgadas=[], pedidas=TODOS_OS_PEDIDOS, lidas=[]))

    def test_gerador_que_nao_devolve_nada_vale_como_falha(self):
        mundo = Mundo(geradas={BARATA: [None, None], CARA: [None]})
        self.assertEqual(mundo.escolher(), Escolha(NENHUMA))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:6], julgadas=[], pedidas=TODOS_OS_PEDIDOS, lidas=[]))

    def test_leitor_que_falha_deixa_a_foto_aprovada_passar(self):
        mundo = Mundo(fotos=_fotos_em_todas(), aprovadas=("foto1",), erros={("leitor", "foto1"): RuntimeError("leitor")})
        with self.assertLogs("perpetualminer.motor", "WARNING"):
            self.assertEqual(mundo.escolher(), Escolha(FOTO, _foto("foto1")))
        self.assertEqual(mundo.chamadas, Chamadas(buscas=CONSULTAS[:3], julgadas=[PRIMEIRAS], pedidas=[], lidas=["foto1"]))


if __name__ == "__main__":
    unittest.main()
