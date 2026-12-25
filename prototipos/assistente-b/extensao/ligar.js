'use strict';
{
  const LUGAR_DO_AVISO_DE_FRASE_MINERADA = 48;
  const { LegendaDaPagina } = globalThis.PerpetualMiner;
  const lerLegenda = () => {
    const lida = LegendaDaPagina.lerLegenda({ amazon: () => null });
    return lida?.elementos?.[0] ? { texto: lida.texto, elemento: lida.elementos[0] } : null;
  };
  const procurar = setInterval(() => {
    const video = LegendaDaPagina.obterVideoAtivo();
    if (!video) return;
    clearInterval(procurar);
    NaPausa.ligar({ video, lerLegenda, estilo: chrome.runtime.getURL('na-pausa/na-pausa.css'), folga: LUGAR_DO_AVISO_DE_FRASE_MINERADA });
  }, 500);
}
