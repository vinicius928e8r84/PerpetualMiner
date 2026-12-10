'use strict';

(function (raiz) {
  const { Veio } = raiz;
  const NO_AVISO = 'veio-botao veio-botao--fantasma relato-no-aviso';

  let receptor = null;

  const codigoDe = textos => textos.map(texto => raiz.codigoDoTexto?.(texto) ?? null).find(Boolean) ?? null;

  function botaoDeReportar(codigo, { classe = NO_AVISO, documento = document } = {}) {
    if (!receptor) return null;
    const { rotulo, titulo, aoReportar } = receptor;
    const reportar = Veio.criar('button', classe, null, documento);
    reportar.type = 'button';
    reportar.title = titulo;
    reportar.append(Veio.iconeVeio('relato', documento), rotulo);
    reportar.addEventListener('click', () => aoReportar({ codigo }));
    return reportar;
  }

  function acrescentarOReportar(aviso, texto, abertura) {
    if (aviso.getAttribute('role') !== 'alert') return;
    const acoes = aviso.querySelector('.veio-aviso__acoes');
    const reportar = botaoDeReportar(codigoDe([texto, abertura]), { documento: aviso.ownerDocument });
    acoes.insertBefore(reportar, acoes.querySelector('.veio-botao-icone'));
  }

  function reportarNosAvisos(novo) {
    receptor = novo;
    Veio.aoMontarAviso = novo ? acrescentarOReportar : null;
  }

  Object.assign(Veio, { reportarNosAvisos, botaoDeReportar });
})(globalThis.PerpetualMiner);
