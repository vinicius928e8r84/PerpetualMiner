import logging
from collections import namedtuple

from .configuracao import NOME_DO_LOGGER
from .custos_por_anotar import CustosDoEnvio, CustosPorAnotar
from .modelo_dos_cartoes import CHAVE, PARADO, PLANO, PROVEDOR, SEM_CHAVE, Pagador, credencial, credencial_da_imagem, quem_paga

TEXTO, CORRECAO, JUIZ, TERMOS, IMAGEM, VOZ, OUVIR = "texto", "correcao", "juiz", "termos", "imagem", "voz", "ouvir"
PELO_PLANO = (TEXTO, CORRECAO, JUIZ, TERMOS)
SO_PELA_CHAVE = (IMAGEM, VOZ, OUVIR)
ETAPAS = PELO_PLANO + SO_PELA_CHAVE


class Situacao(namedtuple("Situacao", "login motivo pela_chave tem_chave")):
    pass


class ErroDaIA(Exception):
    def __init__(self, codigo):
        super().__init__(codigo)
        self.codigo = codigo


MotorNaOpenAI = namedtuple("MotorNaOpenAI", "motor openai_base")
SEM_MOTOR = MotorNaOpenAI(None, None)


def quem_paga_a_etapa(etapa, situacao):
    if etapa in PELO_PLANO:
        return quem_paga(*situacao)
    if etapa in SO_PELA_CHAVE:
        return (CHAVE, None) if situacao.tem_chave else (PARADO, SEM_CHAVE)
    raise ValueError(etapa)


class JuizDaImagem:
    def __init__(self, provedores, plano, presa, logger):
        self._provedores, self._plano, self._presa, self._logger = provedores, plano, presa, logger

    def julgar(self, modelo_da_chave, sistema, conteudo, rotulo):
        p = self._provedores
        if self._plano:
            try:
                texto, uso = p.texto(self._plano, sistema, conteudo, tempo=p.TEMPO_DA_IMAGEM, json=True, repeticoes=p.REPETICOES_DA_IMAGEM)
                return texto, uso, False
            except p.ErroDoProvedor as erro:
                if not (self._presa and p.passageira(erro.codigo, erro.status)):
                    raise
                self._logger.warning("image_judge plan judge failed (%s): the key judge decides keyword=%s", erro.codigo, rotulo)
        texto, uso = self._presa.texto(modelo_da_chave, sistema, conteudo, temperatura=0, json=True, repeticoes=p.REPETICOES_DA_IMAGEM)
        return texto, uso, True


class PedidosDoTexto:
    def __init__(self, motor, cred, custos_do_envio, modelo_da_chave):
        self._provedores, self._custos = motor.provedores, motor.cost_tracker
        self._cred, self._modelo_da_chave = cred, modelo_da_chave
        self._pasta, self._por_anotar = custos_do_envio

    def do_caso(self, etapa, pelo_plano):
        return {
            (CORRECAO, True): self._correcao_pelo_plano,
            (CORRECAO, False): self._correcao_pela_chave,
            (TEXTO, True): self._texto_pelo_plano,
            (TEXTO, False): self._texto_pela_chave,
        }[(etapa, pelo_plano)]

    def _gasto(self, uso):
        return self._custos.TokenUsage.from_usage(self._cred["modelo"], uso)

    def _anotar_o_que_foi_pago(self, registrar, uso, **campos):
        try:
            registrar(self._pasta, self._gasto(uso), **campos)
        except self._custos.CostNotRecorded as erro:
            self._por_anotar.guardar(self._pasta, erro.record)
            logging.getLogger(NOME_DO_LOGGER).warning("O custo de um texto pago não pôde ser anotado (%s); fica guardado para anotar depois", type(erro.__cause__).__name__)

    def _correcao_pelo_plano(self, sistema, mensagem, rotulo):
        texto, uso = self._provedores.texto(self._cred, sistema, mensagem)
        self._custos.record_correction(self._pasta, self._gasto(uso), paid=False)
        return texto

    def _correcao_pela_chave(self, sistema, mensagem, rotulo):
        texto, uso = self._provedores.texto(self._cred, sistema, mensagem, temperatura=0.2)
        self._anotar_o_que_foi_pago(self._custos.record_correction, uso, paid=True)
        return texto

    def _texto_pelo_plano(self, sistema, mensagem, rotulo):
        texto, uso = self._provedores.texto(self._cred, sistema, mensagem)
        gasto = self._custos.TokenUsage.from_usage(self._cred["modelo"], uso)
        self._custos.record_plan_tokens(self._pasta, gasto, self._modelo_da_chave, rotulo)
        return texto

    def _texto_pela_chave(self, sistema, mensagem, rotulo):
        texto, uso = self._provedores.texto(self._cred, sistema, mensagem, temperatura=0.2)
        if uso:
            self._anotar_o_que_foi_pago(self._custos.record_tokens, uso, keyword=rotulo)
        return texto


class IaDosCartoes:
    def __init__(self, conta, modelos, motor=SEM_MOTOR, logger=None):
        self._conta, self._modelos = conta, modelos
        self._motor, self._openai_base = motor
        self._logger = logger or logging.getLogger(NOME_DO_LOGGER)
        self._do_envio = {}
        self.por_anotar = CustosPorAnotar()

    def novo_envio(self):
        self._do_envio = {}

    def da_conta(self, uid):
        vista = IaDosCartoes(self._conta.da_conta(uid), self._modelos, MotorNaOpenAI(self._motor, self._openai_base), self._logger)
        vista._do_envio, vista.por_anotar = self._do_envio, self.por_anotar
        return vista

    def pagador(self, etapa, pela_chave=False):
        return quem_paga_a_etapa(etapa, Situacao(*self._conta.situacao(), pela_chave, self._conta.chave() is not None))

    def para_o_texto(self, pela_chave=False):
        return credencial(self._conta, self._do_envio, self._modelos, pela_chave)

    def pedido_do_texto(self, pagador, config, etapa=TEXTO):
        if etapa not in (TEXTO, CORRECAO):
            raise ValueError(etapa)
        modelo_do_motor = config["openai"].get("chat_model", "gpt-4o")
        cred = self._com_o_endereco(pagador.credencial)
        cred["modelo"] = cred["modelo"] or modelo_do_motor
        pelo_plano = pagador.quem == PLANO
        modelo_da_chave = modelo_do_motor if pelo_plano else cred["modelo"]
        pedidos = PedidosDoTexto(self._motor, cred, CustosDoEnvio(config["paths"]["log_dir"], self.por_anotar), modelo_da_chave)
        return pedidos.do_caso(etapa, pelo_plano)

    def para_os_termos(self, modelo_da_chave):
        quem, motivo = self.pagador(TERMOS)
        if quem == PARADO:
            return Pagador(PARADO, None, motivo)
        if quem == PLANO:
            paga = credencial(self._conta, {}, self._modelos)
            if paga.quem != CHAVE:
                return paga
        return Pagador(CHAVE, {"provedor": PROVEDOR, "segredo": self._conta.chave(), "modelo": modelo_da_chave}, None)

    def ler_os_termos(self, pagador, sistema, mensagem):
        provedores = self._motor.provedores
        try:
            return provedores.texto(self._com_o_endereco(pagador.credencial), sistema, mensagem, json=True, temperatura=0)
        except provedores.ErroDoProvedor as erro:
            raise ErroDaIA(erro.codigo) from None

    def anotar_os_termos(self, pagador, uso, pasta, modelo_da_chave):
        gasto = self._motor.cost_tracker.TokenUsage.from_usage(pagador.credencial["modelo"], uso)
        self._motor.cost_tracker.record_terms(pasta, gasto, modelo_da_chave, paid=pagador.quem == CHAVE)

    def para_a_imagem(self, pela_chave=False):
        plano, chave = credencial_da_imagem(self._conta, self._do_envio, self._modelos, pela_chave)
        presa = self._motor.provedores.PelaChave(chave, self._openai_base) if chave else None
        plano = self._com_o_endereco(plano) if plano else None
        juiz = JuizDaImagem(self._motor.provedores, plano, presa, self._logger) if plano or presa else None
        return juiz, presa

    def _com_o_endereco(self, credencial):
        return dict(credencial, base=self._openai_base)

    def para_a_fala(self):
        return self._conta.chave()

    def guardar_o_gasto(self, pasta, registro):
        self.por_anotar.guardar(pasta, registro)
        self._logger.warning("Um custo não pôde ser anotado (%s); fica guardado para anotar depois", registro["type"])
