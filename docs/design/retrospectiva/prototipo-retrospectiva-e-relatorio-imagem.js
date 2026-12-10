'use strict';
const LARGURA = 1080;
const ALTURA = 1350;
const MARGEM = 84;
const LINHA_DO_PE = 1170;
const corDoTema = (nome) => getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
const ui = (peso, tamanho) => `${peso} ${tamanho}px Manrope, system-ui, sans-serif`;
const mono = (peso, tamanho) => `${peso} ${tamanho}px "JetBrains Mono", ui-monospace, monospace`;
const LETRA = {
  marca: { fonte: ui(500, 36), cor: '--veio-text' },
  marcaForte: { fonte: ui(800, 36), cor: '--veio-text' },
  periodo: { fonte: mono(600, 28), cor: '--veio-muted', alinhar: 'right' },
  titulo: { fonte: ui(800, 76), cor: '--veio-text' },
  mes: { fonte: ui(600, 18), cor: '--veio-muted' },
  heroi: { fonte: mono(700, 220), cor: '--veio-accent-text' },
  rotuloDoHeroi: { fonte: ui(800, 44), cor: '--veio-text' },
  numero: { fonte: mono(700, 92), cor: '--veio-accent-text', altura: 92 },
  numeroGrande: { fonte: mono(700, 124), cor: '--veio-accent-text', altura: 124 },
  rotulo: { fonte: ui(600, 30), cor: '--veio-muted' },
  idiomas: { fonte: ui(700, 34), cor: '--veio-text' },
  serie: { fonte: ui(600, 28), cor: '--veio-muted' },
};

function escrever(c, texto, [x, y], letra) {
  c.font = letra.fonte;
  c.fillStyle = corDoTema(letra.cor);
  c.textAlign = letra.alinhar || 'left';
  c.fillText(texto, x, y);
  return c.measureText(texto).width;
}

function quebrar(c, texto, fonte, largura) {
  c.font = fonte;
  const linhas = [''];
  for (const palavra of texto.split(' ')) {
    const ultima = linhas[linhas.length - 1];
    const tentativa = `${ultima} ${palavra}`.trim();
    if (ultima && c.measureText(tentativa).width > largura) linhas.push(palavra);
    else linhas[linhas.length - 1] = tentativa;
  }
  return linhas;
}

function poligono(c, pontos, cor) {
  c.fillStyle = cor;
  c.beginPath();
  pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
}

function desenharCristal(c, x, y, altura) {
  const e = altura / 100;
  const p = (px, py) => [x + (px - 38) * e, y + (py - 14) * e];
  poligono(c, [p(64, 14), p(64, 114), p(38, 92), p(38, 36)], corDoTema('--cristal-a'));
  poligono(c, [p(64, 14), p(90, 36), p(90, 92), p(64, 114)], corDoTema('--cristal-b'));
  poligono(c, [p(64, 14), p(90, 36), p(64, 46), p(38, 36)], corDoTema('--cristal-c'));
  c.fillStyle = corDoTema('--veio-surface');
  c.fillRect(x - 8 * e, y + 54 * e, 68 * e, 10 * e);
}

function desenharFundo(c) {
  c.fillStyle = corDoTema('--veio-surface');
  c.fillRect(0, 0, LARGURA, ALTURA);
  const brilho = c.createRadialGradient(LARGURA / 2, 0, 0, LARGURA / 2, 0, 900);
  brilho.addColorStop(0, corDoTema('--veio-accent-soft'));
  brilho.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = brilho;
  c.fillRect(0, 0, LARGURA, ALTURA);
}

function desenharCabecalho(c, d) {
  desenharCristal(c, MARGEM, 84, 62);
  const x = MARGEM + 50;
  const largura = escrever(c, 'Perpetual', [x, 132], LETRA.marca);
  escrever(c, 'Miner', [x + largura, 132], LETRA.marcaForte);
  escrever(c, d.periodo, [LARGURA - MARGEM, 130], LETRA.periodo);
  c.fillStyle = corDoTema('--veio-accent');
  c.fillRect(MARGEM, 186, 96, 10);
}

const ENFEITES = {
  calor(c, y) {
    const passo = 17;
    const inicio = (new Date(D.ano, 0, 1).getDay() + 6) % 7;
    ANO.dias.forEach((dia, i) => {
      const n = i + inicio;
      c.fillStyle = corDoTema(`--calor-${dia.nivel}`);
      c.fillRect(MARGEM + Math.floor(n / 7) * passo, y + (n % 7) * passo, passo - 3, passo - 3);
    });
    return 7 * passo;
  },
  ano(c, y) {
    const passo = 27;
    const esquerda = LARGURA - MARGEM - 31 * passo + 4;
    ANO.dias.forEach((dia) => {
      c.fillStyle = corDoTema(`--calor-${dia.nivel}`);
      c.beginPath();
      c.roundRect(esquerda + (dia.d - 1) * passo, y + dia.m * passo, passo - 4, passo - 4, 5);
      c.fill();
    });
    D.nomesDosMeses.forEach((mes, m) => escrever(c, mes, [MARGEM, y + m * passo + 18], LETRA.mes));
    return 12 * passo;
  },
  mes(c, y) {
    const dias = ANO.dias.filter((dia) => dia.m === MES.indice);
    const passo = (LARGURA - 2 * MARGEM) / dias.length;
    dias.forEach((dia, i) => {
      c.fillStyle = corDoTema(`--calor-${dia.nivel}`);
      c.fillRect(MARGEM + i * passo, y, passo - 6, 64);
    });
    return 64;
  },
  veio(c, y) {
    const faixa = 30;
    const meio = LARGURA / 2;
    const maior = Math.max(...D.meses);
    const meia = D.meses.map((n) => 12 + (n / maior) * 300);
    const yDe = (i) => y + faixa * i + faixa / 2;
    D.meses.forEach((_, i) => {
      c.fillStyle = corDoTema(`--rocha-${i % 2 ? 1 : 2}`);
      c.fillRect(MARGEM, y + faixa * i, LARGURA - 2 * MARGEM, faixa);
      escrever(c, D.nomesDosMeses[i], [MARGEM + 14, y + faixa * i + 21], LETRA.mes);
    });
    const esquerda = meia.map((w, i) => [meio - w, yDe(i)]);
    const direita = meia.map((w, i) => [meio + w, yDe(i)]).reverse();
    const fim = y + faixa * 12;
    poligono(c, [[meio - 6, y], ...esquerda, [meio - 12, fim], [meio + 12, fim], ...direita, [meio + 6, y]], corDoTema('--veio-accent'));
    return faixa * 12;
  },
  numero(c, y, d) {
    const largura = escrever(c, d.heroi[0], [MARGEM, y + 190], LETRA.heroi);
    escrever(c, d.heroi[1], [MARGEM + largura + 28, y + 190], LETRA.rotuloDoHeroi);
    return 230;
  },
};

function desenharNumeros(c, numeros, y) {
  const grande = LINHA_DO_PE - y > 620;
  const letra = grande ? LETRA.numeroGrande : LETRA.numero;
  const passo = grande ? 270 : 180;
  const coluna = (LARGURA - 2 * MARGEM) / 2;
  numeros.forEach(([n, rotulo], i) => {
    const x = MARGEM + (i % 2) * coluna;
    const base = y + Math.floor(i / 2) * passo + letra.altura;
    escrever(c, n.toLocaleString('pt-BR'), [x, base], letra);
    escrever(c, rotulo, [x, base + 46], LETRA.rotulo);
  });
}

function desenharPe(c, d, comSerie) {
  c.fillStyle = corDoTema('--veio-border');
  c.fillRect(MARGEM, LINHA_DO_PE, LARGURA - 2 * MARGEM, 2);
  escrever(c, d.idiomas, [MARGEM, 1236], LETRA.idiomas);
  if (comSerie) escrever(c, `mais minerada: ${d.serie}`, [MARGEM, 1288], LETRA.serie);
}

function desenharImagem(tela, d, comSerie) {
  const c = tela.getContext('2d');
  tela.width = LARGURA;
  tela.height = ALTURA;
  desenharFundo(c);
  desenharCabecalho(c, d);
  const titulo = quebrar(c, d.titulo, LETRA.titulo.fonte, LARGURA - 2 * MARGEM);
  titulo.forEach((linha, i) => escrever(c, linha, [MARGEM, 310 + i * 86], LETRA.titulo));
  const depoisDoTitulo = 310 + (titulo.length - 1) * 86 + 56;
  const y = d.enfeite ? depoisDoTitulo + ENFEITES[d.enfeite](c, depoisDoTitulo, d) + 40 : depoisDoTitulo + 110;
  desenharNumeros(c, d.numeros, y);
  desenharPe(c, d, comSerie);
}

const numerosDoAno = () => [
  ...(comTotal() ? [[D.frases, 'Frases']] : []),
  [D.termosNovos, 'Termos novos'], [D.cartoes, 'Cartões no Anki'], [D.anki.maduro, 'palavras Maduras'], [ANO.sequencia, 'dias seguidos'],
].slice(0, 4);
const numerosDoMes = () => [
  ...(comTotal() ? [[MES.frases, 'Frases']] : []),
  [MES.termosNovos, 'Termos novos'], [MES.cartoes, 'Cartões no Anki'], [MES.diasAtivos, 'dias com mineração'], [ANO.sequencia, 'dias seguidos'],
].slice(0, 4);
const doAno = (arquivo, titulo, enfeite) => ({ arquivo, titulo, enfeite, periodo: String(D.ano), numeros: numerosDoAno(), serie: D.titulos[0][0] });
const IMAGENS = {
  'retro-a': () => doAno(`seu-ano-minerado-${D.ano}`, 'Seu ano minerado'),
  'retro-ab': () => doAno(`seu-ano-minerado-${D.ano}`, 'Seu ano minerado', 'ano'),
  'retro-b': () => doAno(`a-lavra-de-${D.ano}`, `A lavra de ${D.ano}`, 'calor'),
  'retro-c': () => doAno(`o-veio-de-${D.ano}`, 'O veio que você abriu', 'veio'),
  'retro-mes': () => ({ arquivo: `${MES.nome.toLowerCase()}-${D.ano}`, titulo: `${MES.nome} de ${D.ano}`, enfeite: 'mes', periodo: 'do mês', numeros: numerosDoMes(), serie: MES.titulo[0] }),
  marco: (i) => {
    const m = MARCOS[i];
    return { arquivo: `marco-${m.nome.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, titulo: m.titulo, enfeite: 'numero', heroi: [m.numero.toLocaleString('pt-BR'), m.rotulo], periodo: m.quando, numeros: m.numeros, serie: D.titulos[0][0] };
  },
};

function dadosDaImagem(id) {
  const [nome, indice] = id.split(':');
  return { ...IMAGENS[nome](Number(indice)), idiomas: D.idiomas.map(([idioma]) => idioma).join(' · ') };
}

function pintarImagem(tela) {
  const d = dadosDaImagem(tela.dataset.imagemDe);
  const deixar = $('[data-deixar-serie]', tela.closest('.imagem'));
  const pintar = () => desenharImagem(tela, d, deixar.checked);
  pintar();
  Promise.all([document.fonts.load(LETRA.titulo.fonte), document.fonts.load(LETRA.numero.fonte)]).then(pintar);
}

const moldeDaImagem = (id) => `<div class="imagem"><canvas class="imagem-tela" data-imagem-de="${id}" role="img" aria-label="A imagem para baixar, só com números e Idiomas"></canvas>
  <label class="deixar"><input type="checkbox" class="veio-checkbox" data-deixar-serie> Mostrar o nome da série mais minerada</label></div>`;

function baixarImagem(tela) {
  const nome = `perpetualminer-${dadosDaImagem(tela.dataset.imagemDe).arquivo}.png`;
  tela.toBlob((blob) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = nome;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    if (tela.closest('dialog')) tela.closest('dialog').close();
    avisar(`Baixada: ${nome}. A imagem foi feita neste computador.`);
  });
}

function abrirImagem(id) {
  const dialogo = $('#dialogo-imagem');
  $('#imagem-lugar').innerHTML = moldeDaImagem(id);
  dialogo.showModal();
  pintarImagem($('canvas', dialogo));
}

document.addEventListener('change', (e) => {
  if (e.target.matches('[data-deixar-serie]')) pintarImagem($('canvas', e.target.closest('.imagem')));
});
document.addEventListener('click', (e) => {
  const abre = e.target.closest('[data-imagem]');
  const baixa = e.target.closest('[data-baixar]');
  const fecha = e.target.closest('[data-fechar-dialogo]');
  if (abre) abrirImagem(abre.dataset.imagem);
  if (baixa) baixarImagem($('canvas', $(baixa.dataset.baixar)));
  if (fecha) fecha.closest('dialog').close();
});
