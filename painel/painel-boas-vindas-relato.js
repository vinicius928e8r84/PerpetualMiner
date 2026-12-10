'use strict';

(function (raiz) {
  const { textoDaVoz, codigoDoTexto, Veio, BoasVindas, RelatoDoPainel } = raiz;
  const { elemento } = Veio;

  const NA_TELA = '[role="alert"], [aria-busy="true"], [data-estado="enviando"]';

  const visivel = no => no.getClientRects().length > 0 && no.textContent.trim() !== '';

  function semOReportar(no) {
    const copia = no.cloneNode(true);
    copia.querySelectorAll('.relato-no-erro, .relato-no-aviso').forEach(reportar => reportar.remove());
    return copia;
  }

  function codigoNo(no) {
    const limpo = semOReportar(no);
    for (const parte of [limpo, ...limpo.querySelectorAll('*')]) {
      const codigo = codigoDoTexto(parte.textContent.trim());
      if (codigo) return codigo;
    }
    return null;
  }

  function estadoDoPasso(corpo) {
    const avisos = [...(corpo?.querySelectorAll(NA_TELA) ?? [])].filter(visivel);
    const falha = avisos.find(no => no.getAttribute('role') === 'alert');
    const aviso = falha ?? avisos[0];
    if (!aviso) return { estadoDoPasso: null, codigo: null };
    return { estadoDoPasso: falha ? 'falhou' : 'esperando', codigo: codigoNo(aviso) };
  }

  function doPassoNaTela() {
    const { numero, corpo } = BoasVindas.telaDaFrente();
    return { tela: `boas-vindas/passo-${numero}`, doPasso: estadoDoPasso(corpo) };
  }

  const naFrente = () => !document.getElementById('boas-vindas').hidden;

  function abrir() {
    RelatoDoPainel.abrir(doPassoNaTela());
  }

  function montarOItem() {
    const rotulo = elemento('span', 'relato-rotulo',
      elemento('span', 'relato-rotulo__nome', textoDaVoz('REL-01.nome')),
      elemento('span', 'relato-rotulo__apoio', textoDaVoz('ONB-03.relato')));
    const item = elemento('button', 'bv-lista__item relato-fixo', Veio.iconeVeio('relato'), rotulo);
    item.type = 'button';
    item.title = textoDaVoz('REL-01.nome');
    item.addEventListener('click', abrir);
    document.getElementById('bv-lista').append(item);
  }

  RelatoDoPainel.usarATelaDaFrente(() => (naFrente() ? doPassoNaTela() : null));
  document.addEventListener('DOMContentLoaded', montarOItem);
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
