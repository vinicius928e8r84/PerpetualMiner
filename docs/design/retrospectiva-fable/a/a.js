'use strict';

// PROTÓTIPO DESCARTÁVEL (#1055) · Variante A: "Cartão e cartaz".
// Nada de área nova. O relatório da semana é um cartão no topo de Frases; a retrospectiva
// é um cartaz de um número só, e o cartaz na tela é a própria imagem que se baixa.

(function (raiz) {
  const { h, icone, botao, botaoIcone, numeros, nomeDaFonte, barras, segmentado, chave } = raiz;
  const d = raiz.dados;
  const img = raiz.imagem;

  const INICIAIS_DOS_DIAS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
  const NOVEMBRO = 10;

  function diferenca(agora, antes) {
    const delta = agora - antes;
    if (delta > 0) return h('p', { class: 'a-heroi__comparacao proto-sobe', text: `↑ ${d.num(delta)} a mais que na semana anterior` });
    if (delta < 0) return h('p', { class: 'a-heroi__comparacao proto-desce', text: `↓ ${d.num(-delta)} a menos que na semana anterior` });
    return h('p', { class: 'a-heroi__comparacao proto-desce', text: 'igual à semana anterior' });
  }

  function fato(numero, nome, nota) {
    return h('div', { class: 'a-fato' },
      h('b', { class: 'proto-num', text: numero }),
      h('span', {}, nome, nota ? h('small', { class: 'proto-sobe', text: nota }) : null));
  }

  function maisMinerados(semana) {
    const maior = semana.maisMinerados[0].frases;
    return h('div', { class: 'a-mais__bloco' },
      h('p', { class: 'proto-legenda', text: 'Mais minerados' }),
      h('ol', { class: 'a-ranking' }, semana.maisMinerados.map(fonte => h('li', {},
        h('span', { class: 'a-ranking__nome' }, fonte.nome, h('small', { text: `${fonte.tipo} · ${d.IDIOMAS[fonte.idioma]}` })),
        h('span', { class: 'veio-medidor' }, h('i', { style: `width:${(fonte.frases / maior) * 100}%` })),
        h('b', { class: 'proto-num', text: d.num(fonte.frases) })))));
  }

  function assuntoMaisForte() {
    const n = d.NICHO;
    return h('div', { class: 'a-mais__bloco' },
      h('p', { class: 'proto-legenda', text: 'Onde você é mais forte' }),
      h('p', { class: 'a-nicho__nome', text: n.nome }),
      h('span', { class: 'veio-medidor' }, h('i', { style: `width:${(n.maduros / n.total) * 100}%` })),
      h('p', { class: 'a-nicho__conta' }, h('b', { class: 'proto-num', text: `${n.maduros} de ${n.total}` }), ' Termos Maduros'),
      h('p', { class: 'a-nicho__termos' }, n.termos.map(termo => h('span', { class: 'veio-selo', text: termo }))));
  }

  function cartaoDaSemana({ aoFechar }) {
    const semana = d.semana();
    const anterior = d.semana(1);
    let qualSugestao = 0;

    const titulo = h('b', {});
    const motivo = h('span', {});
    const escreverSugestao = () => {
      const s = d.SUGESTOES[qualSugestao];
      titulo.textContent = s.titulo;
      motivo.textContent = s.motivo;
    };
    escreverSugestao();

    const mais = h('div', { class: 'a-mais', hidden: true }, maisMinerados(semana), assuntoMaisForte());
    const abrirMais = botao('veio-botao--fantasma veio-botao--compacto a-abrir-mais', 'Ver a semana inteira', () => {
      mais.hidden = !mais.hidden;
      abrirMais.setAttribute('aria-expanded', String(!mais.hidden));
      abrirMais.firstChild.textContent = mais.hidden ? 'Ver a semana inteira' : 'Recolher';
    }, { icone: 'abaixo', depois: true });
    abrirMais.setAttribute('aria-expanded', 'false');

    return h('section', { class: 'a-semana', 'aria-label': 'Sua semana' },
      h('header', { class: 'a-semana__topo' },
        h('span', { class: 'proto-legenda', text: `Sua semana · ${d.intervalo(semana.de, semana.ate)}` }),
        botaoIcone('fechar', 'Fechar o relatório da semana', aoFechar)),
      h('div', { class: 'a-semana__corpo' },
        h('div', { class: 'a-heroi' },
          h('p', { class: 'a-heroi__linha' },
            h('b', { class: 'a-heroi__numero proto-num', text: d.num(semana.frases) }),
            h('span', { class: 'a-heroi__nome', text: 'Frases mineradas' })),
          diferenca(semana.frases, anterior.frases)),
        barras(semana.porDia, { classe: 'a-semana__dias', rotulos: INICIAIS_DOS_DIAS }),
        fato(d.num(semana.cartoes), 'Cartões chegaram ao Anki'),
        fato(d.num(semana.maduras), 'palavras Maduras', `+${d.num(semana.amadureceram)}`)),
      h('div', { class: 'a-sugestao' },
        h('span', { class: 'a-sugestao__icone' }, icone('picareta')),
        h('p', { class: 'a-sugestao__texto' }, h('small', { class: 'proto-legenda', text: 'Para minerar agora' }), titulo, motivo),
        botao('veio-botao--contorno veio-botao--compacto', 'Outra sugestão', () => {
          qualSugestao = (qualSugestao + 1) % d.SUGESTOES.length;
          escreverSugestao();
        }, { icone: 'atualizar' })),
      mais,
      h('footer', { class: 'a-semana__pe' }, abrirMais));
  }

  // ----- O cartaz -----

  const PERIODOS = [
    { valor: 'mes', texto: 'Novembro' },
    { valor: 'ano', texto: String(d.ANO) },
    { valor: 'marcos', texto: 'Marcos' },
  ];

  const DO_PERIODO = {
    mes: { resumo: () => d.mes(NOVEMBRO), fecho: 'no fim do mês', nome: `${d.MESES[NOVEMBRO]} de ${d.ANO}`, desde: `1 a 30 de ${d.MESES[NOVEMBRO]}` },
    ano: { resumo: () => d.ano(), fecho: 'hoje', nome: String(d.ANO), desde: `desde ${d.desde} de ${d.ANO}` },
    marcos: { resumo: () => d.ano(), fecho: 'hoje', nome: 'marco', desde: `desde ${d.desde} de ${d.ANO}` },
  };

  function opcaoDoMarcoAlcancado(marco) {
    return {
      chave: marco.chave, rotulo: `${marco.numero} ${marco.nome}`, resumo: d.dataCurta(marco.i), valor: marco.numero, titulo: marco.nome,
      nota: `${d.dataLonga(marco.i)} de ${d.ANO} · ${d.num(marco.i - d.PRIMEIRO)} dias depois da primeira Frase`, marco,
    };
  }

  function opcaoDoMarcoQueFalta(marco) {
    return {
      chave: marco.chave, rotulo: `${marco.numero} ${marco.nome}`, resumo: `faltam ${marco.faltam} dias`, valor: String(marco.faltam),
      titulo: `dias para ${marco.numero} ${marco.nome}`, nota: `em ${marco.quando}`, marco,
    };
  }

  const opcaoDoMarco = marco => (marco.i == null ? opcaoDoMarcoQueFalta(marco) : opcaoDoMarcoAlcancado(marco));

  function opcaoDaFonte(s, comNome) {
    const primeira = s.maisMinerados[0];
    const semNome = { titulo: `Frases de uma ${primeira.tipo.toLowerCase()} em ${d.IDIOMAS[primeira.idioma]}`, nota: 'a fonte mais minerada do período' };
    const comONome = { titulo: `Frases de ${primeira.nome}`, nota: s.maisMinerados.slice(1, 3).map(f => `${f.nome} ${d.num(f.frases)}`).join(' · ') };
    return {
      chave: 'fonte', rotulo: 'mais minerado', resumo: nomeDaFonte(primeira, comNome), valor: d.num(primeira.frases),
      ...(comNome ? comONome : semNome),
    };
  }

  function opcoesDoPeriodo(periodo, comNome) {
    if (periodo === 'marcos') return d.MARCOS.map(opcaoDoMarco);
    const s = DO_PERIODO[periodo].resumo();
    const lista = numeros(s, { fecho: DO_PERIODO[periodo].fecho }).map(n => ({ ...n, resumo: [n.valor, n.unidade].filter(Boolean).join(' ') }));
    return [...lista, opcaoDaFonte(s, comNome)];
  }

  const SECUNDARIOS = ['maduras', 'estudo', 'sequencia', 'cartoes', 'termos'];
  const MARGEM = 88;
  const ROTULOS_DOS_DIAS_DO_MES = [1, 10, 20, 30].map(dia => ({ texto: String(dia), posicao: dia - 1 }));

  function pintarOHeroi({ ctx, largura }, heroi) {
    const util = largura - MARGEM * 2;
    img.escreverQueCaiba(ctx, heroi.valor, [MARGEM - 12, 600], { cabeEm: util, fonte: 'mono', tam: 360, peso: 700, tinta: '--veio-accent-text', espaco: -14 });
    const linhasDoTitulo = img.quebrar(ctx, heroi.titulo, util, { tam: 76, peso: 800, espaco: -1.5 });
    linhasDoTitulo.forEach((texto, i) => img.escrever(ctx, texto, [MARGEM, 716 + i * 84], { tam: 76, peso: 800, espaco: -1.5 }));
    const yDaNota = 716 + (linhasDoTitulo.length - 1) * 84 + 68;
    img.escreverQueCaiba(ctx, heroi.nota, [MARGEM, yDaNota], { cabeEm: util, tam: 38, peso: 500, tinta: '--veio-muted' });
  }

  function pintarAFaixa({ ctx, largura }, periodo, heroi) {
    const retangulo = [MARGEM, 900, largura - MARGEM * 2, 110];
    if (periodo === 'mes') {
      img.faixa(ctx, d.mes(NOVEMBRO).porDia, retangulo, { rotulos: ROTULOS_DOS_DIAS_DO_MES });
      return;
    }
    const rotulos = d.MESES_CURTOS.map((mes, m) => ({ texto: mes[0].toUpperCase(), posicao: d.colunaDe(d.inicioDoMes(m) + 10) }));
    const diaDoMarco = heroi.marco?.i;
    img.faixa(ctx, d.porSemana(), retangulo, { rotulos, destaque: diaDoMarco == null ? null : d.colunaDe(diaDoMarco) });
  }

  function numerosDeBaixo(periodo, heroi, opcoes) {
    if (periodo === 'marcos') {
      return d.MARCOS.filter(m => m.i != null)
        .map(marco => ({ valor: marco.numero, rotulo: marco.nome, tinta: marco.chave === heroi.chave ? '--veio-accent-text' : '--veio-text' }));
    }
    return SECUNDARIOS.filter(c => c !== heroi.chave).slice(0, 3)
      .map(c => opcoes.find(o => o.chave === c))
      .map(n => ({ valor: n.valor, rotulo: n.curto, tinta: '--veio-text' }));
  }

  function pintarOsNumerosDeBaixo({ ctx, largura }, itens) {
    const coluna = (largura - MARGEM * 2) / 3;
    img.linha(ctx, [MARGEM, 1100], [largura - MARGEM, 1100], { tinta: '--veio-border', espessura: 3 });
    itens.forEach((item, i) => {
      img.escrever(ctx, item.valor, [MARGEM + i * coluna, 1172], { fonte: 'mono', tam: 54, peso: 600, tinta: item.tinta });
      img.escrever(ctx, item.rotulo, [MARGEM + i * coluna, 1212], { tam: 26, peso: 600, tinta: '--veio-muted' });
    });
  }

  function pintarORodape({ ctx, largura }, estado) {
    const doPeriodo = DO_PERIODO[estado.periodo];
    const fontes = doPeriodo.resumo().maisMinerados;
    const assinaturaDasFontes = estado.comNome ? fontes.slice(0, 3).map(f => f.nome).join(' · ') : 'Inglês · Russo';
    img.escrever(ctx, doPeriodo.desde, [MARGEM, 1272], { tam: 24, peso: 500, tinta: '--veio-muted' });
    img.escrever(ctx, assinaturaDasFontes, [largura - MARGEM, 1272], { tam: 24, peso: 600, tinta: '--veio-muted', alinhar: 'right' });
  }

  function pintarCartaz(quadro, estado) {
    const { canvas, ctx, largura, altura } = quadro;
    const opcoes = opcoesDoPeriodo(estado.periodo, estado.comNome);
    const heroi = opcoes.find(o => o.chave === estado.heroi[estado.periodo]) || opcoes[0];

    img.caixa(ctx, [0, 0, largura, altura], { fundo: '--veio-bg' });
    img.caixa(ctx, [28, 28, largura - 56, altura - 56], { raio: 44, fundo: '--veio-surface', borda: '--veio-border', espessura: 3 });
    img.assinatura(ctx, [MARGEM, 168], 64, { fundo: '--veio-bg' });
    img.escrever(ctx, DO_PERIODO[estado.periodo].nome.toUpperCase(), [largura - MARGEM, 164], { fonte: 'mono', tam: 34, peso: 700, tinta: '--veio-accent-text', alinhar: 'right', espaco: 4 });

    pintarOHeroi(quadro, heroi);
    pintarAFaixa(quadro, estado.periodo, heroi);
    pintarOsNumerosDeBaixo(quadro, numerosDeBaixo(estado.periodo, heroi, opcoes));
    pintarORodape(quadro, estado);
    canvas.setAttribute('aria-label', `${heroi.valor} ${heroi.titulo}. ${heroi.nota}.`);
  }

  function montarCartaz() {
    const estado = { periodo: 'ano', comNome: false, heroi: { ano: 'maduras', mes: 'maduras', marcos: 'frases-1000' } };
    const quadro = img.tela(1080, 1350);
    quadro.canvas.className = 'a-cartaz__imagem';
    quadro.canvas.setAttribute('role', 'img');
    const lista = h('div', { class: 'a-cartaz__lista' });

    function atualizar() {
      pintarCartaz(quadro, estado);
      lista.replaceChildren(...opcoesDoPeriodo(estado.periodo, estado.comNome).map(opcao => h('button', {
        type: 'button', class: 'a-opcao', 'aria-pressed': String(opcao.chave === estado.heroi[estado.periodo]), 'data-chave': opcao.chave,
        on: { click: () => { estado.heroi[estado.periodo] = opcao.chave; atualizar(); } },
      }, h('span', { text: opcao.rotulo }), h('b', { class: 'proto-num', text: opcao.resumo }))));
    }

    const nomeDoArquivo = () => `perpetualminer-${{ ano: d.ANO, mes: `${d.MESES[NOVEMBRO]}-${d.ANO}`, marcos: `marco-${estado.heroi.marcos}` }[estado.periodo]}.png`;
    const fechar = () => { camada.hidden = true; document.removeEventListener('keydown', aoTeclar); };
    const aoTeclar = (e) => { if (e.key === 'Escape') fechar(); };

    const camada = h('div', { class: 'a-cartaz', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Retrospectiva', hidden: true },
      h('div', { class: 'a-cartaz__fechar' }, botaoIcone('fechar', 'Fechar a retrospectiva', fechar)),
      h('div', { class: 'a-cartaz__palco' },
        quadro.canvas,
        h('aside', { class: 'a-cartaz__lado' },
          segmentado('Período', PERIODOS, estado.periodo, (valor) => { estado.periodo = valor; atualizar(); }),
          h('p', { class: 'proto-legenda', text: 'Em destaque' }),
          lista,
          chave('Mostrar o nome das séries', estado.comNome, (ligada) => { estado.comNome = ligada; atualizar(); }),
          botao('veio-botao--primario veio-botao--bloco', 'Baixar imagem', () => img.baixar(quadro.canvas, nomeDoArquivo()), { icone: 'arquivo' }))));
    document.body.append(camada);
    raiz.aoMudarTema.push(atualizar);

    return {
      abrir() {
        atualizar();
        camada.hidden = false;
        document.addEventListener('keydown', aoTeclar);
        camada.querySelector('.a-cartaz__fechar button').focus();
      },
    };
  }

  function montar() {
    const { conteudo } = raiz.montarShell({ atual: 'frases' });
    const cartaz = montarCartaz();

    const reabrir = botao('veio-botao--contorno a-reabrir', 'Sua semana', () => alternarCartao(true), { icone: 'picareta' });
    reabrir.hidden = true;
    const { antes } = raiz.montarFrases(conteudo, { noCabecalho: reabrir });

    const cartao = cartaoDaSemana({ aoFechar: () => alternarCartao(false) });
    function alternarCartao(aberto) {
      cartao.hidden = !aberto;
      reabrir.hidden = aberto;
      (aberto ? cartao.querySelector('button') : reabrir).focus();
    }

    const faixa = h('button', { type: 'button', class: 'a-faixa', on: { click: cartaz.abrir } },
      h('span', { class: 'a-faixa__losango' }),
      h('span', { class: 'a-faixa__texto' }, h('b', { text: `Sua retrospectiva de ${d.ANO} chegou` })),
      h('span', { class: 'a-faixa__abrir' }, 'Abrir', icone('proxima')));

    antes.append(cartao, faixa);
  }

  raiz.registrar({ chave: 'a', nome: 'Cartão e cartaz', montar });
})(globalThis.PROTO = globalThis.PROTO || {});
