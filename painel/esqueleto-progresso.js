'use strict';

(function (raiz) {
  if (!raiz.PROGRESSO_LIGADO) return;
  const { elemento } = raiz.Veio;

  function no(tag, classe, atributos, ...filhos) {
    const novo = elemento(tag, classe, ...filhos);
    for (const [nome, valor] of Object.entries(atributos)) novo.setAttribute(nome, valor);
    return novo;
  }

  const voz = id => ({ 'data-voz': id });
  const vozAria = id => ({ 'data-voz-aria': id });
  const icone = nome => no('span', '', { 'data-icone': nome });

  function itemDaLateral() {
    return no('a', 'shell-item', { href: '#progresso', 'data-area': 'progresso' },
      icone('picareta'), no('span', 'shell-rotulo', voz('SHL-01.progresso')));
  }

  function opcaoDePeriodo(tipo) {
    return no('label', 'veio-segmentado__opcao', {},
      no('input', '', { type: 'radio', name: 'progresso-tipo', value: tipo }), no('span', '', voz(`PRG-02.${tipo}`)));
  }

  function seta(id, vozDoRotulo, desenho) {
    return no('button', 'veio-botao veio-botao--icone progresso-seta', { id, type: 'button', ...vozAria(vozDoRotulo) }, icone(desenho));
  }

  function controles() {
    return no('div', 'progresso-controles', {},
      no('div', 'veio-segmentado', { role: 'radiogroup', ...vozAria('PRG-02.rotulo') }, ...['semana', 'mes', 'ano'].map(opcaoDePeriodo)),
      no('div', 'progresso-navegacao', {},
        seta('progresso-anterior', 'PRG-02.anterior', 'anterior'),
        seta('progresso-proxima', 'PRG-02.proximo', 'proxima'),
        no('h2', 'progresso-periodo', { id: 'progresso-periodo', 'aria-live': 'polite' })));
  }

  function numeros() {
    return no('div', 'progresso-numeros', { id: 'progresso-numeros' },
      no('div', 'veio-azulejo veio-azulejo--escolhido', {},
        no('span', 'veio-azulejo__legenda', voz('PRG-03.mineradas')),
        no('b', 'veio-azulejo__numero progresso-total', { id: 'progresso-total' }),
        no('p', 'progresso-comparacao', { id: 'progresso-comparacao' })),
      no('div', 'veio-azulejo', { id: 'progresso-antes' },
        no('span', 'veio-azulejo__legenda', { id: 'progresso-antes-legenda' }),
        no('b', 'veio-azulejo__numero progresso-total', { id: 'progresso-antes-total' })));
  }

  function areaDoProgresso() {
    return no('section', 'shell-area progresso', { 'data-area': 'progresso', 'aria-labelledby': 'titulo-progresso', hidden: '' },
      no('header', 'shell-cabecalho', {},
        no('h1', '', { id: 'titulo-progresso', ...voz('PRG-01.titulo') }),
        no('p', 'progresso-historico', { id: 'progresso-historico' })),
      no('div', 'progresso-corpo', { id: 'progresso-corpo', hidden: '' },
        controles(), no('div', 'progresso-mapa', { id: 'progresso-mapa' }), numeros()),
      no('div', 'veio-vazio progresso-vazio', { id: 'progresso-vazio', hidden: '' }));
  }

  document.querySelector('.shell-item[data-area="frases"]').after(itemDaLateral());
  document.querySelector('.shell-conteudo').append(areaDoProgresso());
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
