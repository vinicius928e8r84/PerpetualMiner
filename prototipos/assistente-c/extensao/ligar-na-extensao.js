'use strict';

(() => {
  const { LegendaDaPagina } = globalThis.PerpetualMiner;
  const FALAS_DO_EXEMPLO = new Set(globalThis.RESPOSTAS_DE_EXEMPLO.falas.map(([, , texto]) => texto));
  const NA_MAQUINA = ['127.0.0.1', 'localhost'].includes(location.hostname);

  const lerLegenda = () => {
    const texto = LegendaDaPagina.normalizarTexto(LegendaDaPagina.lerLegenda({ amazon: () => null })?.texto);
    return FALAS_DO_EXEMPLO.has(texto) ? texto : '';
  };

  let ligado = null;
  setInterval(() => {
    const video = LegendaDaPagina.obterVideoAtivo();
    if (!video || video === ligado) return;
    ligado = video;
    globalThis.FimDoVideo.ligar({ video, lerLegenda, servidor: NA_MAQUINA ? '' : null });
  }, 1000);
})();
