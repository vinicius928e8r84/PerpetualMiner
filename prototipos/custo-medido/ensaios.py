import os
import shutil

from conjunto import frases_da_medicao, frases_por_id
from etapas import paga, sem_usage_real
from livro_do_gasto import LivroDoGasto
from moeda import usd_brl
from registros import ler_jsonl
from resumo import escrever_resumo
from rodada import PlanoDaRodada, Rodada

PASTA = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(PASTA, "saida")
SAIDA_PAGA = os.path.join(SAIDA, "paga")
CHAVE_DE_MENTIRA = "sk-proj-ensaio-gratis-0000"
FRASES_DO_GRATIS = ("en-31", "en-33", "ru-21")
FRASES_DOS_CENTAVOS = ("en-33", "ru-21")
FRASES_DA_MEDICAO = 50
LIMITE_DA_MEDICAO_USD = 4.00
LIMITE_DOS_CENTAVOS_USD = 0.30
LIMITE_DO_GRATIS_USD = 100.0
LIMITE_DA_PROVA_DA_TRAVA_USD = 0.001
DESFECHOS_DA_IMAGEM = {"foto_real", "gerada", "pulada", "nenhuma"}
ETAPAS_QUE_O_GRATIS_VE = ("texto", "juiz", "imagem_gerada", "voz_do_google")
ENDERECO_LOCAL = "http://127.0.0.1:"


def _falhar_se_houver(problemas, titulo):
    if problemas:
        raise SystemExit(titulo + "\n- " + "\n- ".join(problemas))


def envios_que_nao_terminaram(feitas, pedidas):
    desfechos = [(feita["frase"], feita["envio"], feita["erro"]) for feita in feitas]
    if len(feitas) == len(pedidas) and all(envio == "completed" for _, envio, _ in desfechos):
        return []
    return ["Envio que não terminou: %s" % desfechos]


def etapas_que_o_medidor_nao_viu(chamadas):
    vistas = {chamada["etapa"] for chamada in chamadas}
    return ["o medidor não viu a etapa %s" % etapa for etapa in ETAPAS_QUE_O_GRATIS_VE if etapa not in vistas]


def imagens_sem_desfecho(feitas):
    sem = [(feita["frase"], feita["imagem"]) for feita in feitas if feita["imagem"] not in DESFECHOS_DA_IMAGEM]
    return ["imagem sem registro: %s" % sem] if sem else []


def pedidos_que_sairam_da_maquina(rede):
    fora = [pedido["url"] for pedido in rede if not pedido["url"].startswith(ENDERECO_LOCAL)]
    return ["pedido de rede saiu da máquina no ensaio grátis: %s" % fora[:3]] if fora else []


def problemas_da_prova_da_trava(rodada, chamadas, pedidas):
    passaram = [chamada["etapa"] for chamada in chamadas if paga(chamada) and not chamada.get("bloqueada")]
    problemas = [] if rodada["parou_na_trava"] and rodada["chamadas_bloqueadas"] else ["a trava não disparou: %s" % rodada]
    problemas += [] if len(passaram) == 1 else ["passou mais de uma chamada paga depois do limite: %s" % passaram]
    return problemas + ([] if rodada["frases_feitas"] < len(pedidas) else ["o roteiro não parou de mandar Frases depois da trava"])


def _fotos_de_mentira(conexao):
    conexao.openverse.fotos = {"anvil": ["bigorna-a", "bigorna-b"], "anvil photo": ["bigorna-c"]}


def _caminho_inteiro_de_mentira(saida, lista):
    print("Ensaio grátis 1/2: o caminho inteiro com a OpenAI, o Openverse e a voz de mentira")
    rodada = Rodada(PlanoDaRodada("gratis", lista, LIMITE_DO_GRATIS_USD, saida, real=False, preparar=_fotos_de_mentira), CHAVE_DE_MENTIRA)
    rodada.executar()
    chamadas = ler_jsonl(os.path.join(saida, "chamadas.jsonl"))
    problemas = envios_que_nao_terminaram(rodada.feitas, lista) + etapas_que_o_medidor_nao_viu(chamadas) + imagens_sem_desfecho(rodada.feitas)
    return problemas + pedidos_que_sairam_da_maquina(ler_jsonl(os.path.join(saida, "rede.jsonl"))), len(chamadas)


def _prova_da_trava(saida, lista):
    print("Ensaio grátis 2/2: a trava (limite de US$ 0,001: a primeira chamada passa, nenhuma outra sai)")
    da_trava = os.path.join(saida, "trava")
    rodada = Rodada(PlanoDaRodada("trava", lista, LIMITE_DA_PROVA_DA_TRAVA_USD, da_trava, real=False), CHAVE_DE_MENTIRA).executar()
    return problemas_da_prova_da_trava(rodada, ler_jsonl(os.path.join(da_trava, "chamadas.jsonl")), lista), rodada["chamadas_bloqueadas"]


def ensaio_gratis():
    saida = os.path.join(SAIDA, "gratis")
    shutil.rmtree(saida, ignore_errors=True)
    lista = frases_por_id(FRASES_DO_GRATIS)
    problemas, medidas = _caminho_inteiro_de_mentira(saida, lista)
    da_trava, bloqueadas = _prova_da_trava(saida, lista)
    escrever_resumo(saida)
    _falhar_se_houver(problemas + da_trava, "Ensaio grátis falhou:")
    print("Ensaio grátis ok: %d Envios, %d chamadas medidas, nenhum pedido saiu da máquina; a trava parou na 1ª chamada (%d bloqueadas)." % (
        len(lista), medidas, bloqueadas))


def problemas_do_ensaio_de_centavos(rodada, feitas, chamadas, pedidas):
    problemas = ["o ensaio passou de US$ %.2f; a conta da estimativa está errada" % LIMITE_DOS_CENTAVOS_USD] if rodada["parou_na_trava"] else []
    sem_usage = [chamada["etapa"] for chamada in chamadas if sem_usage_real(chamada)]
    problemas += ["chamada sem usage real (paga pela conta de segurança): %s" % sem_usage] if sem_usage else []
    return problemas + envios_que_nao_terminaram(feitas, pedidas)


def ensaio_de_centavos(chave):
    livro = LivroDoGasto(SAIDA_PAGA)
    if livro.do_modo("centavos"):
        print("Ensaio de centavos já feito (US$ %.4f); segue." % livro.do_modo("centavos"))
        return
    lista = frases_por_id(FRASES_DOS_CENTAVOS)
    limite = min(livro.total + LIMITE_DOS_CENTAVOS_USD, LIMITE_DA_MEDICAO_USD)
    print("Ensaio de centavos: %s, de verdade (trava em US$ %.2f)" % (", ".join(FRASES_DOS_CENTAVOS), limite))
    rodada = Rodada(PlanoDaRodada("centavos", lista, limite, SAIDA_PAGA), chave)
    resultado = rodada.executar()
    chamadas = [chamada for chamada in ler_jsonl(os.path.join(SAIDA_PAGA, "chamadas.jsonl")) if chamada["modo"] == "centavos"]
    if not any(chamada["etapa"] == "imagem_gerada" for chamada in chamadas):
        print("Aviso: o motor não gerou imagem no ensaio; o `usage` da imagem só vai ser visto na rodada (o medidor grava do mesmo jeito).")
    escrever_resumo(SAIDA_PAGA)
    print("Ensaio de centavos: %s em %d chamadas." % (usd_brl(resultado["gasto_da_rodada_usd"]), len(chamadas)))
    _falhar_se_houver(problemas_do_ensaio_de_centavos(resultado, rodada.feitas, chamadas, lista), "Ensaio de centavos não passou; a rodada não começa:")


def _completo_na_rodada(cartao):
    return cartao["modo"] == "rodada" and cartao["envio"] == "completed"


def _frases_que_faltam():
    feitas = {cartao["frase"] for cartao in ler_jsonl(os.path.join(SAIDA_PAGA, "cartoes.jsonl")) if _completo_na_rodada(cartao)}
    lista, versao = frases_da_medicao()
    if len(lista) != FRASES_DA_MEDICAO:
        raise SystemExit("O conjunto (versão %s) tem %d Frases com medir: true, e não %d." % (versao, len(lista), FRASES_DA_MEDICAO))
    return [frase for frase in lista if frase["id"] not in feitas], versao


def rodada_dos_50(chave):
    faltam, versao = _frases_que_faltam()
    if not faltam:
        print("Rodada dos 50 já feita.")
        return
    livro = LivroDoGasto(SAIDA_PAGA)
    print("Rodada dos 50 Cartões (conjunto versão %s): %d a fazer, trava em US$ %.2f (já gastos US$ %.4f)" % (
        versao, len(faltam), LIMITE_DA_MEDICAO_USD, livro.total))
    rodada = Rodada(PlanoDaRodada("rodada", faltam, LIMITE_DA_MEDICAO_USD, SAIDA_PAGA), chave).executar()
    escrever_resumo(SAIDA_PAGA)
    if rodada["parou_na_trava"]:
        print("A trava parou a rodada em US$ %.4f, antes dos 50 Cartões." % rodada["gasto_total_usd"])
