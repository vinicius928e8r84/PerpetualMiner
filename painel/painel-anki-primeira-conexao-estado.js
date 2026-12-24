'use strict';

(function (raiz) {
  const LIGADA = 'ligada';
  const DESLIGADA = 'desligada';
  const CONECTANDO = 'conectando';

  const FASE = Object.freeze({ CONFERINDO: 'conferindo', INSTALANDO: 'instalando', PASSO4: 'passo4', PRONTO: 'pronto', ABAS: 'abas' });
  const EVENTO = Object.freeze({ LEU: 'leu', CONEXAO: 'conexao', RESOLVEU: 'resolveu', PRONTO_PASSOU: 'prontoPassou' });

  const fase = (nome, pendente = false) => ({ fase: nome, pendente });
  const inicial = () => fase(FASE.CONFERINDO);
  const COBREM = [FASE.INSTALANDO, FASE.PASSO4, FASE.PRONTO];
  const cobreAsAbas = estado => COBREM.includes(estado.fase);

  const faltaPerguntar = (estado, resolvido) => estado.pendente && !resolvido;
  const aindaNaoRespondeu = ({ situacao, respondeu }) => situacao === CONECTANDO && !respondeu;
  const aindaConferindo = (estado, conexao) => estado.fase === FASE.CONFERINDO && aindaNaoRespondeu(conexao);

  function quandoALigacaoSobe(estado, { naArea, resolvido }) {
    const de = estado.fase;
    if (de === FASE.PASSO4) return resolvido ? fase(naArea ? FASE.PRONTO : FASE.ABAS) : estado;
    if (de === FASE.INSTALANDO && naArea) return resolvido ? fase(FASE.PRONTO) : fase(FASE.PASSO4, true);
    return faltaPerguntar(estado, resolvido) ? fase(FASE.PASSO4, true) : fase(FASE.ABAS);
  }

  function quandoALigacaoNaoSobe(estado, { situacao, jaConectou }) {
    const de = estado.fase;
    if (de === FASE.PASSO4) return situacao === DESLIGADA ? fase(FASE.ABAS, true) : estado;
    if (de === FASE.INSTALANDO) return jaConectou ? fase(FASE.ABAS, estado.pendente) : estado;
    if (!jaConectou) return fase(FASE.INSTALANDO, estado.pendente);
    return de === FASE.ABAS ? estado : fase(FASE.ABAS, estado.pendente);
  }

  function aoMudarAConexao(estado, conexao) {
    if (estado.fase === FASE.PRONTO || aindaConferindo(estado, conexao)) return estado;
    return conexao.situacao === LIGADA ? quandoALigacaoSobe(estado, conexao) : quandoALigacaoNaoSobe(estado, conexao);
  }

  function proximaFase(estado, evento) {
    switch (evento.tipo) {
      case EVENTO.LEU: return fase(estado.fase, evento.pendente === true);
      case EVENTO.CONEXAO: return aoMudarAConexao(estado, evento);
      case EVENTO.RESOLVEU: return estado.fase === FASE.PASSO4 ? fase(FASE.PRONTO) : fase(estado.fase);
      case EVENTO.PRONTO_PASSOU: return estado.fase === FASE.PRONTO ? fase(FASE.ABAS) : estado;
      default: return estado;
    }
  }

  raiz.FaseDaPrimeiraConexao = Object.freeze({ FASE, EVENTO, inicial, proxima: proximaFase, cobreAsAbas });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
