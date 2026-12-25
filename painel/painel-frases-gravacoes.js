'use strict';

(function (raiz) {
  function semAtingirQuemGravou(aplicar) {
    try {
      aplicar();
    } catch (erro) {
      reportError(erro);
    }
  }

  function acompanhar(historico) {
    let emAndamento = 0;
    let avisoSegurado = null;

    function terminouUma() {
      emAndamento -= 1;
      if (emAndamento > 0 || !avisoSegurado) return;
      const aplicar = avisoSegurado;
      avisoSegurado = null;
      semAtingirQuemGravou(aplicar);
    }

    const acompanhada = operacao => (...args) => {
      emAndamento += 1;
      return historico[operacao](...args).finally(terminouUma);
    };

    return {
      historico: {
        apagar: acompanhada('apagar'),
        editar: acompanhada('editar'),
        editarVarias: acompanhada('editarVarias'),
        marcarEnviadas: acompanhada('marcarEnviadas'),
      },
      quandoTerminarem(aplicar) {
        if (emAndamento > 0) avisoSegurado = aplicar;
        else aplicar();
      },
    };
  }

  raiz.GravacoesDasFrases = { acompanhar };
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
