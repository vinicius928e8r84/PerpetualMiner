'use strict';

const anguloDoDia = (i) => -Math.PI / 2 + (i + 0.5) / ANO.dias.length * Math.PI * 2;
const indiceDoDia = (m, d) => ANO.dias.findIndex((dia) => dia.m === m && dia.d === d);
const noAnel = (anel, angulo, raio) => [anel.cx + Math.cos(angulo) * raio, anel.cy + Math.sin(angulo) * raio];

function medidasDoAnel(caixa) {
  const raio = Math.min(caixa.l, caixa.a) / 2;
  return { cx: caixa.x + caixa.l / 2, cy: caixa.y + caixa.a / 2, raio, dentro: raio * 0.58, fora: raio * 0.88 };
}

function forcaDoDia(dia, vazio) {
  if (vazio) return 0;
  return dia.n ? 0.16 + 0.84 * Math.sqrt(dia.n / ANO.maior) : 0;
}

function corDoTraco(t, dia, forca) {
  if (!forca) return t.cor(dia.futuro ? '--veio-border' : '--veio-border-strong');
  return entre(t, '--veio-surface', '--veio-accent', 0.4 + 0.6 * forca);
}

function tracoDoDia(t, anel, i, vazio) {
  const dia = ANO.dias[i];
  const forca = forcaDoDia(dia, vazio);
  const ate = anel.dentro + Math.max(anel.raio * 0.012, (anel.fora - anel.dentro) * forca);
  const angulo = anguloDoDia(i);
  linha(t, noAnel(anel, angulo, anel.dentro), noAnel(anel, angulo, ate), { cor: corDoTraco(t, dia, forca), largura: anel.dentro * 0.0105, ponta: 'round' });
}

function mesesDoAnel(t, anel) {
  const letra = { fonte: mono(600, Math.round(anel.raio * 0.062)), cor: '--veio-muted', alinhar: 'center' };
  MESES.forEach((mes, m) => {
    const meio = anguloDoDia(indiceDoDia(m, 15));
    const [x, y] = noAnel(anel, meio, anel.raio * 0.95);
    escrever(t, mes[0].toUpperCase(), [x, y + anel.raio * 0.022], letra);
    const inicio = anguloDoDia(indiceDoDia(m, 1) - 0.5);
    linha(t, noAnel(anel, inicio, anel.dentro * 0.9), noAnel(anel, inicio, anel.dentro * 0.95), { cor: t.cor('--veio-border-strong'), largura: anel.raio * 0.006 });
  });
}

function sequenciaDoAnel(t, anel) {
  const { mes, de, ate } = D.sequencia;
  const c = t.c;
  c.strokeStyle = t.cor('--veio-accent');
  c.lineWidth = anel.raio * 0.022;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(anel.cx, anel.cy, anel.dentro * 0.9, anguloDoDia(indiceDoDia(mes, de)), anguloDoDia(indiceDoDia(mes, ate)));
  c.stroke();
}

function melhorDiaDoAnel(t, anel) {
  const angulo = anguloDoDia(indiceDoDia(D.melhorDia.mes, D.melhorDia.dia));
  const lugar = noAnel(anel, angulo, anel.dentro * 0.9);
  losango(t, lugar, anel.raio * 0.04, t.cor('--veio-surface'));
  losango(t, lugar, anel.raio * 0.026, t.cor('--veio-text'));
}

function desenharAnel(t, caixa, estado) {
  const anel = medidasDoAnel(caixa);
  ANO.dias.forEach((_, i) => tracoDoDia(t, anel, i, estado === 'vazio'));
  mesesDoAnel(t, anel);
  if (estado !== 'sequencia') return anel;
  sequenciaDoAnel(t, anel);
  melhorDiaDoAnel(t, anel);
  return anel;
}
