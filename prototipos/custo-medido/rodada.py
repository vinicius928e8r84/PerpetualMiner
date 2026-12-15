import os
import shutil
import tempfile
import time
from dataclasses import dataclass
from typing import Callable, Optional

from complemento import configuracao
from complemento.esperas import Esperas
from complemento.montagem_da_conexao import Ambiente, Fronteiras, montar
from complemento.servicos_de_fora import ServicosDeFora
from complemento.test_colecao_em_memoria import ColecaoEmMemoria
from complemento.test_envio import EnvioNoTeste

from conjunto import pedido_da_frase, perfil_de_teste
from imagem_forcada import LINHAS_COM_CUSTO_NA_TABELA, detalhes_do_pipeline, geracao_forcada, tabela_do_motor_por_etapa
from livro_do_gasto import LivroDoGasto
from medidor import Medidor
from registros import acrescentar_linha, agora_utc, ler_jsonl

TETO_DO_MES_DA_CONEXAO_USD = 4.50
ESPERA_POR_FRASE = 1200
FALHAS_DA_IMAGEM = "image_generation_failures.jsonl"
FONTE_DA_IMAGEM = {"real": "foto_real", "gerada": "gerada", "skipped": "pulada", "none": "nenhuma"}


class ConexaoDaMedicao(EnvioNoTeste):
    def __init__(self, pasta, chave, real):
        self._real = real
        super().__init__(pasta, chave=chave, colecao=ColecaoEmMemoria({"baralhos": []}), teto=TETO_DO_MES_DA_CONEXAO_USD)

    def _montar(self, como):
        if not self._real:
            return super()._montar(como)
        from complemento.motor.image_utils import AdaptadorDoPillow
        servicos = ServicosDeFora(firestore=self.firestore.base, chatgpt=self.servidor_de_login.base)
        fronteiras = Fronteiras(colecao=como.colecao, item_de_login=self.item, adaptador_de_imagem=AdaptadorDoPillow())
        return montar(Ambiente(self.dados, self.logger, configuracao.VERSAO), servicos, Esperas(), fronteiras)


@dataclass
class PlanoDaRodada:
    modo: str
    frases: list
    limite_usd: float
    saida: str
    real: bool = True
    preparar: Optional[Callable] = None
    forcar: bool = False


def fonte_da_imagem(custos):
    pipeline = [linha for linha in custos if linha.get("type") == "image_pipeline"]
    if not pipeline:
        return "sem_registro"
    final = pipeline[-1].get("final_source")
    return FONTE_DA_IMAGEM.get(final, str(final))


def custo_pela_tabela_do_motor(custos):
    return round(sum(float(linha.get("cost_usd") or 0) for linha in custos if linha.get("type") in LINHAS_COM_CUSTO_NA_TABELA), 6)


def registro_do_cartao(frase, estado, custos):
    cartao = next(iter(estado["cards"].values()), {})
    return {
        "frase": frase["id"], "idioma": frase["idioma"], "classe": frase["classe"], "termo": frase["termo"],
        "envio": estado["status"], "cartao": cartao.get("status"), "erro": cartao.get("error") or estado.get("lastError"),
        "imagem": fonte_da_imagem(custos), "tabela_do_motor_usd": custo_pela_tabela_do_motor(custos),
        "tabela_do_motor_por_etapa": tabela_do_motor_por_etapa(custos), **detalhes_do_pipeline(custos),
    }


class Rodada:
    def __init__(self, plano, chave):
        os.makedirs(os.path.join(plano.saida, "custos"), exist_ok=True)
        self.plano, self.chave = plano, chave
        self.medidor = Medidor(plano.saida, plano.limite_usd, LivroDoGasto(plano.saida), plano.modo)
        self.perfil = perfil_de_teste()
        self.feitas = []

    def executar(self):
        inicio = agora_utc()
        pasta = tempfile.mkdtemp(prefix="pm-custo-medido-")
        os.chmod(pasta, 0o700)
        try:
            self._mandar_as_frases(pasta)
        finally:
            self.medidor.fechar()
            shutil.rmtree(pasta, ignore_errors=True)
        return self._anotar_a_rodada(inicio)

    def _mandar_as_frases(self, pasta):
        with ConexaoDaMedicao(pasta, self.chave, self.plano.real) as conexao, self.medidor.instalado(), geracao_forcada(self.plano.forcar):
            if self.plano.preparar:
                self.plano.preparar(conexao)
            for numero, frase in enumerate(self.plano.frases):
                if self.medidor.no_limite:
                    self.medidor.parou = True
                    return
                self._mandar_a_frase(conexao, pasta, frase, numero)

    def _mandar_a_frase(self, conexao, pasta, frase, numero):
        self.medidor.frase = frase
        corpo = pedido_da_frase(frase, numero, self.perfil)
        comeco = time.monotonic()
        status, resposta = conexao.criar(corpo)
        if status != 201:
            raise SystemExit("A Conexão recusou o Envio de %s: %s %s" % (frase["id"], status, resposta))
        estado = conexao.esperar(corpo["jobId"], limite=ESPERA_POR_FRASE)
        segundos = round(time.monotonic() - comeco, 2)
        self.medidor.frase = None
        custos = self._guardar_os_custos(pasta, frase, corpo["jobId"])
        registro = dict(registro_do_cartao(frase, estado, custos), modo=self.plano.modo, segundos=segundos)
        acrescentar_linha(os.path.join(self.plano.saida, "cartoes.jsonl"), registro)
        self.feitas.append(registro)
        print("  %s %-9s %-9s %-16s imagem=%-11s %-28s foto=%-4s gerada=%-4s US$ %.4f no total" % (
            frase["id"], registro["envio"], registro["cartao"] or "-", registro["erro"] or "", registro["imagem"], registro["desfecho"],
            registro["nota_da_foto"], registro["nota_da_gerada"], self.medidor.gasto_total))

    def _guardar_os_custos(self, pasta, frase, job_id):
        nome = "%s-%s" % (self.plano.modo, frase["id"])
        for arquivo, final in (("costs.jsonl", ".jsonl"), (FALHAS_DA_IMAGEM, "-falhas-da-imagem.jsonl")):
            do_envio = os.path.join(pasta, "custos", job_id, arquivo)
            if os.path.exists(do_envio):
                shutil.copyfile(do_envio, os.path.join(self.plano.saida, "custos", nome + final))
        return ler_jsonl(os.path.join(pasta, "custos", job_id, "costs.jsonl"))

    def _anotar_a_rodada(self, inicio):
        medidor = self.medidor
        rodada = {
            "modo": self.plano.modo, "inicio_utc": inicio, "fim_utc": agora_utc(), "frases_pedidas": len(self.plano.frases),
            "frases_feitas": len(self.feitas), "parou_na_trava": medidor.parou, "chamadas_bloqueadas": medidor.bloqueadas,
            "limite_usd": medidor.limite, "gasto_da_rodada_usd": round(medidor.gasto_aqui, 6), "gasto_total_usd": round(medidor.gasto_total, 6),
        }
        acrescentar_linha(os.path.join(self.plano.saida, "rodadas.jsonl"), rodada)
        return rodada
