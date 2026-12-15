'use strict';

// PROTÓTIPO DESCARTÁVEL (#1055). O que as três variantes dividem: o shell do Painel,
// a barra que alterna as variantes e a lista dos números da retrospectiva.
// O layout de cada variante fica na pasta dela, de propósito.

(function (raiz) {
  const { iconeVeio, mostrarToastDeSucesso } = globalThis.PerpetualMiner.Veio;
  const d = raiz.dados;

  const ausente = valor => valor == null || valor === false;
  const ESCREVER_NO_NO = {
    class(no, valor) { no.className = valor; },
    text(no, valor) { no.textContent = valor; },
    on(no, ouvintes) { Object.entries(ouvintes).forEach(([evento, fn]) => no.addEventListener(evento, fn)); },
  };
  function porNoAtributo(no, valor, nome) {
    no.setAttribute(nome, valor === true ? '' : valor);
  }

  function h(tag, props, ...filhos) {
    const no = document.createElement(tag);
    for (const [nome, valor] of Object.entries(props || {})) {
      if (!ausente(valor)) (ESCREVER_NO_NO[nome] || porNoAtributo)(no, valor, nome);
    }
    no.append(...filhos.flat().filter(filho => !ausente(filho)));
    return no;
  }

  const icone = nome => iconeVeio(nome);
  const toast = texto => mostrarToastDeSucesso(texto);
  const foraDoPrototipo = () => toast('Esta parte fica fora do protótipo.');

  function botao(classe, rotulo, aoClicar, { icone: desenho, depois } = {}) {
    return h('button', { class: `veio-botao ${classe}`, type: 'button', on: { click: aoClicar } },
      desenho && !depois ? icone(desenho) : null, rotulo, desenho && depois ? icone(desenho) : null);
  }

  function botaoIcone(desenho, rotulo, aoClicar) {
    return h('button', { class: 'veio-botao-icone', type: 'button', 'aria-label': rotulo, title: rotulo, on: { click: aoClicar } }, icone(desenho));
  }

  function itemDoShell({ area, rotulo, desenho, atual, extra, aoClicar }) {
    return h('a', {
      class: 'shell-item', href: `#${area}`, 'data-area': area, 'aria-current': atual ? 'page' : null,
      on: { click: (e) => { e.preventDefault(); (aoClicar || foraDoPrototipo)(); } },
    }, icone(desenho), h('span', { class: 'shell-rotulo', text: rotulo }), extra);
  }

  function montarShell({ atual = 'frases', progresso = false, aoIr = {} } = {}) {
    const conteudo = h('main', { class: 'shell-conteudo' });
    const topo = h('div', { class: 'shell-topo' },
      itemDoShell({
        area: 'frases', rotulo: 'Frases', desenho: 'frases', atual: atual === 'frases', aoClicar: aoIr.frases || (() => {}),
        extra: h('span', { class: 'shell-contador', text: d.num(d.ano().frases) }),
      }),
      progresso ? itemDoShell({ area: 'progresso', rotulo: 'Progresso', desenho: 'picareta', atual: atual === 'progresso', aoClicar: aoIr.progresso || (() => {}) }) : null,
      itemDoShell({
        area: 'anki', rotulo: 'Conexão com o Anki', desenho: 'anki',
        extra: h('span', { class: 'shell-ponto', 'data-estado': 'ligada' }),
      }));
    const pe = h('div', { class: 'shell-pe' },
      itemDoShell({ area: 'configuracoes', rotulo: 'Configurações', desenho: 'configuracoes' }),
      itemDoShell({ area: 'relato', rotulo: 'Reportar bug', desenho: 'relato' }),
      h('a', { class: 'shell-chip', href: '#conta', on: { click: (e) => { e.preventDefault(); foraDoPrototipo(); } } },
        h('span', { class: 'shell-avatar', text: 'PT' }),
        h('span', { class: 'shell-chip__quem shell-rotulo' },
          h('span', { class: 'shell-chip__nome', text: d.perfil.nome }),
          h('span', { class: 'shell-chip__estado', text: d.perfil.estado }))));
    const lateral = h('aside', { class: 'shell-lateral' },
      h('div', { class: 'shell-marca' },
        h('img', { class: 'veio-marca', width: 30, height: 30, alt: 'PerpetualMiner' }),
        h('span', { class: 'veio-nome shell-rotulo' }, 'Perpetual', h('b', { text: 'Miner' }), h('span', { class: 'veio-cursor' }))),
      h('nav', { class: 'shell-nav', 'aria-label': 'Áreas do Painel' }, topo, pe));
    const shell = h('div', { class: 'shell' }, lateral, conteudo);
    document.body.prepend(shell);
    return { shell, conteudo, lateral };
  }

  const pct = (parte, todo) => (todo ? Math.round((parte / todo) * 100) : 0);

  // Os números da retrospectiva que o dono marcou na Q5 do grilling #1054, na mesma ordem em todas as variantes.
  function numeros(s, { fecho = 'hoje' } = {}) {
    const porIdioma = par => `Inglês ${d.num(par.en)} · Russo ${d.num(par.ru)}`;
    return [
      { chave: 'maduras', curto: 'palavras Maduras', rotulo: `palavras Maduras ${fecho}`.trim(), valor: d.num(s.maduras), titulo: 'palavras Maduras', nota: porIdioma(s.madurasPorIdioma) },
      { chave: 'amadureceram', curto: 'amadureceram', rotulo: 'amadureceram no período', valor: d.num(s.amadureceram), titulo: 'palavras amadureceram', nota: porIdioma(s.amadureceramPorIdioma) },
      { chave: 'termos', curto: 'Termos novos', rotulo: 'Termos novos', valor: d.num(s.termos), titulo: 'Termos novos', nota: `em ${d.num(s.diasMinerando)} dias minerando` },
      { chave: 'cartoes', curto: 'Cartões no Anki', rotulo: 'Cartões que chegaram ao Anki', valor: d.num(s.cartoes), titulo: 'Cartões no Anki', nota: porIdioma(s.cartoesPorIdioma) },
      { chave: 'estudo', curto: 'dias de estudo', rotulo: 'dias de estudo', valor: d.num(s.diasDeEstudo), titulo: 'dias de estudo', nota: `${d.num(s.revisoes)} revisões` },
      { chave: 'sequencia', curto: 'dias seguidos', rotulo: 'maior sequência', valor: d.num(s.sequencia.dias), titulo: 'dias seguidos minerando', nota: d.intervalo(s.sequencia.de, s.sequencia.ate), unidade: 'dias' },
      { chave: 'forte', curto: 'dia mais forte', rotulo: 'dia mais forte', valor: d.num(s.diaMaisForte.frases), titulo: 'Frases em um só dia', nota: `${d.nomeDoDia(s.diaMaisForte.i)}, ${d.dataLonga(s.diaMaisForte.i)}`, unidade: 'Frases' },
      { chave: 'automatica', curto: 'Mineração automática', rotulo: 'Mineração automática', valor: `${pct(s.automatica, s.frases)}%`, titulo: 'veio da Mineração automática', nota: `${d.num(s.automatica)} automáticas · ${d.num(s.escolhida)} escolhidas` },
    ];
  }

  const semNome = fonte => `${fonte.tipo} em ${d.IDIOMAS[fonte.idioma]}`;
  const nomeDaFonte = (fonte, comNome) => (comNome ? fonte.nome : semNome(fonte));

  function barras(valores, { classe = '', rotulos } = {}) {
    const maior = Math.max(...valores, 1);
    return h('div', { class: `proto-barras ${classe}`, role: 'img', 'aria-label': valores.join(', ') },
      valores.map((v, i) => h('span', { class: 'proto-barras__dia' },
        h('i', { style: `height:${Math.max(v ? 8 : 3, (v / maior) * 100)}%`, 'data-vazio': v ? null : '' }),
        rotulos ? h('small', { text: rotulos[i] }) : null)));
  }

  let grupos = 0;
  function segmentado(rotulo, opcoes, atual, aoMudar) {
    grupos += 1;
    const nome = `proto-segmentado-${grupos}`;
    return h('div', { class: 'veio-segmentado', role: 'radiogroup', 'aria-label': rotulo }, opcoes.map(({ valor, texto }) => {
      const radio = h('input', { type: 'radio', name: nome, value: valor, on: { change: () => aoMudar(valor) } });
      radio.checked = valor === atual;
      return h('label', { class: 'veio-segmentado__opcao' }, radio, h('span', { text: texto }));
    }));
  }

  function chave(rotulo, ligada, aoMudar) {
    const caixa = h('input', { type: 'checkbox', role: 'switch', on: { change: () => aoMudar(caixa.checked) } });
    caixa.checked = ligada;
    return h('label', { class: 'veio-toggle' }, caixa, h('span', { class: 'veio-toggle__trilho' }), h('span', { text: rotulo }));
  }

  const variantes = [];
  const registrar = variante => variantes.push(variante);
  const aoMudarTema = [];

  function chaveAtual() {
    const pedida = (new URLSearchParams(location.search).get('variant') || '').toLowerCase();
    return variantes.some(v => v.chave === pedida) ? pedida : variantes[0].chave;
  }

  function ir(chave) {
    const url = new URL(location.href);
    url.searchParams.set('variant', chave);
    url.hash = '';
    location.assign(url);
  }

  function vizinha(passo) {
    const i = variantes.findIndex(v => v.chave === chaveAtual());
    return variantes[(i + passo + variantes.length) % variantes.length].chave;
  }

  function trocarTema() {
    const raizDaPagina = document.documentElement;
    const novo = raizDaPagina.getAttribute('data-tema') === 'claro' ? 'escuro' : 'claro';
    raizDaPagina.setAttribute('data-tema', novo);
    try { sessionStorage.setItem('proto_tema', novo); } catch { /* arquivo aberto sem armazenamento */ }
    aoMudarTema.forEach(fn => fn(novo));
  }

  const PASSO_DA_TECLA = { ArrowLeft: -1, ArrowRight: 1 };
  const comModificador = e => [e.altKey, e.ctrlKey, e.metaKey, e.shiftKey].some(Boolean);
  const digitando = e => Boolean(e.target.closest?.('input, textarea, select, [contenteditable]'));
  const comCamadaAberta = () => [...document.querySelectorAll('[aria-modal="true"]')].some(el => el.getClientRects().length);
  const IMPEDE_A_TECLA = [comModificador, digitando, comCamadaAberta];

  function aoTeclar(e) {
    const passo = PASSO_DA_TECLA[e.key];
    if (!passo) return;
    if (IMPEDE_A_TECLA.some(impede => impede(e))) return;
    ir(vizinha(passo));
  }

  function botaoDaBarra(rotulo, desenho, aoClicar) {
    return h('button', { type: 'button', 'aria-label': rotulo, title: rotulo, on: { click: aoClicar } }, icone(desenho));
  }

  function opcaoDaBarra(variante, atual) {
    return h('button', {
      type: 'button', class: 'proto-barra__opcao', 'aria-pressed': String(variante.chave === atual), 'data-variante': variante.chave,
      on: { click: () => ir(variante.chave) },
    }, h('b', { text: variante.chave.toUpperCase() }), h('span', { text: variante.nome }));
  }

  function montarBarra() {
    const atual = chaveAtual();
    const tema = botaoDaBarra('Trocar o tema', 'tema', trocarTema);
    tema.dataset.acao = 'tema';
    document.body.append(h('div', { class: 'proto-barra', role: 'toolbar', 'aria-label': 'Variantes do protótipo' },
      botaoDaBarra('Variante anterior (←)', 'anterior', () => ir(vizinha(-1))),
      h('div', { class: 'proto-barra__opcoes' }, variantes.map(variante => opcaoDaBarra(variante, atual))),
      botaoDaBarra('Próxima variante (→)', 'proxima', () => ir(vizinha(1))),
      h('span', { class: 'proto-barra__fio' }),
      tema));
    document.addEventListener('keydown', aoTeclar);
  }

  function iniciar() {
    try {
      const tema = sessionStorage.getItem('proto_tema');
      if (tema) document.documentElement.setAttribute('data-tema', tema);
    } catch { /* arquivo aberto sem armazenamento */ }
    const variante = variantes.find(v => v.chave === chaveAtual());
    document.body.dataset.variante = variante.chave;
    document.title = `${variante.chave.toUpperCase()} · ${variante.nome} · protótipo da retrospectiva`;
    variante.montar();
    montarBarra();
  }

  Object.assign(raiz, {
    h, icone, toast, foraDoPrototipo, botao, botaoIcone, montarShell, numeros, nomeDaFonte, barras, pct, segmentado, chave,
    registrar, iniciar, aoMudarTema,
  });
})(globalThis.PROTO = globalThis.PROTO || {});
