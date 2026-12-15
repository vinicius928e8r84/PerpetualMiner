'use strict';

const APERTO_DO_PONTO = 0.5;
const ui = (peso, tamanho) => `${peso} ${tamanho}px Manrope, system-ui, sans-serif`;
const mono = (peso, tamanho) => `${peso} ${tamanho}px "JetBrains Mono", ui-monospace, monospace`;
const numeroBr = (n) => n.toLocaleString('pt-BR');
const textoDoNumero = (n) => (typeof n === 'number' ? numeroBr(n) : n);

function canais(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

function misturar(a, b, quanto) {
  const de = canais(a);
  const para = canais(b);
  const canal = (i) => Math.round(de[i] + (para[i] - de[i]) * quanto);
  return `rgb(${canal(0)}, ${canal(1)}, ${canal(2)})`;
}

const entre = (t, a, b, quanto) => misturar(t.cor(a), t.cor(b), quanto);

function escrever(t, texto, [x, y], letra) {
  t.c.font = letra.fonte;
  t.c.fillStyle = t.cor(letra.cor);
  t.c.textAlign = letra.alinhar || 'left';
  t.c.fillText(texto, x, y);
  return t.c.measureText(texto).width;
}

function larguraDoNumero(t, n, letra) {
  const texto = textoDoNumero(n);
  t.c.font = letra.fonte;
  const cela = t.c.measureText('0').width;
  const pontos = texto.split('.').length - 1;
  return t.c.measureText(texto).width - pontos * cela * (1 - APERTO_DO_PONTO);
}

function escreverNumero(t, n, [x, y], letra) {
  const largura = larguraDoNumero(t, n, letra);
  const cela = t.c.measureText('0').width;
  let cursor = { left: x, center: x - largura / 2, right: x - largura }[letra.alinhar || 'left'];
  t.c.fillStyle = t.cor(letra.cor);
  t.c.textAlign = 'left';
  textoDoNumero(n).split('.').forEach((parte, i) => {
    if (i) {
      t.c.fillText('.', cursor - cela * (1 - APERTO_DO_PONTO) / 2, y);
      cursor += cela * APERTO_DO_PONTO;
    }
    t.c.fillText(parte, cursor, y);
    cursor += t.c.measureText(parte).width;
  });
  return largura;
}

function tracar(c, pontos) {
  c.beginPath();
  pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
}

function poligono(t, pontos, cor) {
  t.c.fillStyle = cor;
  tracar(t.c, pontos);
  t.c.fill();
}

function losango(t, [x, y], raio, cor) {
  poligono(t, [[x, y - raio], [x + raio, y], [x, y + raio], [x - raio, y]], cor);
}

function linha(t, [x1, y1], [x2, y2], traco) {
  const c = t.c;
  c.strokeStyle = traco.cor;
  c.lineWidth = traco.largura;
  c.lineCap = traco.ponta || 'butt';
  c.setLineDash(traco.pontilhado || []);
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
  c.setLineDash([]);
}

function marcaDoCristal(t, [x, y], altura) {
  const e = altura / 100;
  const p = (px, py) => [x + (px - 38) * e, y + (py - 14) * e];
  poligono(t, [p(64, 14), p(64, 114), p(38, 92), p(38, 36)], t.cor('--cristal-luz'));
  poligono(t, [p(64, 14), p(90, 36), p(90, 92), p(64, 114)], t.cor('--cristal-sombra'));
  poligono(t, [p(64, 14), p(90, 36), p(64, 46), p(38, 36)], t.cor('--cristal-topo'));
  t.c.fillStyle = t.cor('--veio-surface');
  t.c.fillRect(x - 8 * e, y + 54 * e, 68 * e, 10 * e);
}
