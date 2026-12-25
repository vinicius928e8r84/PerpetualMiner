import dataclasses
import functools
import hashlib
import os
from dataclasses import dataclass

from . import baralhos, voz
from .audio_do_cartao import FRASE_APAGADA
from .correcao_da_criacao import CorrecaoDaCriacao
from .fila_do_envio import ADICIONADO, DUPLICADO, FALHOU, NO_ANKI, TEXTO, Fila, frase_inteira_no_anki, id_do_cartao
from .gravacao_de_json import apagar as _apagar, gravar_json as _gravar_json
from .imagem_do_cartao import ParaOEnvio
from .ia_do_envio import EsperasDaPorta, IaDoEnvio, SemQuemPague
from .limite_do_plano import EsperaDoEnvio, dizer_a_espera
from .login_do_chatgpt import RECUSOU, SAIU
from .motor_do_cartao import Cartao
from .motor_do_envio import configuracao_do_motor, motor_do_complemento
from .nota_a_gravar import FrenteDoCartao, NotaAGravar
from .paradas_do_envio import Apagado, Interrompido  # noqa: F401
from .tipo_do_envio import TipoDoEnvio
from .pedido_do_envio import ETIQUETA_DE_TESTE, id_que_serve_de_caminho, id_valido, ids_unicos, impressao, visao_do_pedido

from . import estado_do_envio
from .estado_do_envio import COMPLETED, FAILED, FIM, PARTIAL, QUEUED, RUNNING

SEM_CHAVE = "openai_key_missing"
SEM_TIPO_DE_NOTA = "note_type_missing"
FALHA_AO_GRAVAR = "anki_write_failed"
PARA_O_ENVIO = ("openai_key_rejected", "openai_no_credit", SAIU, "chatgpt_not_eligible", RECUSOU)


def guid_do_cartao(job_id, cartao):
    return "pm" + hashlib.sha1(("%s\x1f%s" % (job_id, cartao)).encode("utf-8")).hexdigest()[:20]


def resolver(pedido, estado):
    por_frase = _status_por_frase(estado)
    no_anki, falharam, duplicadas = [], [], []
    for frase in ids_unicos(entrada.get("phraseId") for entrada in pedido.get("entries", [])):
        status_dos_cartoes = por_frase.get(frase, ())
        if not frase_inteira_no_anki(status_dos_cartoes):
            falharam.append(frase)
            continue
        no_anki.append(frase)
        if all(status == DUPLICADO for status in status_dos_cartoes):
            duplicadas.append(frase)
    return _status_do_fim(no_anki, falharam), no_anki, falharam, duplicadas


def _status_por_frase(estado):
    por_frase = {}
    for cartao in estado.get("cards", {}).values():
        por_frase.setdefault(cartao["phraseId"], []).append(cartao["status"])
    return por_frase


def _status_da_parada(no_anki):
    return PARTIAL if no_anki else FAILED


def _status_do_fim(no_anki, falharam):
    if no_anki and not falharam:
        return COMPLETED
    return _status_da_parada(no_anki)


def _contar_o_progresso(estado):
    cartoes = estado["cards"].values()
    estado["progress"] = {"done": sum(1 for cartao in cartoes if cartao["status"] in NO_ANKI), "total": len(cartoes)}


@dataclass(frozen=True)
class Desfecho:
    status: str
    no_anki: list
    falharam: list
    duplicadas: list
    erro_que_conta: object


def _primeiro_erro_de_cartao(estado):
    return next((c["error"] for c in estado["cards"].values() if c["status"] == FALHOU and c["error"]), None)


def _erro_que_conta(pedido, erro, estado, falharam):
    return erro or _primeiro_erro_de_cartao(estado) or estado_do_envio.sem_cartao(pedido, falharam)


def _decidir_o_desfecho(pedido, erro, estado):
    status, no_anki, falharam, duplicadas = resolver(pedido, estado)
    if erro:
        status = _status_da_parada(no_anki)
    sem_erro = status == COMPLETED
    return Desfecho(status, no_anki, falharam, duplicadas, None if sem_erro else _erro_que_conta(pedido, erro, estado, falharam))


def _gravar_o_desfecho(estado, desfecho):
    estado_do_envio.terminar(
        estado, desfecho.status, successfulPhraseIds=desfecho.no_anki, failedPhraseIds=desfecho.falharam,
        duplicatePhraseIds=desfecho.duplicadas, lastError=desfecho.erro_que_conta,
    )


def _terminar_o_estado(pedido, erro, estado):
    if estado.get("wiped"):
        return
    _gravar_o_desfecho(estado, _decidir_o_desfecho(pedido, erro, estado))


@dataclass(frozen=True)
class EnvioEmAndamento:
    job_id: str
    pedido: dict
    config: dict
    ia: IaDoEnvio
    tipo: TipoDoEnvio = None

    def cartao(self, cartao_id, guid, linha):
        return Cartao(cartao_id, guid, linha, self.pedido, self.config, self.job_id)


class Trabalho:
    def __init__(self, pecas, motor_do_cartao):
        esperas = pecas.esperas
        self.fila, self.ia = pecas.fila, pecas.ia
        self.logger = self.fila.logger
        self.correcao = CorrecaoDaCriacao(self.fila, pecas.colecao, self.fila.motor, self.logger)
        self.da_porta = EsperasDaPorta(esperas.teto, do_teto=esperas.do_teto, do_plano=esperas.do_plano)
        self.motor = self.fila.motor
        self.colecao = pecas.colecao
        self.parar = esperas.parar
        self.espera_do_anki = esperas.do_anki
        self.motor_do_cartao = motor_do_cartao

    def _dormir(self, segundos):
        if self.parar.wait(segundos):
            raise Interrompido()

    def _etapa(self, job_id, etapa, progress=None, concluida=False):
        def mudanca(estado):
            estado["stage"] = etapa
            if progress is not None:
                estado["progress"] = progress
            if concluida and etapa not in estado["completedStages"]:
                estado["completedStages"].append(etapa)

        return self.fila.mudar(job_id, mudanca)

    def _com_a_colecao(self, job_id, leitura):
        esperando_desde = None
        while True:
            try:
                resultado = leitura()
            except baralhos.ColecaoIndisponivel as motivo:
                if esperando_desde is None:
                    esperando_desde = self._comecar_a_esperar_o_anki(job_id, motivo)
                self._esperar_o_anki(job_id, motivo)
                continue
            if esperando_desde is not None:
                dizer_a_espera(self.fila, job_id, None)
            if esperando_desde not in (None, QUEUED, "wait_anki"):
                self._etapa(job_id, esperando_desde)
            return resultado

    def _comecar_a_esperar_o_anki(self, job_id, motivo):
        etapa = self.fila.estado(job_id).get("stage")
        self.logger.info("Envio %s: esperando o Anki (%s)", job_id, motivo)
        self._etapa(job_id, "wait_anki")
        return etapa

    def _esperar_o_anki(self, job_id, motivo):
        dizer_a_espera(self.fila, job_id, baralhos.espera_pelo_perfil(motivo))
        if str(motivo) == "collection_not_open":
            self._entrar_no_perfil(job_id)
        self._dormir(self.espera_do_anki)
        if self.fila.estado(job_id).get("wiped"):
            raise Apagado()

    def _entrar_no_perfil(self, job_id):
        try:
            if self.colecao.entrar_no_perfil_fixo():
                self.logger.info("Envio %s: o Anki estava sem perfil aberto; a Conexão abriu o perfil marcado", job_id)
        except Exception as erro:
            self.logger.warning("Envio %s: não deu para abrir o perfil marcado (%s)", job_id, type(erro).__name__)

    def _cartao(self, job_id, cartao_id, **mudanca):
        self.fila.mudar(job_id, lambda estado: estado["cards"][cartao_id].update(mudanca))

    def _terminar(self, job_id, pedido, erro=None):
        estado = self.fila.mudar(job_id, functools.partial(_terminar_o_estado, pedido, erro))
        self.logger.info("Envio %s: %s (%s)", job_id, estado["status"], estado["lastError"] or "sem erro")

    def fazer(self, job_id):
        self.ia.novo_envio()
        pedido = self.fila.pedido(job_id)
        if self.fila.estado_ou_refazer(job_id).get("wiped"):
            return
        config = configuracao_do_motor(self.motor, self.fila, pedido)
        ia = IaDoEnvio(self.ia.da_conta(pedido.get("conta", "")), EsperaDoEnvio(self.fila, job_id, self.parar), self.logger, self.da_porta)
        try:
            self._os_cartoes(EnvioEmAndamento(job_id, pedido, config, ia))
        except Apagado:
            self.logger.info("Envio %s: parou, as Frases foram apagadas", job_id)

    def _os_cartoes(self, envio):
        envio = self._com_o_tipo(envio)
        if envio is not None:
            self._fechar(envio, self._cada_cartao(envio))

    def _com_o_tipo(self, envio):
        job_id = envio.job_id
        tipo = TipoDoEnvio.conferir(self.colecao, envio.pedido, lambda leitura: self._com_a_colecao(job_id, leitura))
        if tipo.serve:
            return dataclasses.replace(envio, tipo=tipo)
        return self._parar_sem_o_tipo(envio, tipo)

    def _parar_sem_o_tipo(self, envio, tipo):
        self.logger.warning("Envio %s: o tipo de nota %r não tem os campos do Cartão", envio.job_id, tipo.nome)
        self._terminar(envio.job_id, envio.pedido, SEM_TIPO_DE_NOTA)

    def _os_que_faltam(self, job_id):
        for cartao_id in list(self.fila.estado(job_id)["cards"]):
            estado = self.fila.estado(job_id)
            if estado.get("wiped"):
                raise Apagado()
            cartao = estado["cards"][cartao_id]
            if cartao["status"] in NO_ANKI:
                self.fila.cartao_chegou(job_id, cartao_id)
                continue
            self.fila.mudar(job_id, _contar_o_progresso)
            yield cartao_id, cartao

    def _cada_cartao(self, envio):
        parada = None
        for cartao_id, cartao in self._os_que_faltam(envio.job_id):
            self._etapa(envio.job_id, "generate_cards")
            parada = self._um_cartao(envio, cartao_id, cartao, parada) or parada
        return parada

    def _fechar(self, envio, parada):
        job_id = envio.job_id
        self.correcao.corrigir(envio, parada)
        self._etapa(job_id, "send_to_anki", concluida=True)
        self._terminar(job_id, envio.pedido, parada)

    def _ja_estava_no_anki(self, job_id, cartao_id, guid):
        if guid not in self._com_a_colecao(job_id, lambda: self.colecao.guids_existentes([guid])):
            return False
        self._cartao(job_id, cartao_id, status=ADICIONADO, error=None, guid=guid)
        self.fila.cartao_chegou(job_id, cartao_id)
        return True

    def _um_cartao(self, envio, cartao_id, cartao, parada):
        job_id = envio.job_id
        guid = guid_do_cartao(job_id, cartao_id)
        if self._ja_estava_no_anki(job_id, cartao_id, guid):
            return None
        tem_o_texto, codigo = self._ter_o_texto(envio, cartao_id, cartao, parada)
        if not tem_o_texto:
            return codigo
        return self._ate_a_parada(job_id, cartao_id, lambda: self._gravar_a_nota(envio, cartao_id, guid))

    def _ter_o_texto(self, envio, cartao_id, cartao, parada):
        envio.ia.conferir_o_teto()
        if os.path.exists(self.fila.arquivo_do_texto(envio.job_id, cartao_id)):
            return True, None
        if parada:
            return False, None
        return self._escrever_o_texto(envio, cartao_id, cartao["phraseId"], guid_do_cartao(envio.job_id, cartao_id))

    def _ate_a_parada(self, job_id, cartao_id, passo):
        try:
            passo()
        except ParaOEnvio as parada:
            self._cartao(job_id, cartao_id, status=FALHOU, error=parada.codigo)
            return parada.codigo
        return None

    def _escrever_o_texto(self, envio, cartao_id, frase, guid):
        job_id = envio.job_id
        linha = self.fila.linha_do_cartao(job_id, frase)
        if linha is None:
            self._cartao(job_id, cartao_id, status=FALHOU, error=FRASE_APAGADA)
            return False, None
        try:
            falha = self.motor_do_cartao.escrever(envio.cartao(cartao_id, guid, linha), envio.ia)
        except SemQuemPague as parado:
            if parado.codigo in PARA_O_ENVIO + (SEM_CHAVE,):
                return False, parado.codigo
            self._cartao(job_id, cartao_id, status=FALHOU, error=parado.codigo)
            return False, None
        if self.fila.estado(job_id).get("wiped"):
            with self.fila.tranca:
                _apagar(self.fila.arquivo_do_texto(job_id, cartao_id))
            return False, None
        dizer_a_espera(self.fila, job_id, None)
        if falha:
            self.logger.warning("Envio %s: o texto do Cartão %s não veio (%s)", job_id, cartao_id, falha)
            self._cartao(job_id, cartao_id, status=FALHOU, error=falha)
            return False, (falha if falha in PARA_O_ENVIO else None)
        self._cartao(job_id, cartao_id, status=TEXTO, error=None)
        return True, None

    def _gravar_a_nota(self, envio, cartao_id, guid):
        montada = self._montar_a_nota(envio, cartao_id, guid)
        if montada is not None:
            self._enviar_a_nota(envio, cartao_id, guid, montada)

    def _ao_montar(self, job_id, cartao_id, etapa):
        self._etapa(job_id, etapa)

    def _montar_a_nota(self, envio, cartao_id, guid):
        job_id = envio.job_id
        with open(self.fila.arquivo_do_texto(job_id, cartao_id), encoding="utf-8") as texto:
            conteudo = texto.read()
        linha = self.fila.linha_do_cartao(job_id, int(cartao_id.rsplit("-", 1)[0]))
        if linha is None:
            return self._cartao(job_id, cartao_id, status=FALHOU, error=FRASE_APAGADA)
        try:
            montada = self.motor_do_cartao.montar(envio.cartao(cartao_id, guid, linha), conteudo, envio.ia, lambda etapa: self._ao_montar(job_id, cartao_id, etapa))
        except voz.ErroDaVoz as erro:
            return self._cartao(job_id, cartao_id, status=FALHOU, error=erro.codigo)
        if self.fila.estado(job_id).get("wiped"):
            raise Apagado()
        return montada

    def _enviar_a_nota(self, envio, cartao_id, guid, montada):
        job_id, pedido = envio.job_id, envio.pedido
        nota, arquivos = montada
        send_to_anki = self.motor.send_to_anki
        lang, baralho = pedido["lang"], pedido["deckName"]
        frentes = (nota["campo_da_frente"],) + self.motor.estilos.nomes_da_frente_de_antes()
        nome, frentes, nota = envio.tipo.nota_no_tipo(frentes, nota)
        self._etapa(job_id, "send_to_anki")
        etiquetas = nota["etiquetas"] + [ETIQUETA_DE_TESTE] * bool(pedido.get("teste"))
        a_gravar = NotaAGravar(baralho, nome, nota["campos"], etiquetas, guid, arquivos)
        frente = FrenteDoCartao(frentes, nota["frente_normalizada"], lambda valor: send_to_anki.normalize_front(valor, lang), lang)
        try:
            resultado = self._com_a_colecao(job_id, lambda: self.colecao.gravar_cartao(a_gravar, frente))
        except baralhos.TipoDeNotaAusente:
            return self._cartao(job_id, cartao_id, status=FALHOU, error=SEM_TIPO_DE_NOTA)
        except (Interrompido, Apagado):
            raise
        except Exception as erro:
            self.logger.error("Envio %s: o Anki não gravou o Cartão %s (%s)", job_id, cartao_id, type(erro).__name__)
            return self._cartao(job_id, cartao_id, status=FALHOU, error=FALHA_AO_GRAVAR)
        self._cartao(job_id, cartao_id, status=resultado, error=None, **({"guid": guid} if resultado == ADICIONADO else {}))
        self.fila.cartao_chegou(job_id, cartao_id)
