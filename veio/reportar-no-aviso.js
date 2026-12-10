'use strict';

(function (raiz) {
  const { Veio } = raiz;
  const NO_AVISO = 'veio-botao veio-botao--fantasma relato-no-aviso';
  const NO_FIM_DA_FRASE = 'veio-botao veio-botao--link relato-no-erro';

  let receptor = null;

  const codigoDe = textos => textos.map(texto => raiz.codigoDoTexto?.(texto) ?? null).find(Boolean) ?? null;

  function botaoDeReportar(codigo, { classe = NO_AVISO, documento = document, comIcone = true } = {}) {
    if (!receptor) return null;
    const { rotulo, titulo, aoReportar } = receptor;
    const reportar = Veio.criar('button', classe, null, documento);
    reportar.type = 'button';
    reportar.title = titulo;
    reportar.append(...(comIcone ? [Veio.iconeVeio('relato', documento)] : []), rotulo);
    reportar.addEventListener('click', () => aoReportar({ codigo }));
    return reportar;
  }

  function acrescentarOReportar(aviso, texto, abertura) {
    if (aviso.getAttribute('role') !== 'alert') return;
    const acoes = aviso.querySelector('.veio-aviso__acoes');
    const reportar = botaoDeReportar(codigoDe([texto, abertura]), { documento: aviso.ownerDocument });
    acoes.insertBefore(reportar, acoes.querySelector('.veio-botao-icone'));
  }

  function reportarNoFimDaFrase(linha) {
    const documento = linha.ownerDocument;
    const reportar = botaoDeReportar(codigoDe([linha.textContent.trim()]), { classe: NO_FIM_DA_FRASE, documento, comIcone: false });
    if (!reportar) return linha;
    const frase = Veio.criar('span', 'relato-frase', null, documento);
    frase.append(...[...linha.childNodes].filter(no => no.nodeType === no.TEXT_NODE), ' ', reportar);
    linha.append(frase);
    return linha;
  }

  function reportarNosAvisos(novo) {
    receptor = novo;
    Veio.aoMontarAviso = novo ? acrescentarOReportar : null;
  }

  Object.assign(Veio, { reportarNosAvisos, botaoDeReportar, reportarNoFimDaFrase });
})(globalThis.PerpetualMiner);
