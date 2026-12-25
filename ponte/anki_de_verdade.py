import functools
import json
import logging
import os
import sys
import types

from complemento import no_anki, tipo_de_nota
from complemento.motor import send_to_anki
from complemento.nota_a_gravar import FrenteDoCartao, NotaAGravar
from ponte.lado_do_anki import LadoDoAnki
from ponte.respostas_da_leitura import respostas

FRASES = (("I keep trying", 0, 0), ("She gave up", 2, 40), ("They ran away", 2, 5), ("Give it back", 1, 0))


def _como_o_complemento_ve(colecao):
    perfis = types.SimpleNamespace(name="Teste", profiles=lambda: ["Teste"])
    return no_anki.ColecaoDoAnki(types.SimpleNamespace(col=colecao, taskman=types.SimpleNamespace(run_on_main=lambda f: f()), pm=perfis))


def _frente(frase):
    def normal(texto):
        return send_to_anki.normalize_front(texto, "en")

    return FrenteDoCartao(("Frase",), normal(frase), normal)


def criar(colecao):
    vista = _como_o_complemento_ve(colecao)
    tipo_de_nota.preparar(vista)
    for numero, (frase, tipo, intervalo) in enumerate(FRASES):
        guid = "pmponte%014d" % numero
        vista.gravar_cartao(NotaAGravar("PerpetualMiner::Inglês", "PerpetualMiner Inglês", {"Frase": frase}, (), guid), _frente(frase))
        nota = colecao.db.scalar("select id from notes where guid = ?", guid)
        colecao.db.execute("update cards set type = ?, ivl = ? where nid = ?", tipo, intervalo, nota)
    print(json.dumps(respostas(vista), ensure_ascii=True), flush=True)
    colecao.close()


def segurar(colecao):
    colecao.decks.id("Só no wal")
    print("aberta", flush=True)
    sys.stdin.read()
    colecao.close()


def _ligar(colecao, vista):
    lado = LadoDoAnki(sys.argv[3], vista, logging.getLogger("anki"))
    lado.iniciar()
    print("ligado", flush=True)
    sys.stdin.read()
    lado.parar()
    colecao.close()


def ligar(colecao):
    _ligar(colecao, _como_o_complemento_ve(colecao))


def ligar_e_morrer(colecao, antes):
    vista = _como_o_complemento_ve(colecao)
    gravar = vista.gravar_cartao

    def gravar_e_morrer(nota, frente):
        if not antes:
            gravar(nota, frente)
        os._exit(9)

    vista.gravar_cartao = gravar_e_morrer
    _ligar(colecao, vista)


def rebaixar(colecao):
    colecao.close(downgrade=True)


def exportar(colecao):
    colecao.export_collection_package(colecao.path + ".colpkg", include_media=False, legacy=False)
    colecao.close()


def restaurar(colecao):
    caminho = colecao.path
    colecao.close()
    pasta = os.path.dirname(caminho)
    colecao._backend.import_collection_package(
        col_path=caminho, backup_path=caminho + ".colpkg", media_folder=os.path.join(pasta, "collection.media"), media_db=os.path.join(pasta, "collection.media.db2"),
    )


if __name__ == "__main__":
    from anki.collection import Collection

    acoes = {"criar": criar, "segurar": segurar, "rebaixar": rebaixar, "exportar": exportar, "restaurar": restaurar, "ligar": ligar}
    for nome, antes in (("morrer-antes-de-gravar", True), ("morrer-depois-de-gravar", False)):
        acoes[nome] = functools.partial(ligar_e_morrer, antes=antes)
    acoes[sys.argv[1]](Collection(sys.argv[2]))
