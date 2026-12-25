'use strict';

(function (raiz) {
  const Base = raiz.ComecoDoAnkiEstado;

  const jaTeveAConexao = ({ ligou, jaConectou }) => ligou || jaConectou;

  const esperaOArquivo = (tela, estado) => tela?.momento === 'reabrir' && !jaTeveAConexao(estado);

  const fraseDaEspera = (tela, { semResposta }) => (semResposta ? tela.frase : 'CAN-03.abraOArquivo');

  function telaDe(estado) {
    const tela = Base.telaDe(estado);
    if (!esperaOArquivo(tela, estado)) return tela;
    return { ...tela, frase: fraseDaEspera(tela, estado), apoio: 'CAN-03.seEstavaAberto', arquivo: 'codigo' };
  }

  raiz.ComecoDoAnkiEstado = Object.freeze({ ...Base, telaDe });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
