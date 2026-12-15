'use strict';

// PROTÓTIPO DESCARTÁVEL (#1055). A imagem para baixar é desenhada aqui, na máquina, em um <canvas>:
// nada sai para a rede. As cores e as fontes vêm dos tokens da Base Veio, lidos da página.

(function (raiz) {
  const tinta = token => getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const cor = valor => (valor.startsWith('--') ? tinta(valor) : valor);
  const familia = qual => tinta(qual === 'mono' ? '--veio-fonte-mono' : '--veio-fonte-ui');

  function tela(largura, altura) {
    const canvas = document.createElement('canvas');
    canvas.width = largura;
    canvas.height = altura;
    return { canvas, ctx: canvas.getContext('2d'), largura, altura };
  }

  function preparar(ctx, { fonte = 'ui', tam = 32, peso = 600, espaco = 0 } = {}) {
    ctx.font = `${peso} ${tam}px ${familia(fonte)}`;
    ctx.letterSpacing = `${espaco}px`;
  }

  function medir(ctx, texto, opcoes) {
    preparar(ctx, opcoes);
    return ctx.measureText(texto).width;
  }

  // Nesta página um ponto é [x, y] e um retângulo é [x, y, largura, altura].
  function escrever(ctx, texto, [x, y], opcoes = {}) {
    const { tinta: qual = '--veio-text', alinhar = 'left', base = 'alphabetic', alfa = 1 } = opcoes;
    preparar(ctx, opcoes);
    ctx.save();
    ctx.globalAlpha = alfa;
    ctx.fillStyle = cor(qual);
    ctx.textAlign = alinhar;
    ctx.textBaseline = base;
    ctx.fillText(texto, x, y);
    ctx.restore();
    return ctx.measureText(texto).width;
  }

  // Diminui o corpo até o texto caber em opcoes.cabeEm: um número grande não pode vazar da imagem.
  function escreverQueCaiba(ctx, texto, ponto, opcoes) {
    let tam = opcoes.tam;
    while (tam > 12 && medir(ctx, texto, { ...opcoes, tam }) > opcoes.cabeEm) tam -= 4;
    escrever(ctx, texto, ponto, { ...opcoes, tam });
    return tam;
  }

  function quebrar(ctx, texto, larguraMaxima, opcoes) {
    preparar(ctx, opcoes);
    const linhas = [''];
    for (const palavra of texto.split(' ')) {
      const atual = linhas[linhas.length - 1];
      const tentativa = atual ? `${atual} ${palavra}` : palavra;
      if (atual && ctx.measureText(tentativa).width > larguraMaxima) linhas.push(palavra);
      else linhas[linhas.length - 1] = tentativa;
    }
    return linhas.filter(Boolean);
  }

  function pintarOCaminho(ctx, { fundo, borda, espessura = 2 }) {
    if (fundo) {
      ctx.fillStyle = cor(fundo);
      ctx.fill();
    }
    if (borda) {
      ctx.strokeStyle = cor(borda);
      ctx.lineWidth = espessura;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  function caixa(ctx, retangulo, estilo = {}) {
    ctx.save();
    ctx.globalAlpha = estilo.alfa ?? 1;
    ctx.beginPath();
    ctx.roundRect(...retangulo, estilo.raio ?? 0);
    pintarOCaminho(ctx, estilo);
    ctx.restore();
  }

  function linha(ctx, de, ate, { tinta: qual = '--veio-border', espessura = 2, tracejado = [], alfa = 1 } = {}) {
    ctx.save();
    ctx.globalAlpha = alfa;
    ctx.strokeStyle = cor(qual);
    ctx.lineWidth = espessura;
    ctx.setLineDash(tracejado);
    ctx.beginPath();
    ctx.moveTo(...de);
    ctx.lineTo(...ate);
    ctx.stroke();
    ctx.restore();
  }

  function poligono(ctx, pontos, estilo = {}) {
    ctx.save();
    ctx.globalAlpha = estilo.alfa ?? 1;
    ctx.beginPath();
    ctx.moveTo(...pontos[0]);
    pontos.slice(1).forEach(ponto => ctx.lineTo(...ponto));
    ctx.closePath();
    pintarOCaminho(ctx, estilo);
    ctx.restore();
  }

  const losango = (ctx, [cx, cy], r, estilo) => poligono(ctx, [[cx, cy - r], [cx + r, cy], [cx, cy + r], [cx - r, cy]], estilo);

  // A marca Veio (veio/icones/icone.svg) redesenhada: carregar o SVG do arquivo sujaria o canvas e travaria o download.
  function cristal(ctx, [x, y], tam, { fundo = '--veio-surface' } = {}) {
    const e = tam / 128;
    const p = pontos => pontos.map(([px, py]) => [x + px * e, y + py * e]);
    caixa(ctx, [x, y, tam, tam], { raio: 28 * e, fundo });
    const esquerda = p([[64, 14], [64, 114], [38, 92], [38, 36]]);
    const direita = p([[64, 14], [90, 36], [90, 92], [64, 114]]);
    const topo = p([[64, 14], [90, 36], [64, 46], [38, 36]]);
    poligono(ctx, esquerda, { fundo: '--veio-accent' });
    poligono(ctx, esquerda, { fundo: '--veio-brilho', alfa: 0.7 });
    poligono(ctx, direita, { fundo: '--veio-accent' });
    poligono(ctx, direita, { fundo: '--veio-accent-ink', alfa: 0.16 });
    poligono(ctx, topo, { fundo: '--veio-accent' });
    poligono(ctx, topo, { fundo: '--veio-brilho', alfa: 1 });
    caixa(ctx, [x + 30 * e, y + 68 * e, 68 * e, 10 * e], { fundo });
  }

  function assinatura(ctx, [x, y], tam, { tinta: qual = '--veio-text', fundo } = {}) {
    cristal(ctx, [x, y - tam * 0.74], tam, { fundo });
    const inicio = x + tam * 1.28;
    const corpo = tam * 0.56;
    const largura = escrever(ctx, 'Perpetual', [inicio, y], { tam: corpo, peso: 500, espaco: -corpo * 0.02, tinta: qual });
    escrever(ctx, 'Miner', [inicio + largura, y], { tam: corpo, peso: 800, espaco: -corpo * 0.02, tinta: qual });
  }

  const ESTILO_DA_BARRA = {
    cheia: { fundo: '--veio-accent', alfa: 1 },
    apagada: { fundo: '--veio-border-strong', alfa: 0.5 },
    vazia: { fundo: '--veio-border-strong', alfa: 0.45 },
  };

  function estadoDaBarra(valor, i, destaque) {
    if (!valor) return 'vazia';
    return i > (destaque ?? Infinity) ? 'apagada' : 'cheia';
  }

  // Uma fileira de barras (dias ou semanas), com rótulos embaixo e um losango no destaque.
  function faixa(ctx, valores, [x, y, largura, altura], { destaque = null, rotulos = [], tamDoRotulo = 24 } = {}) {
    const maior = Math.max(...valores, 1);
    const passo = largura / valores.length;
    const grossura = Math.max(4, passo * 0.62);
    valores.forEach((v, i) => {
      const a = v ? Math.max(8, (v / maior) * altura) : 6;
      caixa(ctx, [x + i * passo, y + altura - a, grossura, a], { raio: 3, ...ESTILO_DA_BARRA[estadoDaBarra(v, i, destaque)] });
    });
    if (destaque != null) losango(ctx, [x + destaque * passo + grossura / 2, y - 26], 13, { fundo: '--veio-accent' });
    const doRotulo = { fonte: 'mono', tam: tamDoRotulo, peso: 500, tinta: '--veio-muted' };
    rotulos.forEach(({ texto, posicao }) => escrever(ctx, texto, [x + posicao * passo, y + altura + tamDoRotulo * 1.7], doRotulo));
  }

  let fontes = null;
  function fontesProntas() {
    if (fontes) return fontes;
    const amostra = 'Aé Кухня 0123';
    const pedidos = [
      ...[500, 600, 700, 800].map(peso => `${peso} 40px Manrope`),
      ...[500, 600, 700].map(peso => `${peso} 40px "JetBrains Mono"`),
    ].map(fonte => document.fonts.load(fonte, amostra));
    const espera = new Promise(pronto => setTimeout(pronto, 2500));
    fontes = Promise.race([Promise.all(pedidos), espera]).catch(() => {});
    return fontes;
  }

  function baixar(canvas, nome) {
    canvas.toBlob((arquivo) => {
      const ligacao = document.createElement('a');
      ligacao.href = URL.createObjectURL(arquivo);
      ligacao.download = nome;
      document.body.append(ligacao);
      ligacao.click();
      ligacao.remove();
      setTimeout(() => URL.revokeObjectURL(ligacao.href), 4000);
      raiz.toast(`Imagem baixada: ${nome}`);
    }, 'image/png');
  }

  raiz.imagem = { tinta, tela, medir, escrever, escreverQueCaiba, quebrar, caixa, linha, poligono, losango, cristal, assinatura, faixa, fontesProntas, baixar };
})(globalThis.PROTO = globalThis.PROTO || {});
