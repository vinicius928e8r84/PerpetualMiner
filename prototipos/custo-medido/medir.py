#!/usr/bin/env python3
"""Medição do custo real de 50 Cartões (#1036), pelo Envio de verdade, sem mudar o produto.

Uso (da raiz do repo; `medir.sh` faz o mesmo com o Python que tem o Pillow):

    python prototipos/custo-medido/medir.py            # = tudo: ensaio grátis, ensaio de centavos e a rodada dos 50
    python prototipos/custo-medido/medir.py gratis     # só o ensaio grátis (OpenAI, Openverse e voz de mentira; US$ 0)
    python prototipos/custo-medido/medir.py centavos   # só o ensaio de centavos (2 Frases de reserva, US$ 0,03 a 0,12)
    python prototipos/custo-medido/medir.py rodada     # só a rodada dos 50 Cartões
    python prototipos/custo-medido/medir.py resumo     # refaz o resumo.md com o que já foi medido
    python prototipos/custo-medido/medir.py painel 2.13   # anota o total que o painel Usage da OpenAI mostrou e refaz o resumo

A chave: OPENAI_API_KEY no ~/.config/benchmarks-pm.env (ou o arquivo de PM_BENCHMARKS_ENV). O roteiro lê só essa linha,
não a põe no ambiente, não a grava em lugar nenhum além do cofre da Conexão temporária (apagada no fim) e confere, no fim,
que ela não aparece em nenhum arquivo de saída.

Como roda: monta a Conexão com o Anki como o Anki a monta (`montagem_da_conexao.montar`), com a OpenAI, o Openverse e a
voz do Google de verdade, uma coleção do Anki em memória (nada toca o Anki do dono) e a Nuvem e o login do ChatGPT de
mentira (a chave nunca sai para eles). Cada Frase do conjunto vira um Envio (POST /jobs) com as opções de fábrica do
perfil de teste; o medidor (`medidor.py`) grava cada chamada com o `usage` real e o tempo, e trava o gasto.

A trava: o gasto somado de todas as rodadas pagas (o `saida/paga/gasto.json`) nunca passa de US$ 2,70 antes de uma
chamada sair; o ensaio de centavos tem a sua própria trava de US$ 0,30.
"""
import argparse
import datetime
import json
import os
import shutil
import sys
import tempfile
import urllib.error
import urllib.request
import uuid

PASTA = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(PASTA))
sys.path.insert(0, RAIZ)

from complemento import configuracao  # noqa: E402
from complemento.esperas import Esperas  # noqa: E402
from complemento.montagem_da_conexao import Ambiente, Fronteiras, montar  # noqa: E402
from complemento.servicos_de_fora import ServicosDeFora  # noqa: E402
from complemento.test_colecao_em_memoria import ColecaoEmMemoria  # noqa: E402
from complemento.test_envio import EnvioNoTeste  # noqa: E402

from medidor import LivroDoGasto, Medidor  # noqa: E402
from resumo import CAMBIO, ETAPAS_PAGAS, agora_utc, escrever_resumo, ler_json, ler_jsonl  # noqa: E402

CONJUNTO = os.path.join(RAIZ, "docs", "pesquisas", "conjunto-de-teste", "frases.json")
PERFIL = os.path.join(RAIZ, "docs", "pesquisas", "conjunto-de-teste", "perfil-de-teste.json")
SAIDA = os.path.join(PASTA, "saida")
ARQUIVO_DA_CHAVE = os.environ.get("PM_BENCHMARKS_ENV") or os.path.expanduser("~/.config/benchmarks-pm.env")

TETO_APROVADO_USD = 3.00
LIMITE_DA_RODADA_USD = 2.70
LIMITE_DOS_CENTAVOS_USD = 0.30
FRASES_DOS_CENTAVOS = ("en-33", "ru-21")  # de reserva (medir: false): uma abstrata em inglês (a que mais tende a gerar imagem) e uma concreta em russo (foto real)
FRASES_DO_GRATIS = ("en-31", "en-33", "ru-21")
ESPERA_POR_FRASE = 1200


class Parou(Exception):
    pass


def gravar_json(caminho, dados):
    with open(caminho, "w", encoding="utf-8") as arquivo:
        json.dump(dados, arquivo, ensure_ascii=False, indent=2)


def frases(ids=None, medir=None):
    conjunto = ler_json(CONJUNTO)
    todas = [f for f in conjunto["frases"] if not f.get("retirada")]
    if ids:
        por_id = {f["id"]: f for f in todas}
        return [por_id[i] for i in ids], conjunto["versao"]
    return [f for f in todas if f.get("medir") is medir], conjunto["versao"]


def linha_da_frase(frase):
    """A linha que o painel manda (`lib/txt-de-frases.js` escreverParaOAnki): `Termo : Frase [Contexto: ...]`."""
    contexto = " [Contexto: %s]" % frase["contexto"] if frase.get("contexto") else ""
    return "%s : %s%s" % (frase["termo"], frase["frase"], contexto)


def pedido_da_frase(frase, numero, perfil):
    """O corpo do POST /jobs que o painel monta (`painel/painel-remessa.js` montarOCorpo) com as opções de fábrica."""
    ajustes = perfil["ajustes_de_envio"][frase["idioma"]]
    tts = {"wordTld": ajustes["ttsWordTld"], "phraseTld": ajustes["ttsPhraseTld"]}
    return {
        "jobId": str(uuid.uuid4()), "lang": frase["idioma"], "deckName": ajustes["deckName"], "imageSource": ajustes["imageSource"], "tts": tts,
        "entries": [{"phraseId": 1760000000000 + numero, "line": linha_da_frase(frase)}],
    }


def ler_a_chave():
    if not os.path.exists(ARQUIVO_DA_CHAVE):
        raise SystemExit("Falta %s com a linha OPENAI_API_KEY=... (a chave do projeto da OpenAI que o dono escolheu)." % ARQUIVO_DA_CHAVE)
    if os.stat(ARQUIVO_DA_CHAVE).st_mode & 0o077:
        print("Aviso: %s pode ser lido por outros usuários; o certo é chmod 600." % ARQUIVO_DA_CHAVE)
    with open(ARQUIVO_DA_CHAVE, encoding="utf-8") as arquivo:
        for linha in arquivo:
            nome, _, valor = linha.strip().removeprefix("export ").partition("=")
            if nome.strip() == "OPENAI_API_KEY":
                chave = valor.strip().strip('"').strip("'")
                if chave:
                    return chave
    raise SystemExit("%s não tem OPENAI_API_KEY." % ARQUIVO_DA_CHAVE)


def conferir_a_chave(chave):
    """GET /v1/models: não custa nada e diz se a chave vale antes de gastar."""
    pedido = urllib.request.Request("https://api.openai.com/v1/models", headers={"Authorization": "Bearer " + chave})
    try:
        with urllib.request.urlopen(pedido, timeout=30) as resposta:
            modelos = {m["id"] for m in json.load(resposta).get("data", [])}
    except urllib.error.HTTPError as erro:
        raise SystemExit("A OpenAI recusou a chave (HTTP %s). Nada foi gasto." % erro.code) from None
    except OSError as erro:
        raise SystemExit("Sem acesso à OpenAI (%s). Nada foi gasto." % type(erro).__name__) from None
    config = ler_json(os.path.join(RAIZ, "engine", "config.json"))["openai"]
    faltam = sorted({config["chat_model"], config["image_model"], config["image_judge_model"], "gpt-4o-mini"} - modelos)
    if faltam:
        print("Aviso: a chave não lista %s; as etapas desses modelos podem falhar." % ", ".join(faltam))


def conferir_o_pillow():
    try:
        import PIL  # noqa: F401
    except ImportError:
        raise SystemExit("Falta o Pillow (as fotos do Openverse viram PNG por ele). Rode `bash prototipos/custo-medido/medir.sh`, que prepara o .venv.")


class ConexaoDaMedicao(EnvioNoTeste):
    """A Conexão com o Anki do harness dos testes (pareada, coleção em memória), com os serviços de verdade quando `real`."""

    def __init__(self, pasta, chave, real):
        self._real = real
        super().__init__(pasta, chave=chave, colecao=ColecaoEmMemoria({"baralhos": []}), teto=TETO_APROVADO_USD)

    def _montar(self, como):
        if not self._real:
            return super()._montar(como)
        from complemento.motor.image_utils import AdaptadorDoPillow
        servicos = ServicosDeFora(firestore=self.firestore.base, chatgpt=self.servidor_de_login.base)
        fronteiras = Fronteiras(colecao=como.colecao, item_de_login=self.item, adaptador_de_imagem=AdaptadorDoPillow())
        return montar(Ambiente(self.dados, self.logger, configuracao.VERSAO), servicos, Esperas(), fronteiras)


def fonte_da_imagem(custos):
    pipeline = [c for c in custos if c.get("type") == "image_pipeline"]
    if not pipeline:
        return "sem_registro"
    ultimo = pipeline[-1]
    return {"real": "foto_real", "gerada": "gerada", "skipped": "pulada", "none": "nenhuma"}.get(ultimo.get("final_source"), str(ultimo.get("final_source")))


def rodar(modo, lista, *, chave, real, limite, saida, livro, preparar=None):
    """Um Envio por Frase, na ordem do conjunto; para quando a trava dispara."""
    os.makedirs(os.path.join(saida, "custos"), exist_ok=True)
    gasto_antes = livro.comecar(modo)
    medidor = Medidor(saida, limite, gasto_antes, livro, modo)
    perfil = ler_json(PERFIL)
    inicio = agora_utc()
    pasta = tempfile.mkdtemp(prefix="pm-custo-medido-")
    os.chmod(pasta, 0o700)
    feitas = []
    try:
        with ConexaoDaMedicao(pasta, chave, real) as conexao, medidor.instalado():
            if preparar:
                preparar(conexao)
            for numero, frase in enumerate(lista):
                if medidor.parou or medidor.gasto_total >= limite:
                    medidor.parou = True
                    break
                medidor.frase = frase
                corpo = pedido_da_frase(frase, numero, perfil)
                comeco = datetime.datetime.now(datetime.timezone.utc)
                status, resposta = conexao.criar(corpo)
                if status != 201:
                    raise SystemExit("A Conexão recusou o Envio de %s: %s %s" % (frase["id"], status, resposta))
                estado = conexao.esperar(corpo["jobId"], limite=ESPERA_POR_FRASE)
                segundos = (datetime.datetime.now(datetime.timezone.utc) - comeco).total_seconds()
                medidor.frase = None
                custos_do_envio = os.path.join(pasta, "custos", corpo["jobId"], "costs.jsonl")
                custos = ler_jsonl(custos_do_envio)
                if os.path.exists(custos_do_envio):
                    shutil.copyfile(custos_do_envio, os.path.join(saida, "custos", "%s-%s.jsonl" % (modo, frase["id"])))
                cartao = next(iter(estado["cards"].values()), {})
                registro = {
                    "modo": modo, "frase": frase["id"], "idioma": frase["idioma"], "classe": frase["classe"], "termo": frase["termo"],
                    "envio": estado["status"], "cartao": cartao.get("status"), "erro": cartao.get("error") or estado.get("lastError"),
                    "imagem": fonte_da_imagem(custos), "segundos": round(segundos, 2),
                    "tabela_do_motor_usd": round(sum(float(c.get("cost_usd") or 0) for c in custos if c.get("type") in ("tokens", "image", "voice", "tts")), 6),
                    "notas_gravadas": len(conexao.conexao.colecao.gravadas),
                }
                with open(os.path.join(saida, "cartoes.jsonl"), "a", encoding="utf-8") as arquivo:
                    arquivo.write(json.dumps(registro, ensure_ascii=False) + "\n")
                feitas.append(registro)
                print("  %s %-6s %-9s %-10s imagem=%-11s US$ %.4f no total" % (
                    frase["id"], registro["envio"], registro["cartao"] or "-", registro["erro"] or "", registro["imagem"], medidor.gasto_total))
    finally:
        medidor.fechar()
        shutil.rmtree(pasta, ignore_errors=True)
    rodada = {"modo": modo, "inicio_utc": inicio, "fim_utc": agora_utc(), "frases_pedidas": len(lista), "frases_feitas": len(feitas),
              "parou_na_trava": medidor.parou, "chamadas_bloqueadas": medidor.bloqueadas, "limite_usd": limite,
              "gasto_da_rodada_usd": round(medidor.gasto_aqui, 6), "gasto_total_usd": round(medidor.gasto_total, 6)}
    with open(os.path.join(saida, "rodadas.jsonl"), "a", encoding="utf-8") as arquivo:
        arquivo.write(json.dumps(rodada, ensure_ascii=False) + "\n")
    return rodada, feitas


# ---------------------------------------------------------------- ensaio grátis


def _fotos_de_mentira(conexao):
    conexao.openverse.fotos = {"anvil": ["bigorna-a", "bigorna-b"], "anvil photo": ["bigorna-c"]}


def ensaio_gratis():
    """Tudo de mentira (nenhum pedido sai de 127.0.0.1): prova o caminho inteiro, o medidor, o resumo e a trava."""
    saida = os.path.join(SAIDA, "gratis")
    shutil.rmtree(saida, ignore_errors=True)
    os.makedirs(saida)
    lista, _ = frases(FRASES_DO_GRATIS)
    chave = "sk-proj-ensaio-gratis-0000"

    print("Ensaio grátis 1/2: o caminho inteiro com a OpenAI, o Openverse e a voz de mentira")
    livro = LivroDoGasto(os.path.join(saida, "gasto.json"))
    rodada, feitas = rodar("gratis", lista, chave=chave, real=False, limite=100.0, saida=saida, livro=livro, preparar=_fotos_de_mentira)
    problemas = []
    if [f["envio"] for f in feitas] != ["completed"] * len(lista):
        problemas.append("nem todo Envio terminou: %s" % [(f["frase"], f["envio"], f["erro"]) for f in feitas])
    chamadas = ler_jsonl(os.path.join(saida, "chamadas.jsonl"))
    etapas = {c["etapa"] for c in chamadas}
    for etapa in ("texto", "juiz", "imagem_gerada", "voz_do_google"):
        if etapa not in etapas:
            problemas.append("o medidor não viu a etapa %s" % etapa)
    if {f["imagem"] for f in feitas} - {"foto_real", "gerada", "pulada", "nenhuma"}:
        problemas.append("imagem sem registro: %s" % [(f["frase"], f["imagem"]) for f in feitas])
    fora = [r["url"] for r in ler_jsonl(os.path.join(saida, "rede.jsonl")) if not r["url"].startswith("http://127.0.0.1:")]
    if fora:
        problemas.append("pedido de rede saiu da máquina no ensaio grátis: %s" % fora[:3])

    print("Ensaio grátis 2/2: a trava (limite de US$ 0,001: a primeira chamada passa, nenhuma outra sai)")
    saida_da_trava = os.path.join(saida, "trava")
    livro_da_trava = LivroDoGasto(os.path.join(saida_da_trava, "gasto.json"))
    os.makedirs(saida_da_trava, exist_ok=True)
    trava, feitas_da_trava = rodar("trava", lista, chave=chave, real=False, limite=0.001, saida=saida_da_trava, livro=livro_da_trava)
    chamadas_da_trava = ler_jsonl(os.path.join(saida_da_trava, "chamadas.jsonl"))
    pagas = [c for c in chamadas_da_trava if c["etapa"] in ETAPAS_PAGAS and not c.get("bloqueada")]
    if not trava["parou_na_trava"] or trava["chamadas_bloqueadas"] < 1:
        problemas.append("a trava não disparou: %s" % trava)
    if len(pagas) != 1:
        problemas.append("passou mais de uma chamada paga depois do limite: %s" % [c["etapa"] for c in pagas])
    if len(feitas_da_trava) >= len(lista):
        problemas.append("o roteiro não parou de mandar Frases depois da trava")
    escrever_resumo(saida)
    if problemas:
        raise SystemExit("Ensaio grátis falhou:\n- " + "\n- ".join(problemas))
    print("Ensaio grátis ok: %d Envios, %d chamadas medidas, nenhum pedido saiu da máquina; a trava parou na 1ª chamada (%d bloqueadas)." % (
        len(feitas), len(chamadas), trava["chamadas_bloqueadas"]))


# ---------------------------------------------------------------- rodadas pagas


def _saida_paga():
    saida = os.path.join(SAIDA, "paga")
    os.makedirs(saida, exist_ok=True)
    return saida, LivroDoGasto(os.path.join(saida, "gasto.json"))


def ensaio_de_centavos(chave):
    saida, livro = _saida_paga()
    if livro.dados["por_modo"].get("centavos"):
        print("Ensaio de centavos já feito (US$ %.4f); segue." % livro.dados["por_modo"]["centavos"])
        return
    lista, _ = frases(FRASES_DOS_CENTAVOS)
    limite = min(livro.total + LIMITE_DOS_CENTAVOS_USD, LIMITE_DA_RODADA_USD)
    print("Ensaio de centavos: %s, de verdade (trava em US$ %.2f)" % (", ".join(FRASES_DOS_CENTAVOS), limite))
    rodada, feitas = rodar("centavos", lista, chave=chave, real=True, limite=limite, saida=saida, livro=livro)
    chamadas = [c for c in ler_jsonl(os.path.join(saida, "chamadas.jsonl")) if c["modo"] == "centavos"]
    problemas = []
    if rodada["parou_na_trava"]:
        problemas.append("o ensaio passou de US$ %.2f; a conta da estimativa está errada" % LIMITE_DOS_CENTAVOS_USD)
    if [f["envio"] for f in feitas] != ["completed"] * len(lista):
        problemas.append("Envio que não terminou: %s" % [(f["frase"], f["envio"], f["erro"]) for f in feitas])
    sem_usage = [c["etapa"] for c in chamadas if c["etapa"] in ETAPAS_PAGAS and c["etapa"] != "voz_de_reserva" and not c.get("erro") and not c.get("medido")]
    if sem_usage:
        problemas.append("chamada sem usage real (paga pela conta de segurança): %s" % sem_usage)
    if not any(c["etapa"] == "imagem_gerada" for c in chamadas):
        print("Aviso: o motor não gerou imagem no ensaio; o `usage` da imagem só vai ser visto na rodada (o medidor grava do mesmo jeito).")
    escrever_resumo(saida)
    print("Ensaio de centavos: US$ %.4f (R$ %.2f) em %d chamadas." % (rodada["gasto_da_rodada_usd"], rodada["gasto_da_rodada_usd"] * CAMBIO, len(chamadas)))
    if problemas:
        raise SystemExit("Ensaio de centavos não passou; a rodada não começa:\n- " + "\n- ".join(problemas))


def rodada_dos_50(chave):
    saida, livro = _saida_paga()
    feitas_antes = {c["frase"] for c in ler_jsonl(os.path.join(saida, "cartoes.jsonl")) if c["modo"] == "rodada" and c["envio"] == "completed"}
    lista, versao = frases(medir=True)
    if len(lista) != 50:
        raise SystemExit("O conjunto (versão %s) tem %d Frases com medir: true, e não 50." % (versao, len(lista)))
    faltam = [f for f in lista if f["id"] not in feitas_antes]
    if not faltam:
        print("Rodada dos 50 já feita.")
        return
    print("Rodada dos 50 Cartões (conjunto versão %s): %d a fazer, trava em US$ %.2f (já gastos US$ %.4f)" % (versao, len(faltam), LIMITE_DA_RODADA_USD, livro.total))
    rodada, _ = rodar("rodada", faltam, chave=chave, real=True, limite=LIMITE_DA_RODADA_USD, saida=saida, livro=livro)
    escrever_resumo(saida)
    if rodada["parou_na_trava"]:
        print("A trava parou a rodada em US$ %.4f: o custo real passa da estimativa (isso já é um resultado)." % rodada["gasto_total_usd"])


def conferir_que_a_chave_nao_vazou(chave):
    vazou = []
    for raiz, _, nomes in os.walk(SAIDA):
        for nome in nomes:
            caminho = os.path.join(raiz, nome)
            with open(caminho, "rb") as arquivo:
                if chave.encode("utf-8") in arquivo.read():
                    vazou.append(caminho)
    if vazou:
        raise SystemExit("A CHAVE APARECE EM %s: apague antes de qualquer commit." % vazou)


def anotar_o_painel(usd):
    saida, _ = _saida_paga()
    gravar_json(os.path.join(saida, "painel.json"), {"usd": float(usd), "em": agora_utc()})
    escrever_resumo(saida)
    print("Painel anotado: US$ %.4f. Resumo em %s" % (float(usd), os.path.join(saida, "resumo.md")))


def main(argumentos=None):
    leitor = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    leitor.add_argument("modo", nargs="?", default="tudo", choices=("tudo", "gratis", "centavos", "rodada", "resumo", "painel"))
    leitor.add_argument("usd", nargs="?", type=float, help="o total do painel (modo painel)")
    args = leitor.parse_args(argumentos)
    if args.modo == "gratis":
        return ensaio_gratis()
    if args.modo == "resumo":
        escrever_resumo(_saida_paga()[0])
        return print("Resumo em %s" % os.path.join(SAIDA, "paga", "resumo.md"))
    if args.modo == "painel":
        if args.usd is None:
            raise SystemExit("Uso: medir.py painel <total em US$ que o painel mostrou>")
        return anotar_o_painel(args.usd)
    if args.modo == "tudo":
        ensaio_gratis()
    conferir_o_pillow()
    chave = ler_a_chave()
    conferir_a_chave(chave)
    try:
        if args.modo in ("tudo", "centavos"):
            ensaio_de_centavos(chave)
        if args.modo in ("tudo", "rodada"):
            rodada_dos_50(chave)
    finally:
        conferir_que_a_chave_nao_vazou(chave)
    print("Resumo em %s. Amanhã: confira o painel da OpenAI (passos no fim do resumo)." % os.path.join(SAIDA, "paga", "resumo.md"))


if __name__ == "__main__":
    main()
