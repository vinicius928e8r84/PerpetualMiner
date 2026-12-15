import os
import shutil

from conjunto import frases_por_id
from ensaios import CHAVE_DE_MENTIRA, SAIDA, envios_que_nao_terminaram, pedidos_que_sairam_da_maquina
from livro_do_gasto import LivroDoGasto
from registros import ler_jsonl
from resumo_com_imagem import escrever_o_resumo_com_imagem
from rodada import PlanoDaRodada, Rodada

SAIDA_COM_IMAGEM = os.path.join(SAIDA, "com-imagem")
FRASES_EN = ("en-01", "en-02", "en-03", "en-04", "en-11", "en-12", "en-13", "en-21", "en-22", "en-23")
FRASES_RU = ("ru-01", "ru-02", "ru-03", "ru-04", "ru-08", "ru-09", "ru-10", "ru-15", "ru-16", "ru-17")
FRASES_COM_IMAGEM = tuple(frase for par in zip(FRASES_EN, FRASES_RU) for frase in par)
TETO_DA_TAREFA_USD = 3.00
FOLGA_DE_UMA_IMAGEM_USD = 0.15
LIMITE_COM_IMAGEM_USD = TETO_DA_TAREFA_USD - FOLGA_DE_UMA_IMAGEM_USD
FRASES_DO_GRATIS_FORCADO = ("en-31", "en-33")
LIMITE_DO_GRATIS_USD = 100.0


def _fotos_de_mentira(conexao):
    conexao.openverse.fotos = {"anvil": ["bigorna-a", "bigorna-b"], "anvil photo": ["bigorna-c"]}


def _sem_gerada(feitas):
    sem = [(feita["frase"], feita["imagem"], feita["desfecho"]) for feita in feitas if feita["imagem"] != "gerada"]
    return ["a geração forçada não deu imagem gerada: %s" % sem] if sem else []


def _sem_arquivo(chamadas):
    geradas = [chamada for chamada in chamadas if chamada["etapa"] == "imagem_gerada"]
    sem = [chamada["frase"] for chamada in geradas if not chamada.get("arquivo")]
    return (["nenhuma chamada de imagem gerada foi vista"] if not geradas else []) + (["imagem gerada sem arquivo: %s" % sem] if sem else [])


def ensaio_gratis_forcado():
    saida = os.path.join(SAIDA, "gratis-forcado")
    shutil.rmtree(saida, ignore_errors=True)
    lista = frases_por_id(FRASES_DO_GRATIS_FORCADO)
    print("Ensaio grátis da geração forçada: %s com a OpenAI, o Openverse e a voz de mentira" % ", ".join(FRASES_DO_GRATIS_FORCADO))
    plano = PlanoDaRodada("gratis-forcado", lista, LIMITE_DO_GRATIS_USD, saida, real=False, preparar=_fotos_de_mentira, forcar=True)
    rodada = Rodada(plano, CHAVE_DE_MENTIRA)
    rodada.executar()
    chamadas = ler_jsonl(os.path.join(saida, "chamadas.jsonl"))
    problemas = envios_que_nao_terminaram(rodada.feitas, lista) + _sem_gerada(rodada.feitas) + _sem_arquivo(chamadas)
    problemas += pedidos_que_sairam_da_maquina(ler_jsonl(os.path.join(saida, "rede.jsonl")))
    if problemas:
        raise SystemExit("Ensaio grátis da geração forçada falhou:\n- " + "\n- ".join(problemas))
    print("Ensaio grátis da geração forçada ok: %d Cartões com imagem gerada, nenhum pedido saiu da máquina." % len(lista))


def _faltam(modo):
    feitas = {cartao["frase"] for cartao in ler_jsonl(os.path.join(SAIDA_COM_IMAGEM, "cartoes.jsonl"))
              if cartao["modo"] == modo and cartao["envio"] == "completed"}
    return [frase for frase in frases_por_id(FRASES_COM_IMAGEM) if frase["id"] not in feitas]


def _rodada_com_imagem(chave, modo, forcar):
    faltam = _faltam(modo)
    if not faltam:
        print("Rodada %s já feita." % modo)
        return
    livro = LivroDoGasto(SAIDA_COM_IMAGEM)
    print("Rodada %s: %d Cartões a fazer, trava em US$ %.2f (já gastos US$ %.4f nesta tarefa)" % (modo, len(faltam), LIMITE_COM_IMAGEM_USD, livro.total))
    rodada = Rodada(PlanoDaRodada(modo, faltam, LIMITE_COM_IMAGEM_USD, SAIDA_COM_IMAGEM, forcar=forcar), chave).executar()
    escrever_o_resumo_com_imagem(SAIDA_COM_IMAGEM)
    if rodada["parou_na_trava"]:
        print("A trava parou a rodada %s em US$ %.4f." % (modo, rodada["gasto_total_usd"]))


def rodada_forcada(chave):
    _rodada_com_imagem(chave, "forcada", True)


def rodada_normal(chave):
    _rodada_com_imagem(chave, "normal", False)
