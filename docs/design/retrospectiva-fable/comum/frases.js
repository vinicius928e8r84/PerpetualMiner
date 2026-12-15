'use strict';

// PROTÓTIPO DESCARTÁVEL (#1055). A página Frases do Painel, só o bastante para as variantes
// A e C aparecerem encostadas na tela de verdade: cabeçalho, busca, o filtro e a lista.

(function (raiz) {
  const { h, icone, botao, foraDoPrototipo } = raiz;
  const { escreverFrase, montarChipDaPalavra } = globalThis.PerpetualMiner.Veio;
  const d = raiz.dados;

  function linhaDaFrase(frase) {
    const texto = h('div', { class: 'veio-frase__texto' });
    escreverFrase(texto, frase.texto, frase.termo);
    const contexto = h('div', { class: 'veio-frase__contexto' },
      h('span', { class: 'veio-selo' }, icone(frase.fonte), frase.rotulo),
      h('span', { class: 'frase-origem', text: frase.titulo }),
      frase.enviada ? h('span', { class: 'veio-selo veio-selo--ok', text: 'Enviada ao Anki' }) : null);
    const linha = h('div', { class: 'veio-frase veio-frase--na-ilha', 'data-enviada': frase.enviada ? '' : null },
      h('input', { class: 'veio-checkbox', type: 'checkbox', 'aria-label': `Selecionar: ${frase.texto}` }),
      h('div', { class: 'frase-corpo' },
        texto,
        h('div', { class: 'frase-chip' }, montarChipDaPalavra(frase.termo, { detectada: frase.auto })),
        contexto));
    linha.dataset.busca = `${frase.texto} ${frase.termo} ${frase.titulo}`.toLowerCase();
    linha.dataset.grupo = frase.grupo;
    return linha;
  }

  function montarLista() {
    const lista = h('div', { class: 'frases-lista' });
    const grupos = [...new Set(d.FRASES.map(frase => frase.grupo))];
    for (const grupo of grupos) {
      lista.append(h('div', { class: 'veio-cabecalho-de-data', 'data-grupo': grupo, text: grupo }));
      lista.append(...d.FRASES.filter(frase => frase.grupo === grupo).map(linhaDaFrase));
    }
    return lista;
  }

  const foraDaBusca = (linha, termo) => Boolean(termo) && !linha.dataset.busca.includes(termo);
  const jaEnviada = linha => linha.hasAttribute('data-enviada');

  function filtrar(lista, { termo, ocultarEnviadas }) {
    const visiveis = new Set();
    for (const linha of lista.querySelectorAll('.veio-frase')) {
      linha.hidden = foraDaBusca(linha, termo) || (ocultarEnviadas && jaEnviada(linha));
      if (!linha.hidden) visiveis.add(linha.dataset.grupo);
    }
    for (const cabecalho of lista.querySelectorAll('.veio-cabecalho-de-data')) cabecalho.hidden = !visiveis.has(cabecalho.dataset.grupo);
  }

  function montarFrases(conteudo, { noCabecalho } = {}) {
    const lista = montarLista();
    const campo = h('input', { class: 'veio-campo', type: 'search', autocomplete: 'off', placeholder: 'Buscar nas frases', 'aria-label': 'Buscar nas frases' });
    const ocultar = h('input', { type: 'checkbox', role: 'switch' });
    const aoFiltrar = () => filtrar(lista, { termo: campo.value.trim().toLowerCase(), ocultarEnviadas: ocultar.checked });
    campo.addEventListener('input', aoFiltrar);
    ocultar.addEventListener('change', aoFiltrar);

    const cabecalho = h('header', { class: 'shell-cabecalho' },
      h('h1', { text: 'Frases mineradas' }),
      h('div', { class: 'proto-cabecalho__acoes' },
        noCabecalho,
        botao('veio-botao--primario', 'Minerar frases', foraDoPrototipo, { icone: 'abaixo', depois: true })));
    const filtros = h('div', { class: 'frases-filtros' },
      h('label', { class: 'veio-busca frases-busca' }, h('span', { class: 'veio-busca__lupa' }, icone('busca')), campo),
      h('label', { class: 'veio-toggle' }, ocultar, h('span', { class: 'veio-toggle__trilho' }), h('span', { text: 'Ocultar enviadas' })));
    const antes = h('div', { class: 'proto-antes-da-lista' });
    conteudo.append(cabecalho, antes, filtros, lista);
    return { cabecalho, antes, lista };
  }

  raiz.montarFrases = montarFrases;
})(globalThis.PROTO = globalThis.PROTO || {});
