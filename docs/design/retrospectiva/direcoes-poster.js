'use strict';

const POSTER = { l: 1080, a: 1350, margem: 84, pe: 1170 };
const DIREITA = POSTER.l - POSTER.margem;
const MEIO = POSTER.l / 2;
const LETRA = {
  marca: { fonte: ui(500, 34), cor: '--veio-text' },
  marcaForte: { fonte: ui(800, 34), cor: '--veio-text' },
  ano: { fonte: mono(600, 30), cor: '--veio-muted', alinhar: 'right' },
  titulo: { fonte: ui(800, 68), cor: '--veio-text' },
  tituloGrande: { fonte: ui(800, 104), cor: '--veio-text' },
  heroi: { fonte: mono(700, 210), cor: '--veio-accent-text' },
  rotuloDoHeroi: { fonte: ui(800, 46), cor: '--veio-text' },
  numero: { fonte: mono(700, 60), cor: '--veio-accent-text' },
  rotulo: { fonte: ui(600, 23), cor: '--veio-muted' },
  linha: { fonte: ui(600, 31), cor: '--veio-text' },
  valor: { fonte: mono(700, 34), cor: '--veio-text', alinhar: 'right' },
  legenda: { fonte: ui(600, 23), cor: '--veio-muted', alinhar: 'center' },
  nomeDaGema: { fonte: ui(700, 24), cor: '--veio-text', alinhar: 'center' },
  idiomas: { fonte: ui(700, 34), cor: '--veio-text' },
  periodo: { fonte: mono(600, 25), cor: '--veio-muted', alinhar: 'right' },
  serie: { fonte: ui(600, 27), cor: '--veio-muted' },
  centro: { fonte: mono(700, 128), cor: '--veio-accent-text', alinhar: 'center' },
  rotuloDoCentro: { fonte: ui(700, 28), cor: '--veio-muted', alinhar: 'center' },
  carimbo: { fonte: mono(700, 23), cor: '--veio-accent-text', alinhar: 'center' },
  carimboForte: { fonte: mono(700, 64), cor: '--veio-accent-text', alinhar: 'center' },
};

const PERIODO_DO_ANO = '3 jan a 13 dez';
const NUMEROS_DO_POSTER = () => [
  [D.termosNovos, 'Termos novos'],
  [D.cartoes, 'Cartões no Anki'],
  [D.anki.maduro, 'palavras Maduras'],
  [D.sequencia.dias, 'dias seguidos'],
];
const LINHAS_DA_FICHA = () => [
  ['Cartões no Anki', D.cartoes],
  ['palavras Maduras', D.anki.maduro],
  [`amadureceram em ${D.ano}`, D.doEstudo.amadureceram],
  ['dias com mineração', D.diasAtivos],
  ['dias seguidos, a maior sequência', D.sequencia.dias],
];

function fundoDoPoster(t) {
  t.c.fillStyle = t.cor('--veio-surface');
  t.c.fillRect(0, 0, POSTER.l, POSTER.a);
}

function cabecalhoDoPoster(t) {
  marcaDoCristal(t, [POSTER.margem, 80], 60);
  const x = POSTER.margem + 50;
  const largura = escrever(t, 'Perpetual', [x, 126], LETRA.marca);
  escrever(t, 'Miner', [x + largura, 126], LETRA.marcaForte);
  escrever(t, String(D.ano), [DIREITA, 124], LETRA.ano);
}

function peDoPoster(t, comSerie) {
  linha(t, [POSTER.margem, POSTER.pe], [DIREITA, POSTER.pe], { cor: t.cor('--veio-border'), largura: 2 });
  escrever(t, D.idiomas.map(([nome]) => nome).join(' · '), [POSTER.margem, 1238], LETRA.idiomas);
  escrever(t, PERIODO_DO_ANO, [DIREITA, 1236], LETRA.periodo);
  if (comSerie) escrever(t, `mais minerada: ${D.titulos[0][0]}`, [POSTER.margem, 1288], LETRA.serie);
}

function numerosDoPoster(t, y) {
  const numeros = NUMEROS_DO_POSTER();
  const coluna = (POSTER.l - 2 * POSTER.margem) / numeros.length;
  numeros.forEach(([n, rotulo], i) => {
    const x = POSTER.margem + i * coluna;
    escreverNumero(t, n, [x, y], LETRA.numero);
    escrever(t, rotulo, [x, y + 38], LETRA.rotulo);
  });
}

function tituloEmUmaLinha(t) {
  escrever(t, 'Seu ano minerado', [POSTER.margem, 262], LETRA.titulo);
}

function molduraDaFicha(t) {
  const folga = 40;
  t.c.strokeStyle = t.cor('--veio-border');
  t.c.lineWidth = 2;
  t.c.strokeRect(folga, folga, POSTER.l - 2 * folga, POSTER.a - 2 * folga);
  [[folga, folga], [POSTER.l - folga, folga], [folga, POSTER.a - folga], [POSTER.l - folga, POSTER.a - folga]]
    .forEach((canto) => losango(t, canto, 9, t.cor('--veio-accent')));
}

function carimboDaFicha(t) {
  const c = t.c;
  c.save();
  c.translate(826, 356);
  c.rotate(-0.13);
  c.strokeStyle = t.cor('--veio-accent-text');
  c.lineWidth = 4;
  c.beginPath();
  c.roundRect(-158, -92, 316, 184, 18);
  c.stroke();
  c.lineWidth = 1.5;
  c.beginPath();
  c.roundRect(-146, -80, 292, 160, 10);
  c.stroke();
  escrever(t, 'MINERADO EM', [0, -34], LETRA.carimbo);
  escrever(t, String(D.ano), [0, 30], LETRA.carimboForte);
  escrever(t, PERIODO_DO_ANO.toUpperCase(), [0, 64], LETRA.carimbo);
  c.restore();
}

function linhaDaFicha(t, [rotulo, valor], y) {
  const fimDoRotulo = POSTER.margem + escrever(t, rotulo, [POSTER.margem, y], LETRA.linha);
  const inicioDoValor = DIREITA - escreverNumero(t, valor, [DIREITA, y], LETRA.valor);
  linha(t, [fimDoRotulo + 18, y - 9], [inicioDoValor - 18, y - 9], { cor: t.cor('--veio-border-strong'), largura: 3, ponta: 'round', pontilhado: [0.1, 12] });
}

function corpoDaFicha(t) {
  molduraDaFicha(t);
  escrever(t, 'Seu ano', [POSTER.margem, 318], LETRA.tituloGrande);
  escrever(t, 'minerado', [POSTER.margem, 424], LETRA.tituloGrande);
  t.c.fillStyle = t.cor('--veio-accent');
  t.c.fillRect(POSTER.margem, 462, 96, 10);
  carimboDaFicha(t);
  escreverNumero(t, D.termosNovos, [POSTER.margem - 8, 706], LETRA.heroi);
  escrever(t, 'Termos novos', [POSTER.margem, 776], LETRA.rotuloDoHeroi);
  LINHAS_DA_FICHA().forEach((item, i) => linhaDaFicha(t, item, 876 + i * 63));
}

function corpoDoCristal(t) {
  tituloEmUmaLinha(t);
  const gemas = desenharCristais(t, { x: 140, y: 310, l: 800, a: 560 }, 'ouro');
  gemas.forEach((gema) => escrever(t, gema.nome, [gema.x, gema.chao + 46], LETRA.nomeDaGema));
  escrever(t, 'um cristal por Idioma · uma camada por mês · o ouro é o que já amadureceu', [MEIO, 968], LETRA.legenda);
  numerosDoPoster(t, 1070);
}

function corpoDoAnel(t) {
  tituloEmUmaLinha(t);
  const anel = desenharAnel(t, { x: 190, y: 300, l: 700, a: 640 }, 'sequencia');
  escreverNumero(t, D.diasAtivos, [anel.cx, anel.cy + 30], LETRA.centro);
  escrever(t, 'dias com', [anel.cx, anel.cy + 76], LETRA.rotuloDoCentro);
  escrever(t, 'mineração', [anel.cx, anel.cy + 110], LETRA.rotuloDoCentro);
  escrever(t, 'cada traço é um dia · o arco é a maior sequência', [MEIO, 978], LETRA.legenda);
  numerosDoPoster(t, 1070);
}

const CORPOS_DO_POSTER = { a: corpoDaFicha, b: corpoDoCristal, c: corpoDoAnel };

function desenharPoster(t, variante, comSerie) {
  fundoDoPoster(t);
  cabecalhoDoPoster(t);
  CORPOS_DO_POSTER[variante](t);
  peDoPoster(t, comSerie);
}
