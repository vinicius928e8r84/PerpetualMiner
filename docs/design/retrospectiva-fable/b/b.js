'use strict';

// PROTÓTIPO DESCARTÁVEL (#1055) · Variante B: "Mapa do ano".
// Uma área nova no Painel, Progresso. O ano inteiro, dia a dia, é o mapa e também a navegação:
// a semana, o mês, o ano e os marcos são o mesmo desenho em aproximações diferentes.

(function (raiz) {
  const { h, icone, botao, botaoIcone, numeros, segmentado } = raiz;
  const { abrirModal } = globalThis.PerpetualMiner.Veio;
  const d = raiz.dados;
  const img = raiz.imagem;

  const COLUNAS = 53;
  const ULTIMA_COLUNA = d.colunaDe(d.ULTIMO);
  const COLUNA_DA_SEMANA = d.colunaDe(d.SEMANA_DE);
  const diasDaColuna = c => ({ de: Math.max(0, c * 7 - 3), ate: Math.min(364, c * 7 + 3) });
  const primeiraColunaDoMes = m => (m === 0 ? 0 : Math.ceil((d.inicioDoMes(m) + 3) / 7));
  const maiuscula = texto => texto[0].toUpperCase() + texto.slice(1);

  const quantosCortesPassou = (valor, cortes) => cortes.filter(corte => valor >= corte).length;
  const NIVEIS = {
    frases: dia => quantosCortesPassou(dia.frases, [1, 4, 8, 14]),
    estudo: dia => (dia.estudou ? 1 + quantosCortesPassou(dia.revisoes, [45, 65, 85]) : 0),
  };

  const estado = { tipo: 'semana', coluna: COLUNA_DA_SEMANA, mes: 10, marco: 'frases-1000', camada: 'frases' };

  function intervaloEscolhido() {
    if (estado.tipo === 'semana') return diasDaColuna(estado.coluna);
    if (estado.tipo === 'mes') return { de: d.inicioDoMes(estado.mes), ate: d.inicioDoMes(estado.mes) + d.DIAS_NO_MES[estado.mes] - 1 };
    return { de: 0, ate: 364 };
  }

  const marcoEscolhido = () => d.MARCOS.find(m => m.chave === estado.marco);
  const colunaDoMarco = marco => (marco.i != null ? d.colunaDe(marco.i) : COLUNAS - 1);

  function tituloDoPeriodo() {
    if (estado.tipo === 'semana') {
      const { de, ate } = diasDaColuna(estado.coluna);
      return d.intervalo(de, ate);
    }
    if (estado.tipo === 'mes') return maiuscula(d.MESES[estado.mes]);
    if (estado.tipo === 'ano') return String(d.ANO);
    const marco = marcoEscolhido();
    return `${marco.numero} ${marco.nome}`;
  }

  // ----- O mapa -----

  const TIPOS_QUE_APAGAM = { tela: ['mes'], imagem: ['semana', 'mes'] };
  const COLUNA_MARCADA = { semana: () => estado.coluna, marco: () => colunaDoMarco(marcoEscolhido()) };
  const foraDoAno = i => i < 0 || i > 364;
  const foraDoIntervalo = i => i < intervaloEscolhido().de || i > intervaloEscolhido().ate;
  const apagadoEm = (onde, i) => TIPOS_QUE_APAGAM[onde].includes(estado.tipo) && foraDoIntervalo(i);
  const nivelDoDia = i => (i > d.ULTIMO ? 0 : NIVEIS[estado.camada](d.DIAS[i]));
  const colunaMarcada = c => COLUNA_MARCADA[estado.tipo]?.() === c;

  function botaoDoMarco(marco, aoEscolher) {
    return h('button', {
      type: 'button', class: 'b-marco', style: `grid-column:${colunaDoMarco(marco) + 1}`,
      'aria-pressed': String(estado.tipo === 'marco' && estado.marco === marco.chave),
      'data-futuro': marco.i == null ? '' : null, 'data-marco': marco.chave,
      'aria-label': `Marco: ${marco.numero} ${marco.nome}`, title: `${marco.numero} ${marco.nome}`,
      on: { click: () => aoEscolher({ tipo: 'marco', marco: marco.chave }) },
    }, h('i', {}));
  }

  function botaoDoMes(m, aoEscolher) {
    return h('button', {
      type: 'button', class: 'b-mes', text: d.MESES_CURTOS[m], 'data-mes': m,
      style: `grid-column:${primeiraColunaDoMes(m) + 1} / ${primeiraColunaDoMes(m + 1) + 1}`,
      'aria-pressed': String(estado.tipo === 'mes' && estado.mes === m), 'aria-label': maiuscula(d.MESES[m]),
      on: { click: () => aoEscolher({ tipo: 'mes', mes: m }) },
    });
  }

  function diaDoMapa(i) {
    if (foraDoAno(i)) return h('i', { class: 'b-dia', 'data-fora-do-ano': '' });
    const futuro = i > d.ULTIMO;
    return h('i', { class: 'b-dia', 'data-nivel': futuro ? null : nivelDoDia(i), 'data-futuro': futuro && '', 'data-apagado': apagadoEm('tela', i) && '' });
  }

  function botaoDaSemana(c, aoEscolher) {
    const vazia = c > ULTIMA_COLUNA;
    const { de, ate } = diasDaColuna(c);
    return h('button', {
      type: 'button', class: 'b-semana', 'data-coluna': c, disabled: vazia, 'aria-pressed': String(colunaMarcada(c)),
      'aria-label': `Semana de ${d.intervalo(de, ate)}`, title: vazia ? null : d.intervalo(de, ate),
      on: { click: () => aoEscolher({ tipo: 'semana', coluna: c }) },
    }, Array.from({ length: 7 }, (_, linha) => diaDoMapa(c * 7 - 3 + linha)));
  }

  function mapa(aoEscolher) {
    const colunas = Array.from({ length: COLUNAS }, (_, c) => c);
    return h('div', { class: 'b-grade' },
      h('div', { class: 'b-trilho' }, d.MARCOS.map(marco => botaoDoMarco(marco, aoEscolher))),
      h('div', { class: 'b-meses' }, d.MESES_CURTOS.map((_, m) => botaoDoMes(m, aoEscolher))),
      h('div', { class: 'b-semanas', 'data-camada': estado.camada }, colunas.map(c => botaoDaSemana(c, aoEscolher))));
  }

  // ----- O painel do período -----

  function azulejo(legenda, numero, nota, { tom, escolhido } = {}) {
    return h('div', { class: `veio-azulejo${escolhido ? ' veio-azulejo--escolhido' : ''}` },
      h('span', { class: 'veio-azulejo__legenda', text: legenda }),
      h('b', { class: 'veio-azulejo__numero', text: numero }),
      nota ? h('small', { class: `b-azulejo__nota${tom ? ` proto-${tom}` : ''}`, text: nota }) : null);
  }

  function ranking(s) {
    if (!s.maisMinerados.length) return null;
    const maior = s.maisMinerados[0].frases;
    return h('section', { class: 'b-bloco' },
      h('p', { class: 'proto-legenda', text: 'Mais minerados' }),
      h('ol', { class: 'b-ranking' }, s.maisMinerados.slice(0, 6).map(fonte => h('li', {},
        h('span', { class: 'b-ranking__nome' }, fonte.nome, h('small', { text: `${fonte.tipo} · ${d.IDIOMAS[fonte.idioma]}` })),
        h('span', { class: 'veio-medidor' }, h('i', { style: `width:${(fonte.frases / maior) * 100}%` })),
        h('b', { class: 'proto-num', text: d.num(fonte.frases) })))));
  }

  function assuntoMaisForte() {
    const n = d.NICHO;
    return h('section', { class: 'b-bloco' },
      h('p', { class: 'proto-legenda', text: 'Onde você é mais forte' }),
      h('p', { class: 'b-nicho__nome', text: n.nome }),
      h('span', { class: 'veio-medidor' }, h('i', { style: `width:${(n.maduros / n.total) * 100}%` })),
      h('p', { class: 'b-nicho__conta' }, h('b', { class: 'proto-num', text: `${n.maduros} de ${n.total}` }), ' Termos Maduros'));
  }

  function sugestao() {
    const s = d.SUGESTOES[0];
    return h('section', { class: 'b-bloco b-sugestao' },
      h('p', { class: 'proto-legenda', text: 'Para minerar agora' }),
      h('p', { class: 'b-sugestao__titulo' }, icone('picareta'), s.titulo),
      h('p', { class: 'b-sugestao__motivo', text: s.motivo }));
  }

  function variacao(agora, antes) {
    const delta = agora - antes;
    if (delta > 0) return { nota: `↑ ${d.num(delta)} sobre a semana anterior`, tom: 'sobe' };
    if (delta < 0) return { nota: `↓ ${d.num(-delta)} sobre a semana anterior`, tom: 'desce' };
    return { nota: 'igual à semana anterior', tom: 'desce' };
  }

  function painelDaSemana() {
    const { de, ate } = diasDaColuna(estado.coluna);
    const s = d.resumo(de, ate);
    const anterior = estado.coluna > 0 ? d.resumo(diasDaColuna(estado.coluna - 1).de, diasDaColuna(estado.coluna - 1).ate) : null;
    const frases = anterior ? variacao(s.frases, anterior.frases) : {};
    const diasDaSemana = Math.min(ate, d.ULTIMO) - de + 1;
    return [
      h('div', { class: 'b-azulejos b-azulejos--quatro' },
        azulejo('Frases mineradas', d.num(s.frases), frases.nota, { tom: frases.tom, escolhido: true }),
        azulejo('Cartões no Anki', d.num(s.cartoes), s.envios ? `em ${s.envios} ${s.envios === 1 ? 'envio' : 'envios'}` : null),
        azulejo('palavras Maduras', d.num(s.maduras), s.amadureceram ? `+${d.num(s.amadureceram)} na semana` : null, { tom: 'sobe' }),
        azulejo('Dias de estudo', `${s.diasDeEstudo} de ${diasDaSemana}`, `${d.num(s.revisoes)} revisões`)),
      h('div', { class: 'b-blocos' }, ranking(s), ...(estado.coluna === COLUNA_DA_SEMANA ? [assuntoMaisForte(), sugestao()] : [])),
    ];
  }

  function painelDoPeriodo() {
    const ano = estado.tipo === 'ano';
    const s = ano ? d.ano() : d.mes(estado.mes);
    const fecho = ano ? 'hoje' : '';
    return [
      h('div', { class: 'b-azulejos' }, numeros(s, { fecho }).map((n, i) => azulejo(n.chave === 'maduras' ? n.rotulo : n.chave === 'sequencia' ? 'maior sequência' : n.curto, n.unidade ? `${n.valor} ${n.unidade}` : n.valor, n.nota, { escolhido: i === 0 }))),
      h('div', { class: 'b-blocos' }, ranking(s)),
    ];
  }

  function painelDosMarcos(aoEscolher) {
    return [h('div', { class: 'b-azulejos b-azulejos--quatro' }, d.MARCOS.map((marco) => {
      const alcancado = marco.i != null;
      return h('button', {
        type: 'button', class: `veio-azulejo b-cartao-de-marco${estado.marco === marco.chave ? ' veio-azulejo--escolhido' : ''}`,
        'data-futuro': alcancado ? null : '', 'data-marco': marco.chave, 'aria-pressed': String(estado.marco === marco.chave),
        on: { click: () => aoEscolher({ tipo: 'marco', marco: marco.chave }) },
      },
      h('span', { class: 'veio-azulejo__legenda', text: marco.nome }),
      h('b', { class: 'veio-azulejo__numero', text: marco.numero }),
      h('small', { class: 'b-azulejo__nota', text: alcancado ? `${d.dataLonga(marco.i)} · ${d.num(marco.i - d.PRIMEIRO)} dias depois da primeira Frase` : `faltam ${marco.faltam} dias · ${marco.quando}` }));
    }))];
  }

  // ----- A imagem -----

  const CELULA = 22;
  const PASSO = 27.1;
  const ALFAS = [0, 0.3, 0.52, 0.76, 1];
  const TINTA_DA_CAMADA = { frases: '--veio-accent', estudo: '--veio-success' };

  function pintarODia(ctx, [px, py], i) {
    const apagado = apagadoEm('imagem', i);
    const n = nivelDoDia(i);
    img.caixa(ctx, [px, py, CELULA, CELULA], { raio: 5, fundo: '--veio-surface-2', alfa: apagado ? 0.5 : 1 });
    if (n) img.caixa(ctx, [px, py, CELULA, CELULA], { raio: 5, fundo: TINTA_DA_CAMADA[estado.camada], alfa: ALFAS[n] * (apagado ? 0.38 : 1) });
  }

  function pintarOMarcoNoMapa(ctx, [x, y]) {
    if (estado.tipo !== 'marco') return;
    const marco = marcoEscolhido();
    if (marco.i == null) return;
    const px = x + d.colunaDe(marco.i) * PASSO + CELULA / 2;
    img.losango(ctx, [px, y - 62], 15, { fundo: '--veio-accent' });
    img.linha(ctx, [px, y - 44], [px, y + 7 * PASSO], { tinta: '--veio-accent', espessura: 3, tracejado: [6, 6] });
  }

  function pintarMapa(ctx, [x, y]) {
    for (let i = 0; i <= 364; i += 1) pintarODia(ctx, [x + d.colunaDe(i) * PASSO, y + d.diaDaSemana(i) * PASSO], i);
    d.MESES_CURTOS.forEach((nome, m) => img.escrever(ctx, nome, [x + primeiraColunaDoMes(m) * PASSO, y - 18], { fonte: 'mono', tam: 22, peso: 500, tinta: '--veio-muted' }));
    pintarOMarcoNoMapa(ctx, [x, y]);
  }

  function imagemDoMarco() {
    const marco = marcoEscolhido();
    const alcancado = { valor: marco.numero, titulo: marco.nome, nota: `${d.dataLonga(marco.i ?? 0)} de ${d.ANO}` };
    const queFalta = { valor: String(marco.faltam), titulo: `dias para ${marco.numero} ${marco.nome}`, nota: `em ${marco.quando}` };
    return {
      periodo: 'marco', ...(marco.i == null ? queFalta : alcancado),
      linha: d.MARCOS.filter(m => m.i != null).map(m => ({ valor: m.numero, rotulo: m.nome })),
      arquivo: `marco-${marco.chave}`,
    };
  }

  function imagemDaSemana() {
    const { de, ate } = diasDaColuna(estado.coluna);
    const s = d.resumo(de, ate);
    return {
      periodo: d.intervalo(de, ate), valor: d.num(s.frases), titulo: 'Frases mineradas', nota: `em ${s.diasMinerando} dias da semana`,
      linha: [
        { valor: d.num(s.cartoes), rotulo: 'Cartões no Anki' }, { valor: d.num(s.maduras), rotulo: 'palavras Maduras' },
        { valor: d.num(s.amadureceram), rotulo: 'amadureceram' }, { valor: d.num(s.diasDeEstudo), rotulo: 'dias de estudo' },
      ],
      arquivo: `semana-${d.dataCurta(de).replace(' ', '-')}`,
    };
  }

  function imagemDoPeriodo(s, nomes) {
    const n = Object.fromEntries(numeros(s).map(item => [item.chave, item]));
    return {
      ...nomes, valor: n.maduras.valor, titulo: 'palavras Maduras', nota: n.maduras.nota,
      linha: [
        { valor: n.amadureceram.valor, rotulo: 'amadureceram' }, { valor: n.cartoes.valor, rotulo: 'Cartões no Anki' },
        { valor: n.estudo.valor, rotulo: 'dias de estudo' }, { valor: n.sequencia.valor, rotulo: 'dias seguidos' },
      ],
    };
  }

  const CONTEUDO_DA_IMAGEM = {
    marco: imagemDoMarco,
    semana: imagemDaSemana,
    mes: () => imagemDoPeriodo(d.mes(estado.mes), { periodo: `${d.MESES[estado.mes]} de ${d.ANO}`, arquivo: `${d.MESES[estado.mes]}-${d.ANO}` }),
    ano: () => imagemDoPeriodo(d.ano(), { periodo: String(d.ANO), arquivo: String(d.ANO) }),
  };
  const conteudoDaImagem = () => CONTEUDO_DA_IMAGEM[estado.tipo]();

  function pintarImagem({ canvas, ctx, largura, altura }) {
    const c = conteudoDaImagem();
    const margem = 84;
    img.caixa(ctx, [0, 0, largura, altura], { fundo: '--veio-bg' });
    img.caixa(ctx, [24, 24, largura - 48, altura - 48], { raio: 40, fundo: '--veio-surface', borda: '--veio-border', espessura: 3 });
    img.assinatura(ctx, [margem, 136], 56, { fundo: '--veio-bg' });
    img.escrever(ctx, c.periodo.toUpperCase(), [largura - margem, 132], { fonte: 'mono', tam: 30, peso: 700, tinta: '--veio-accent-text', alinhar: 'right', espaco: 4 });

    const larguraDoNumero = img.escrever(ctx, c.valor, [margem - 6, 356], { fonte: 'mono', tam: 190, peso: 700, tinta: '--veio-accent-text', espaco: -8 });
    img.escrever(ctx, c.titulo, [margem + larguraDoNumero + 26, 304], { tam: 58, peso: 800, espaco: -1 });
    img.escrever(ctx, c.nota, [margem + larguraDoNumero + 28, 354], { tam: 32, peso: 500, tinta: '--veio-muted' });

    pintarMapa(ctx, [margem, 480]);

    const coluna = (largura - margem * 2) / c.linha.length;
    c.linha.forEach((item, i) => {
      img.escrever(ctx, item.valor, [margem + i * coluna, 762], { fonte: 'mono', tam: 50, peso: 600 });
      img.escrever(ctx, item.rotulo, [margem + i * coluna, 798], { tam: 25, peso: 600, tinta: '--veio-muted' });
    });
    img.escrever(ctx, `desde ${d.desde} de ${d.ANO}`, [margem, 846], { tam: 22, peso: 500, tinta: '--veio-muted' });
    img.escrever(ctx, 'Inglês · Russo', [largura - margem, 846], { tam: 22, peso: 600, tinta: '--veio-muted', alinhar: 'right' });
    canvas.setAttribute('aria-label', `${c.valor} ${c.titulo}, ${c.periodo}.`);
    return c;
  }

  function abrirImagem() {
    const quadro = img.tela(1600, 900);
    quadro.canvas.className = 'b-imagem';
    quadro.canvas.setAttribute('role', 'img');
    const c = pintarImagem(quadro);
    let modal = null;
    const scrim = h('div', { class: 'veio-scrim', hidden: true },
      h('div', { class: 'veio-modal b-modal', role: 'dialog', 'aria-label': 'Imagem para baixar' },
        quadro.canvas,
        h('div', { class: 'veio-modal__acoes' },
          botao('veio-botao--fantasma', 'Fechar', () => modal.fechar()),
          botao('veio-botao--primario', 'Baixar imagem', () => img.baixar(quadro.canvas, `perpetualminer-${c.arquivo}.png`), { icone: 'arquivo' }))));
    document.body.append(scrim);
    modal = abrirModal(scrim, { aoFechar: () => scrim.remove() });
  }

  // ----- A página -----

  const TIPOS = [
    { valor: 'semana', texto: 'Semana' },
    { valor: 'mes', texto: 'Mês' },
    { valor: 'ano', texto: 'Ano' },
    { valor: 'marco', texto: 'Marcos' },
  ];

  function andar(passo) {
    if (estado.tipo === 'semana') estado.coluna = Math.min(ULTIMA_COLUNA, Math.max(0, estado.coluna + passo));
    if (estado.tipo === 'mes') estado.mes = Math.min(11, Math.max(0, estado.mes + passo));
    if (estado.tipo === 'marco') {
      const i = d.MARCOS.findIndex(m => m.chave === estado.marco);
      estado.marco = d.MARCOS[(i + passo + d.MARCOS.length) % d.MARCOS.length].chave;
    }
  }

  function naPonta(passo) {
    if (estado.tipo === 'ano') return true;
    if (estado.tipo === 'semana') return passo < 0 ? estado.coluna === 0 : estado.coluna === ULTIMA_COLUNA;
    if (estado.tipo === 'mes') return passo < 0 ? estado.mes === 0 : estado.mes === 11;
    return false;
  }

  function montarProgresso(pagina) {
    function escolher(mudanca) {
      Object.assign(estado, mudanca);
      desenhar();
    }

    function desenhar() {
      const anterior = botaoIcone('anterior', 'Período anterior', () => { andar(-1); desenhar(); });
      const proximo = botaoIcone('proxima', 'Próximo período', () => { andar(1); desenhar(); });
      anterior.disabled = naPonta(-1);
      proximo.disabled = naPonta(1);
      const corpo = estado.tipo === 'semana' ? painelDaSemana() : estado.tipo === 'marco' ? painelDosMarcos(escolher) : painelDoPeriodo();
      const selo = estado.tipo === 'semana' && estado.coluna === COLUNA_DA_SEMANA ? h('span', { class: 'veio-selo veio-selo--info', text: 'relatório da semana' }) : null;

      pagina.replaceChildren(
        h('header', { class: 'shell-cabecalho' },
          h('h1', { text: 'Progresso' }),
          botao('veio-botao--contorno', 'Baixar imagem', abrirImagem, { icone: 'arquivo' })),
        h('div', { class: 'b-controles' },
          segmentado('Período', TIPOS, estado.tipo, tipo => escolher({ tipo })),
          h('div', { class: 'b-periodo' }, anterior, h('h2', { class: 'b-periodo__titulo', text: tituloDoPeriodo() }), proximo, selo),
          segmentado('O que o mapa mostra', [{ valor: 'frases', texto: 'Mineração' }, { valor: 'estudo', texto: 'Estudo no Anki' }], estado.camada, camada => escolher({ camada }))),
        h('section', { class: 'b-mapa', 'aria-label': `O ano de ${d.ANO}, dia a dia` },
          mapa(escolher),
          h('p', { class: 'b-mapa__pe' },
            h('span', { text: `desde ${d.desde}` }),
            h('span', { class: 'b-escala', 'data-camada': estado.camada }, 'menos', [0, 1, 2, 3, 4].map(n => h('i', { class: 'b-dia', 'data-nivel': n })), 'mais'))),
        h('section', { class: 'b-painel', 'aria-live': 'polite' }, corpo));
    }
    desenhar();
  }

  function montar() {
    const paginas = {};
    function ir(area) {
      for (const [nome, pagina] of Object.entries(paginas)) pagina.hidden = nome !== area;
      for (const item of document.querySelectorAll('.shell-item[data-area]')) {
        if (item.dataset.area === area) item.setAttribute('aria-current', 'page');
        else item.removeAttribute('aria-current');
      }
    }
    const { conteudo } = raiz.montarShell({ atual: 'progresso', progresso: true, aoIr: { frases: () => ir('frases'), progresso: () => ir('progresso') } });
    paginas.progresso = h('div', { class: 'b-pagina' });
    paginas.frases = h('div', { hidden: true });
    conteudo.append(paginas.progresso, paginas.frases);
    raiz.montarFrases(paginas.frases);
    montarProgresso(paginas.progresso);
  }

  raiz.registrar({ chave: 'b', nome: 'Mapa do ano', montar });
})(globalThis.PROTO = globalThis.PROTO || {});
