'use strict';

(function (raiz) {
  const Base = raiz.ComecoDoAnkiEstado;

  const jaTeveAConexao = ({ ligou, jaConectou }) => ligou || jaConectou;

  const esperaOArquivo = (tela, estado) => tela?.momento === 'reabrir' && !jaTeveAConexao(estado);

  const fraseDaEspera = (tela, { semResposta }) => (semResposta ? tela.frase : 'CAN-03.abraOArquivo');

  const avisoDeReabrir = ({ sistema }) => (sistema === 'mac' ? 'CAN-03.noMac' : 'CAN-03.seEstavaAberto');

  function telaDe(estado) {
    const tela = Base.telaDe(estado);
    if (!esperaOArquivo(tela, estado)) return tela;
    return { ...tela, frase: fraseDaEspera(tela, estado), apoio: avisoDeReabrir(estado), arquivo: 'codigo' };
  }

  raiz.ComecoDoAnkiEstado = Object.freeze({ ...Base, telaDe });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
