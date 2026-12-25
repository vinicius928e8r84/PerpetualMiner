'use strict';

(function (raiz) {
  const PAUSA_DAS_RECUSAS_MS = 15 * 60 * 1000;
  const DEPOIS_DE_INSTALAR = Object.freeze({ mac: 'CAN-01.noMac', windows: 'CAN-01.noWindows', outro: 'ONB-18.depois' });

  const MOMENTOS = Object.freeze({
    baixar: () => ({ frase: 'CAN-01.comeco', botoes: ['baixarOAnki', 'jaTenho'] }),
    abrir: ({ sistema }) => ({ frase: DEPOIS_DE_INSTALAR[sistema], botoes: ['jaAbri'] }),
    arquivo: () => ({ frase: 'CAN-01.arquivo', arquivo: 'completo' }),
    reabrir: ({ semResposta }) => (semResposta
      ? { frase: 'CAN-02.naoAchei', apoio: 'CAN-01.reabrir', arquivo: 'codigo' }
      : { frase: 'CAN-01.reabrir' }),
    conectar: () => ({ frase: 'CAN-01.achei', peca: true }),
    pronto: () => ({ frase: 'CAN-01.conectado', apoio: 'CAN-01.deixeAberto' }),
    outroPrograma: () => ({ frase: 'CAN-02.outroPrograma', botoes: ['tentar'] }),
    antiga: ({ passo }) => ({ frase: 'CAN-02.antiga', apoio: passo === 'reabrir' ? 'CAN-01.reabrir' : null, arquivo: 'link' }),
  });

  const MOMENTO_DO_PAREAMENTO = Object.freeze({ pareada: 'pronto', nao_confirmada: 'outroPrograma', antiga: 'antiga' });

  const PASSOS_DO_CLIQUE = Object.freeze({
    baixarOAnki: 'abrir', jaTenho: 'arquivo', jaAbri: 'arquivo', baixouOArquivo: 'reabrir',
  });

  const DA_PECA = Object.freeze({ botao: null, substituiAPeca: false, pausaMs: 0 });
  const FALHAS = Object.freeze({
    'codigo-errado': { ...DA_PECA, texto: 'BRG-52.errado' },
    'codigo-vencido': { ...DA_PECA, texto: 'BRG-52.venceu' },
    'sem-confirmacao': { ...DA_PECA, texto: 'BRG-52.naoConfirmou' },
    recusado: { ...DA_PECA, texto: 'CAN-02.recusado', botao: 'BRG-52.botao', substituiAPeca: true },
    'pedido-vencido': { ...DA_PECA, texto: 'CAN-02.pedidoVencido', botao: 'CAN-02.conectarDeNovo', substituiAPeca: true },
    pausa: { ...DA_PECA, texto: 'CAN-02.pausa', substituiAPeca: true, pausaMs: PAUSA_DAS_RECUSAS_MS },
  });

  function sistemaDe(plataforma) {
    if (/mac/i.test(plataforma)) return 'mac';
    return /win/i.test(plataforma) ? 'windows' : 'outro';
  }

  function momentoDe({ situacao, pareamento, ligou, jaConectou, passo }) {
    if (situacao === 'ligada') return MOMENTO_DO_PAREAMENTO[pareamento] ?? 'conectar';
    return ligou || jaConectou ? 'reabrir' : passo;
  }

  function telaDe(estado) {
    if (estado.situacao === 'conectando') return null;
    const momento = momentoDe(estado);
    return { momento, apoio: null, botoes: [], arquivo: null, peca: false, ...MOMENTOS[momento](estado) };
  }

  const depoisDe = (passo, acao) => PASSOS_DO_CLIQUE[acao] ?? passo;

  function falhaDe(motivo, dados = {}) {
    const falha = Object.hasOwn(FALHAS, motivo) ? FALHAS[motivo] : FALHAS['sem-confirmacao'];
    return { ...falha, valores: { n: dados.restam } };
  }

  raiz.ComecoDoAnkiEstado = Object.freeze({ sistemaDe, telaDe, depoisDe, falhaDe });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
