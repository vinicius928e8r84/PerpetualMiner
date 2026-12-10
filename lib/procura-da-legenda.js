'use strict';

(function (raiz) {
  const ESTADO = Object.freeze({ PROCURANDO: 'procurando', ACHOU: 'achou', SEM_FONTE: 'sem-fonte' });
  const JANELA_DO_VIDEO_TOCANDO_MS = 60_000;
  const LEITURA_A_CADA_MS = 3_000;

  function criar({ aoMudar = () => {} } = {}) {
    let estado = ESTADO.PROCURANDO;
    let tocouMs = 0;

    function ir(novo) {
      if (novo === estado) return;
      estado = novo;
      aoMudar(estado);
    }

    function terminarSemFonte() {
      if (estado === ESTADO.PROCURANDO) ir(ESTADO.SEM_FONTE);
    }

    function leu({ achou, tocando, passouMs }) {
      if (achou) return ir(ESTADO.ACHOU);
      if (tocando) tocouMs += passouMs;
      if (tocouMs >= JANELA_DO_VIDEO_TOCANDO_MS) terminarSemFonte();
      return undefined;
    }

    function tentouMinerar({ achou }) {
      if (achou) ir(ESTADO.ACHOU);
      else terminarSemFonte();
    }

    return {
      estado: () => estado,
      semFonte: () => estado === ESTADO.SEM_FONTE,
      precisaLer: () => estado !== ESTADO.ACHOU,
      leu,
      tentouMinerar,
    };
  }

  raiz.ProcuraDaLegenda = Object.freeze({ ESTADO, JANELA_DO_VIDEO_TOCANDO_MS, LEITURA_A_CADA_MS, criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
