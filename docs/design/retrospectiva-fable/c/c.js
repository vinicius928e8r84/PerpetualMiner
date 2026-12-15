'use strict';

// PROTÓTIPO DESCARTÁVEL (#1055) · Variante C: "Uma tela por número".
// Quatro círculos no topo de Frases (semana, mês, ano, marcos). Cada um abre uma sequência
// de telas cheias, um número por tela, e a última tela é a imagem que se baixa.

(function (raiz) {
  const { h, icone, botao, botaoIcone, barras, pct } = raiz;
  const d = raiz.dados;
  const img = raiz.imagem;

  const INICIAIS_DOS_DIAS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
  const NOVEMBRO = 10;
  const maiuscula = texto => texto[0].toUpperCase() + texto.slice(1);
  const porIdioma = par => `Inglês ${d.num(par.en)} · Russo ${d.num(par.ru)}`;

  // ----- Peças de uma tela -----

  function grande({ legenda, numero, titulo, nota, tom, fato, extra }) {
    return [
      h('p', { class: 'c-legenda proto-legenda', text: legenda }),
      h('div', { class: 'c-miolo' },
        h('b', { class: 'c-numero proto-num', text: numero }),
        h('p', { class: 'c-titulo', text: titulo }),
        nota ? h('p', { class: `c-nota${tom ? ` proto-${tom}` : ''}`, text: nota }) : null),
      extra || null,
      fato ? h('p', { class: 'c-fato' }, h('b', { class: 'proto-num', text: fato.numero }), h('span', {}, fato.nome, fato.nota ? h('small', { text: fato.nota }) : null)) : null,
    ];
  }

  function telaDosMaisMinerados(legenda, s, quantos) {
    const maior = s.maisMinerados[0].frases;
    return [
      h('p', { class: 'c-legenda proto-legenda', text: legenda }),
      h('p', { class: 'c-chamada', text: 'Mais minerados' }),
      h('ol', { class: 'c-ranking' }, s.maisMinerados.slice(0, quantos).map((fonte, i) => h('li', { 'data-primeiro': i === 0 ? '' : null },
        h('span', { class: 'c-ranking__nome' }, fonte.nome, h('small', { text: `${fonte.tipo} · ${d.IDIOMAS[fonte.idioma]}` })),
        h('b', { class: 'proto-num', text: d.num(fonte.frases) }),
        h('span', { class: 'veio-medidor' }, h('i', { style: `width:${(fonte.frases / maior) * 100}%` }))))),
    ];
  }

  function telaDoAssunto(legenda) {
    const n = d.NICHO;
    return [
      h('p', { class: 'c-legenda proto-legenda', text: legenda }),
      h('p', { class: 'c-chamada', text: 'Onde você é mais forte' }),
      h('div', { class: 'c-miolo' },
        h('p', { class: 'c-nome', text: n.nome }),
        h('span', { class: 'veio-medidor c-medidor' }, h('i', { style: `width:${(n.maduros / n.total) * 100}%` })),
        h('p', { class: 'c-nota' }, h('b', { class: 'proto-num', text: `${n.maduros} de ${n.total}` }), ' Termos Maduros')),
      h('p', { class: 'c-termos' }, n.termos.map(termo => h('span', { class: 'veio-selo', text: termo }))),
    ];
  }

  function telaDaSugestao(legenda) {
    let qual = 0;
    const titulo = h('p', { class: 'c-nome' });
    const motivo = h('p', { class: 'c-nota' });
    const escrever = () => {
      titulo.textContent = d.SUGESTOES[qual].titulo;
      motivo.textContent = d.SUGESTOES[qual].motivo;
    };
    escrever();
    return [
      h('p', { class: 'c-legenda proto-legenda', text: legenda }),
      h('p', { class: 'c-chamada', text: 'Para minerar agora' }),
      h('div', { class: 'c-miolo' }, h('span', { class: 'c-picareta' }, icone('picareta')), titulo, motivo),
      h('p', { class: 'c-acao' }, botao('veio-botao--contorno', 'Outra sugestão', () => {
        qual = (qual + 1) % d.SUGESTOES.length;
        escrever();
      }, { icone: 'atualizar' })),
    ];
  }

  function partes(automatica, escolhida) {
    return h('div', { class: 'c-partes' },
      h('span', { class: 'c-partes__barra' }, h('i', { style: `width:${pct(automatica, automatica + escolhida)}%` })),
      h('p', {}, h('span', {}, h('b', { class: 'proto-num', text: d.num(automatica) }), ' automáticas'), h('span', {}, h('b', { class: 'proto-num', text: d.num(escolhida) }), ' escolhidas')));
  }

  function compara(agora, antes, queAntes) {
    const delta = agora - antes;
    if (delta > 0) return { nota: `↑ ${d.num(delta)} a mais que ${queAntes}`, tom: 'sobe' };
    if (delta < 0) return { nota: `↓ ${d.num(-delta)} a menos que ${queAntes}`, tom: 'desce' };
    return { nota: `igual a ${queAntes}`, tom: 'desce' };
  }

  // ----- As quatro histórias -----

  function historiaDaSemana() {
    const s = d.semana();
    const anterior = d.semana(1);
    const legenda = `Sua semana · ${d.intervalo(s.de, s.ate)}`;
    return {
      chave: 'semana', nome: 'Semana', miolo: d.num(s.frases),
      telas: [
        () => grande({ legenda, numero: d.num(s.frases), titulo: 'Frases mineradas', ...compara(s.frases, anterior.frases, 'na semana anterior'), extra: barras(s.porDia, { classe: 'c-barras', rotulos: INICIAIS_DOS_DIAS }) }),
        () => grande({ legenda, numero: d.num(s.cartoes), titulo: 'Cartões chegaram ao Anki', fato: { numero: d.num(s.maduras), nome: 'palavras Maduras', nota: `+${d.num(s.amadureceram)} na semana` } }),
        () => telaDosMaisMinerados(legenda, s, 3),
        () => telaDoAssunto(legenda),
        () => telaDaSugestao(legenda),
      ],
      imagem: {
        periodo: d.intervalo(s.de, s.ate), valor: d.num(s.frases), titulo: 'Frases mineradas', nota: compara(s.frases, anterior.frases, 'na semana anterior').nota,
        serie: s.porDia, rotulos: INICIAIS_DOS_DIAS.map((texto, posicao) => ({ texto, posicao })),
        grade: [
          { valor: d.num(s.cartoes), rotulo: 'Cartões no Anki' }, { valor: d.num(s.maduras), rotulo: 'palavras Maduras' },
          { valor: `+${d.num(s.amadureceram)}`, rotulo: 'amadureceram' }, { valor: d.num(s.diasDeEstudo), rotulo: 'dias de estudo' },
        ],
        arquivo: 'semana-7-dez',
      },
    };
  }

  function gradeDoPeriodo(s) {
    return [
      { valor: d.num(s.maduras), rotulo: 'palavras Maduras' }, { valor: d.num(s.cartoes), rotulo: 'Cartões no Anki' },
      { valor: d.num(s.diasDeEstudo), rotulo: 'dias de estudo' }, { valor: d.num(s.sequencia.dias), rotulo: 'dias seguidos' },
    ];
  }

  function historiaDoMes() {
    const s = d.mes(NOVEMBRO);
    const anterior = d.mes(NOVEMBRO - 1);
    const legenda = `${maiuscula(d.MESES[NOVEMBRO])} de ${d.ANO}`;
    const contraOutubro = compara(s.frases, anterior.frases, `em ${d.MESES[NOVEMBRO - 1]}`);
    return {
      chave: 'mes', nome: maiuscula(d.MESES[NOVEMBRO]), miolo: d.num(s.frases),
      telas: [
        () => grande({ legenda, numero: d.num(s.frases), titulo: 'Frases mineradas', ...contraOutubro, extra: barras(s.porDia, { classe: 'c-barras c-barras--finas' }) }),
        () => grande({ legenda, numero: d.num(s.maduras), titulo: 'palavras Maduras', nota: porIdioma(s.madurasPorIdioma), fato: { numero: `+${d.num(s.amadureceram)}`, nome: 'amadureceram no mês' } }),
        () => telaDosMaisMinerados(legenda, s, 4),
      ],
      imagem: {
        periodo: legenda, valor: d.num(s.frases), titulo: 'Frases mineradas', nota: contraOutubro.nota,
        serie: s.porDia, rotulos: [1, 10, 20, 30].map(dia => ({ texto: String(dia), posicao: dia - 1 })),
        grade: gradeDoPeriodo(s), arquivo: `${d.MESES[NOVEMBRO]}-${d.ANO}`,
      },
    };
  }

  function rotulosDosMeses() {
    return d.MESES_CURTOS.map((mes, m) => ({ texto: mes[0].toUpperCase(), posicao: d.colunaDe(d.inicioDoMes(m) + 10) }));
  }

  function historiaDoAno() {
    const s = d.ano();
    const legenda = `${d.ANO} · desde ${d.desde}`;
    return {
      chave: 'ano', nome: String(d.ANO), miolo: d.num(s.frases),
      telas: [
        () => grande({ legenda, numero: d.num(s.frases), titulo: 'Frases mineradas', nota: `em ${d.num(s.diasMinerando)} dias minerando`, extra: barras(d.porSemana(), { classe: 'c-barras c-barras--finas' }) }),
        () => grande({ legenda, numero: d.num(s.diaMaisForte.frases), titulo: 'Frases em um só dia', nota: `${d.nomeDoDia(s.diaMaisForte.i)}, ${d.dataLonga(s.diaMaisForte.i)}`, fato: { numero: d.num(s.sequencia.dias), nome: 'dias seguidos minerando', nota: d.intervalo(s.sequencia.de, s.sequencia.ate) } }),
        () => telaDosMaisMinerados(legenda, s, 5),
        () => grande({ legenda, numero: d.num(s.maduras), titulo: 'palavras Maduras hoje', nota: porIdioma(s.madurasPorIdioma), fato: { numero: d.num(s.amadureceram), nome: 'amadureceram no ano' } }),
        () => grande({ legenda, numero: d.num(s.diasDeEstudo), titulo: 'dias de estudo no Anki', nota: `${d.num(s.revisoes)} revisões`, fato: { numero: d.num(s.cartoes), nome: 'Cartões chegaram ao Anki', nota: porIdioma(s.cartoesPorIdioma) } }),
        () => telaDoAssunto(legenda),
        () => grande({ legenda, numero: `${pct(s.automatica, s.frases)}%`, titulo: 'veio da Mineração automática', extra: partes(s.automatica, s.escolhida) }),
      ],
      imagem: {
        periodo: String(d.ANO), valor: d.num(s.frases), titulo: 'Frases mineradas', nota: `em ${d.num(s.diasMinerando)} dias minerando`,
        serie: d.porSemana(), rotulos: rotulosDosMeses(), grade: gradeDoPeriodo(s), arquivo: String(d.ANO),
      },
    };
  }

  function historiaDosMarcos() {
    const alcancados = d.MARCOS.filter(marco => marco.i != null);
    const ultimo = alcancados[alcancados.length - 1];
    return {
      chave: 'marcos', nome: 'Marcos', miolo: null,
      telas: d.MARCOS.map(marco => () => (marco.i != null
        ? grande({ legenda: 'Marco', numero: marco.numero, titulo: marco.nome, nota: `${d.dataLonga(marco.i)} de ${d.ANO}`, fato: { numero: d.num(marco.i - d.PRIMEIRO), nome: 'dias depois da primeira Frase' } })
        : grande({ legenda: 'Próximo marco', numero: String(marco.faltam), titulo: `dias para ${marco.numero} ${marco.nome}`, nota: `em ${marco.quando}` }))),
      imagem: {
        periodo: 'Marco', valor: ultimo.numero, titulo: ultimo.nome, nota: `${d.dataLonga(ultimo.i)} de ${d.ANO}`,
        serie: d.porSemana(), rotulos: rotulosDosMeses(), destaque: d.colunaDe(ultimo.i),
        grade: alcancados.map(marco => ({ valor: marco.numero, rotulo: marco.nome, nota: d.dataCurta(marco.i) })),
        arquivo: `marco-${ultimo.chave}`,
      },
    };
  }

  // ----- A imagem do fim -----

  function pintarResumo({ canvas, ctx, largura, altura }, c) {
    const margem = 96;
    const util = largura - margem * 2;
    img.caixa(ctx, [0, 0, largura, altura], { fundo: '--veio-surface' });
    img.assinatura(ctx, [margem, 208], 68, { fundo: '--veio-bg' });
    img.escreverQueCaiba(ctx, c.periodo.toUpperCase(), [margem, 372], { cabeEm: util, fonte: 'mono', tam: 36, peso: 700, tinta: '--veio-accent-text', espaco: 4 });

    img.escreverQueCaiba(ctx, c.valor, [margem - 12, 800], { cabeEm: util, fonte: 'mono', tam: 380, peso: 700, tinta: '--veio-accent-text', espaco: -14 });
    img.escrever(ctx, c.titulo, [margem, 924], { tam: 80, peso: 800, espaco: -1.5 });
    img.escreverQueCaiba(ctx, c.nota, [margem, 992], { cabeEm: util, tam: 40, peso: 500, tinta: '--veio-muted' });

    img.faixa(ctx, c.serie, [margem, 1130, util, 150], { rotulos: c.rotulos, destaque: c.destaque ?? null, tamDoRotulo: 26 });

    img.linha(ctx, [margem, 1400], [largura - margem, 1400], { tinta: '--veio-border', espessura: 3 });
    c.grade.forEach((item, i) => {
      const x = margem + (i % 2) * (util / 2);
      const y = 1512 + Math.floor(i / 2) * 170;
      img.escrever(ctx, item.valor, [x, y], { fonte: 'mono', tam: 76, peso: 600 });
      img.escrever(ctx, item.nota ? `${item.rotulo} · ${item.nota}` : item.rotulo, [x, y + 50], { tam: 30, peso: 600, tinta: '--veio-muted' });
    });

    img.escrever(ctx, `desde ${d.desde} de ${d.ANO}`, [margem, altura - 96], { tam: 26, peso: 500, tinta: '--veio-muted' });
    img.escrever(ctx, 'Inglês · Russo', [largura - margem, altura - 96], { tam: 26, peso: 600, tinta: '--veio-muted', alinhar: 'right' });
    canvas.setAttribute('aria-label', `${c.valor} ${c.titulo}, ${c.periodo}.`);
  }

  // ----- O palco -----

  function montarPalco(historias, aoVer) {
    let qualHistoria = 0;
    let qualTela = 0;
    const quadro = img.tela(1080, 1920);
    quadro.canvas.className = 'c-resumo';
    quadro.canvas.setAttribute('role', 'img');

    const trilho = h('div', { class: 'c-trilho' });
    const tela = h('div', { class: 'c-tela' });
    const pe = h('div', { class: 'c-pe' });
    const anterior = botaoIcone('anterior', 'Tela anterior', () => andar(-1));
    const proxima = botaoIcone('proxima', 'Próxima tela', () => andar(1));
    const baixar = botao('veio-botao--primario', 'Baixar imagem', () => img.baixar(quadro.canvas, `perpetualminer-${historias[qualHistoria].imagem.arquivo}.png`), { icone: 'arquivo' });

    const quadroDaTela = h('div', { class: 'c-quadro', on: { click: aoClicarNoQuadro } },
      h('header', { class: 'c-topo' }, trilho, botaoIcone('fechar', 'Fechar', () => fechar())),
      tela);
    const camada = h('div', { class: 'c-palco', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Seu progresso', hidden: true },
      h('div', { class: 'c-cena' }, anterior, quadroDaTela, proxima),
      pe);
    document.body.append(camada);

    const quantasTelas = () => historias[qualHistoria].telas.length + 1;

    function desenhar() {
      const historia = historias[qualHistoria];
      const noFim = qualTela === quantasTelas() - 1;
      trilho.replaceChildren(...Array.from({ length: quantasTelas() }, (_, i) => h('button', {
        type: 'button', class: 'c-trilho__parte', 'data-vista': i <= qualTela ? '' : null, 'aria-current': i === qualTela ? 'step' : null,
        'aria-label': `Tela ${i + 1} de ${quantasTelas()}`, on: { click: () => { qualTela = i; desenhar(); } },
      })));
      tela.dataset.tela = noFim ? 'resumo' : String(qualTela);
      if (noFim) {
        pintarResumo(quadro, historia.imagem);
        tela.replaceChildren(quadro.canvas);
      } else {
        tela.replaceChildren(...historia.telas[qualTela]().filter(Boolean));
      }
      pe.replaceChildren(...(noFim ? [baixar] : []));
      anterior.disabled = qualHistoria === 0 && qualTela === 0;
      proxima.disabled = qualHistoria === historias.length - 1 && noFim;
      aoVer(historia.chave);
    }

    function andar(passo) {
      const alvo = qualTela + passo;
      if (alvo >= 0 && alvo < quantasTelas()) qualTela = alvo;
      else if (passo > 0 && qualHistoria < historias.length - 1) { qualHistoria += 1; qualTela = 0; }
      else if (passo < 0 && qualHistoria > 0) { qualHistoria -= 1; qualTela = 0; }
      else return;
      desenhar();
    }

    function aoClicarNoQuadro(e) {
      if (e.target.closest('button, a')) return;
      const { left, width } = quadroDaTela.getBoundingClientRect();
      andar(e.clientX - left < width * 0.3 ? -1 : 1);
    }

    function aoTeclar(e) {
      if (e.key === 'Escape') fechar();
      if (e.key === 'ArrowRight') andar(1);
      if (e.key === 'ArrowLeft') andar(-1);
    }

    let quemAbriu = null;
    function fechar() {
      camada.hidden = true;
      document.removeEventListener('keydown', aoTeclar);
      if (quemAbriu && quemAbriu.isConnected) quemAbriu.focus();
    }

    raiz.aoMudarTema.push(() => { if (!camada.hidden) desenhar(); });

    return {
      abrir(chave, origem) {
        quemAbriu = origem;
        qualHistoria = historias.findIndex(historia => historia.chave === chave);
        qualTela = 0;
        camada.hidden = false;
        desenhar();
        document.addEventListener('keydown', aoTeclar);
        proxima.focus();
      },
    };
  }

  function montar() {
    const { conteudo } = raiz.montarShell({ atual: 'frases' });
    const { antes } = raiz.montarFrases(conteudo);
    const historias = [historiaDaSemana(), historiaDoMes(), historiaDoAno(), historiaDosMarcos()];

    const circulos = {};
    const palco = montarPalco(historias, (chave) => circulos[chave].setAttribute('data-vista', ''));
    const fileira = h('nav', { class: 'c-fileira', 'aria-label': 'Seu progresso' }, historias.map((historia) => {
      const circulo = h('button', { type: 'button', class: 'c-circulo', 'data-historia': historia.chave, on: { click: () => palco.abrir(historia.chave, circulo) } },
        h('span', { class: 'c-circulo__anel' }, historia.miolo ? h('b', { class: 'proto-num', text: historia.miolo }) : h('i', { class: 'c-circulo__losango' })),
        h('span', { class: 'c-circulo__nome', text: historia.nome }));
      circulos[historia.chave] = circulo;
      return circulo;
    }));
    antes.append(fileira);
  }

  raiz.registrar({ chave: 'c', nome: 'Uma tela por número', montar });
})(globalThis.PROTO = globalThis.PROTO || {});
