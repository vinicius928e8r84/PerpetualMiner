import os
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from complemento import baralhos, midia_paga
from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import ID, INGLES, OUTRO_ID, EnvioNoTeste, apagar_as_frases, pedido
from complemento.test_envio_fila import na_pasta
from complemento.test_envio_imagem import FRASE, so_a_imagem
from complemento.test_envio_retomada import esperar_ate
from complemento.test_fala_de_mentira import audio_da_openai
from complemento.test_imagens_de_mentira import JPEG_DE_MENTIRA, png_de

CARTAO = "1760000000000-0"


class AnkiSincronizando(ColecaoEmMemoria):
    ocupado = True

    def gravar_cartao(self, *argumentos, **nomeados):
        if self.ocupado:
            raise baralhos.ColecaoIndisponivel("anki_busy")
        return super().gravar_cartao(*argumentos, **nomeados)


def do_cartao(conexao):
    pasta = os.path.join("estado", ID) + os.sep
    return sorted(nome for nome in conexao.arquivos() if nome.startswith(pasta))


def a_nota_espera(estado):
    return estado["stage"] == "wait_anki"


def em_tres_aberturas(preparar=lambda conexao: None):
    colecao, imagens, falas, guardados = AnkiSincronizando(INGLES), [], [], []
    with tempfile.TemporaryDirectory() as pasta:
        for abertura in range(3):
            colecao.ocupado = abertura < 2
            with EnvioNoTeste(pasta, colecao=colecao) as conexao:
                preparar(conexao)
                if abertura == 0:
                    conexao.criar(pedido(ID, FRASE))
                estado = conexao.esperar(ID, a_nota_espera) if colecao.ocupado else conexao.esperar(ID)
                imagens.append(len(conexao.openai.imagens))
                falas.append(len(conexao.openai.falas))
                guardados.append(do_cartao(conexao))
    assert estado["status"] == "completed", estado
    return colecao.gravadas[0], imagens, falas, guardados


def com_a_nota_a_espera_e_o_arquivo_trocado(sufixo, dados):
    colecao = AnkiSincronizando(INGLES)
    with tempfile.TemporaryDirectory() as pasta:
        with EnvioNoTeste(pasta, colecao=colecao) as conexao:
            conexao.voz.recusar("*", 400)
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID, a_nota_espera)
        with open(os.path.join(pasta, "estado", ID, "1760000000000-0" + sufixo), "wb") as arquivo:
            arquivo.write(dados)
        colecao.ocupado = False
        with EnvioNoTeste(pasta, colecao=colecao) as conexao:
            conexao.voz.recusar("*", 400)
            estado = conexao.esperar(ID)
            pagas = len(conexao.openai.imagens), len(conexao.openai.falas)
    return estado["status"], pagas, colecao.gravadas[0]["midia"]


def sem_poder_apagar(*finais):
    remover = os.remove

    def remover_menos_os_presos(caminho, *argumentos, **nomeados):
        if os.fspath(caminho).endswith(finais):
            raise PermissionError(13, "Permission denied")
        return remover(caminho, *argumentos, **nomeados)

    return mock.patch("os.remove", remover_menos_os_presos)


def dois_envios_com_o_que_foi_pago(conexao, pasta):
    for job_id in (ID, OUTRO_ID):
        conexao.criar(pedido(job_id, FRASE))
        os.makedirs(os.path.join(pasta, "estado", job_id), exist_ok=True)
        for sufixo in (".falas.json", ".falas.json.a1.novo", ".png", ".txt"):
            with open(os.path.join(pasta, "estado", job_id, CARTAO + sufixo), "wb") as arquivo:
                arquivo.write(b"{}")


def pagos_no_disco(pasta):
    estado = os.path.join(pasta, "estado")
    return sorted(os.path.join(os.path.relpath(raiz, estado), nome) for raiz, _, nomes in os.walk(estado) for nome in nomes if CARTAO in nome)


class QuedaNoMeioDaGravacao:
    def __init__(self, *argumentos, **nomeados):
        self.arquivo = open(*argumentos, **nomeados)

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.arquivo.close()

    def write(self, dados):
        self.arquivo.write(dados[:len(dados) // 2])
        raise SystemExit("a Conexão morreu aqui")


class OQueFoiPagoSobreviveAoFechamentoDoAnki(unittest.TestCase):
    def test_a_imagem_e_paga_uma_vez_em_tres_aberturas_e_sai_do_disco_com_o_cartao_gravado(self):
        nota, imagens, _, guardados = em_tres_aberturas()
        self.assertEqual(imagens, [1, 0, 0])
        (arquivo, dados), = so_a_imagem(nota["midia"]).items()
        self.assertEqual(dados, png_de("gerada"))
        self.assertIn('<img src="%s">' % arquivo, "".join(nota["campos"].values()))
        self.assertIn(os.path.join("estado", ID, "1760000000000-0.png"), guardados[1])
        self.assertEqual(guardados[2], [])

    def test_a_voz_de_reserva_e_paga_uma_vez_em_tres_aberturas_e_sai_do_disco_com_o_cartao_gravado(self):
        nota, _, falas, guardados = em_tres_aberturas(lambda conexao: conexao.voz.recusar("*", 400))
        self.assertEqual(falas, [2, 0, 0])
        audios = {nome.rsplit("_", 1)[1]: dados for nome, dados in nota["midia"].items() if nome.endswith(".mp3")}
        self.assertEqual(audios, {"word.mp3": audio_da_openai("alloy", "gave up"), "phrase.mp3": audio_da_openai("alloy", "She gave up smoking")})
        self.assertIn(os.path.join("estado", ID, "1760000000000-0.falas.json"), guardados[1])
        self.assertEqual(guardados[2], [])


class OQueFoiPagoNaoSobraNemAtrapalha(unittest.TestCase):
    def test_o_apagar_tudo_leva_a_imagem_e_a_voz_que_esperavam_o_anki(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, colecao=AnkiSincronizando(INGLES)) as conexao:
            conexao.voz.recusar("*", 400)
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID, a_nota_espera)
            antes = do_cartao(conexao)
            apagar_as_frases(conexao)
            depois = do_cartao(conexao)
        self.assertEqual((len(antes), depois), (3, []))

    def test_o_arquivo_preso_nao_impede_o_apagar_tudo_de_levar_o_resto_e_a_resposta_continua_erro_ate_ele_sair(self):
        for preso in (CARTAO + ".falas.json", CARTAO + ".falas.json.a1.novo"):
            with self.subTest(preso=preso), tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta, trabalhando=False) as conexao:
                dois_envios_com_o_que_foi_pago(conexao, pasta)
                with sem_poder_apagar(os.path.join(ID, preso)):
                    recusa, _ = apagar_as_frases(conexao)
                sobrou = pagos_no_disco(pasta)
                situacoes = [conexao.estado(job_id)["lastError"] for job_id in (ID, OUTRO_ID)]
                repetido, _ = apagar_as_frases(conexao)
                self.assertEqual((recusa, sobrou, situacoes), (500, [os.path.join(ID, preso)], ["frases_apagadas"] * 2))
                self.assertEqual((repetido, pagos_no_disco(pasta)), (200, []))

    def test_a_imagem_que_chega_depois_do_apagar_tudo_nao_fica_no_disco(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.openai.antes_de_responder = lambda *_: apagar_as_frases(conexao) if conexao.openai.chats else None
            conexao.criar(pedido(ID, FRASE))
            conexao.esperar(ID)
            esperar_ate(lambda: "parou, as Frases foram apagadas" in conexao.log())
            pagas, sobrou = len(conexao.openai.imagens), do_cartao(conexao)
        self.assertEqual((pagas, sobrou), (1, []))

    def test_a_subida_apaga_a_midia_de_um_envio_apagado(self):
        with tempfile.TemporaryDirectory() as pasta:
            with EnvioNoTeste(pasta, trabalhando=False) as conexao:
                conexao.criar(pedido(ID, FRASE))
                apagar_as_frases(conexao)
            os.makedirs(os.path.join(pasta, "estado", ID), exist_ok=True)
            for sufixo in (midia_paga.IMAGEM, midia_paga.FALAS):
                with open(os.path.join(pasta, "estado", ID, "1760000000000-0" + sufixo), "wb") as arquivo:
                    arquivo.write(b"{}")
            with EnvioNoTeste(pasta) as conexao:
                sobrou = do_cartao(conexao)
        self.assertEqual(sobrou, [])

    def test_sem_poder_guardar_o_cartao_leva_a_imagem_e_a_voz_assim_mesmo(self):
        sem_espaco = OSError(28, "No space left on device")
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            conexao.voz.recusar("*", 400)
            with mock.patch.object(midia_paga, "_gravar_bytes", side_effect=sem_espaco), mock.patch.object(midia_paga, "gravar_json", side_effect=sem_espaco):
                conexao.criar(pedido(ID, FRASE))
                estado = conexao.esperar(ID)
            midia = conexao.conexao.colecao.gravadas[0]["midia"]
        self.assertEqual((estado["status"], len(midia), list(so_a_imagem(midia).values())), ("completed", 3, [png_de("gerada")]))

    def test_a_queda_no_meio_da_gravacao_da_imagem_nao_deixa_meia_imagem_para_o_cartao(self):
        fila = na_pasta(self, lambda pasta: pasta).fila
        quem_paga = SimpleNamespace(imagem=lambda cartao, *_: ({cartao.nome_da_imagem: png_de("gerada")}, cartao.nome_da_imagem))
        guardada, cartao = midia_paga.ImagemGuardada(fila, quem_paga), SimpleNamespace(job_id=ID, id="1760000000000-0", nome_da_imagem="guid.png")
        with mock.patch.object(midia_paga, "open", QuedaNoMeioDaGravacao, create=True), self.assertRaises(SystemExit):
            guardada.imagem(cartao, {}, None, None)
        self.assertEqual(guardada.imagem(cartao, {}, None, None), ({"guid.png": png_de("gerada")}, "guid.png"))

    def test_a_imagem_guardada_que_se_estragou_e_paga_de_novo_e_nao_vai_para_o_cartao(self):
        situacao, pagas, midia = com_a_nota_a_espera_e_o_arquivo_trocado(midia_paga.IMAGEM, bytes(len(png_de("gerada"))))
        self.assertEqual((situacao, pagas, list(so_a_imagem(midia).values())), ("completed", (1, 0), [png_de("gerada")]))

    def test_a_imagem_guardada_em_jpeg_vale_e_nao_e_paga_de_novo(self):
        situacao, pagas, midia = com_a_nota_a_espera_e_o_arquivo_trocado(midia_paga.IMAGEM, JPEG_DE_MENTIRA)
        self.assertEqual((situacao, pagas, list(so_a_imagem(midia).values())), ("completed", (0, 0), [JPEG_DE_MENTIRA]))

    def test_o_arquivo_de_falas_ilegivel_paga_a_voz_de_novo_e_o_cartao_sai_com_ela(self):
        situacao, pagas, midia = com_a_nota_a_espera_e_o_arquivo_trocado(midia_paga.FALAS, b'{"gave up": "SUQz')
        self.assertEqual((situacao, pagas), ("completed", (0, 2)))
        self.assertEqual({dados for nome, dados in midia.items() if nome.endswith(".mp3")},
                         {audio_da_openai("alloy", "gave up"), audio_da_openai("alloy", "She gave up smoking")})

    def test_a_midia_presa_no_disco_nao_derruba_o_envio_cujo_cartao_ja_esta_no_anki(self):
        with tempfile.TemporaryDirectory() as pasta, EnvioNoTeste(pasta) as conexao:
            with sem_poder_apagar("0-0.png"):
                conexao.criar(pedido(ID, FRASE))
                estado = conexao.esperar(ID)
            log = conexao.log()
        self.assertEqual((estado["status"], estado["lastError"]), ("completed", None))
        self.assertIn("não deu para apagar o arquivo 1760000000000-0.png", log)

    def test_o_envio_de_uma_versao_anterior_so_com_o_texto_guardado_termina_com_imagem(self):
        colecao = AnkiSincronizando(INGLES)
        with tempfile.TemporaryDirectory() as pasta:
            with EnvioNoTeste(pasta, colecao=colecao) as conexao:
                conexao.criar(pedido(ID, FRASE))
                conexao.esperar(ID, a_nota_espera)
            os.remove(os.path.join(pasta, "estado", ID, "1760000000000-0.png"))
            colecao.ocupado = False
            with EnvioNoTeste(pasta, colecao=colecao) as conexao:
                estado = conexao.esperar(ID)
                textos = len(conexao.openai.chats)
        self.assertEqual((estado["status"], textos), ("completed", 0))
        self.assertEqual(list(so_a_imagem(colecao.gravadas[0]["midia"]).values()), [png_de("gerada")])


if __name__ == "__main__":
    unittest.main()
