'use strict';

const GEMA = { meia: 0.26, ombro: 0.28, quina: 0.18, queda: 0.1, corpo: 0.68 };
const ARRANJOS = {
  1: [[0.5, 0]],
  2: [[0.4, -0.07], [0.69, 0.2]],
  3: [[0.5, 0], [0.22, -0.24], [0.78, 0.22]],
};

function silhuetaDaGema(h) {
  const w = h * GEMA.meia;
  const ombro = h * GEMA.ombro;
  return [[0, -h / 2], [w, -ombro], [w, ombro], [0, h / 2], [-w, ombro], [-w, -ombro]];
}

function camadasDaGema(valores, h) {
  const total = valores.reduce((a, b) => a + b, 0);
  let base = h / 2;
  return valores.map((valor, m) => {
    const topo = base - h * GEMA.corpo * valor / total;
    const camada = { m, topo, base };
    base = topo;
    return camada;
  });
}

function pintarCamada(t, camada, h, cores) {
  const w = h * GEMA.meia;
  const queda = h * GEMA.queda;
  const { topo, base } = camada;
  poligono(t, [[-w, topo - queda], [0, topo], [0, base], [-w, base - queda]], cores.luz);
  poligono(t, [[0, topo], [w, topo - queda], [w, base - queda], [0, base]], cores.sombra);
}

function riscoDaCamada(t, camada, h) {
  const w = h * GEMA.meia;
  const queda = h * GEMA.queda;
  const c = t.c;
  c.strokeStyle = t.cor('--veio-surface');
  c.lineWidth = Math.max(1, h * 0.007);
  c.beginPath();
  c.moveTo(-w, camada.topo - queda);
  c.lineTo(0, camada.topo);
  c.lineTo(w, camada.topo - queda);
  c.stroke();
}

const pedra = (t, quanto) => entre(t, '--veio-surface', '--veio-text', quanto);
const acender = (t, quanto) => ({
  luz: misturar(t.cor('--pedra-luz'), t.cor('--cristal-luz'), quanto),
  sombra: misturar(t.cor('--pedra-sombra'), t.cor('--cristal-sombra'), quanto),
});

const CORES_DA_CAMADA = {
  rocha: (t) => ({ luz: pedra(t, 0.13), sombra: pedra(t, 0.07) }),
  camadas: (t, m) => ({ luz: pedra(t, m % 2 ? 0.4 : 0.31), sombra: pedra(t, m % 2 ? 0.23 : 0.16) }),
  ritmo: (t, m) => (m === D.melhorDia.mes ? acender(t, 1) : CORES_DA_CAMADA.camadas(t, m)),
  ouro: (t, m) => acender(t, Math.pow(D.madurasPorMes[m] / D.cartoesPorMes[m], 0.75)),
};

function topoDaGema(t, h, estado) {
  const w = h * GEMA.meia;
  const rocha = estado === 'rocha';
  const ponta = [0, -h / 2];
  const quina = [0, -h * GEMA.quina];
  poligono(t, [ponta, quina, [-w, -h * GEMA.ombro]], rocha ? pedra(t, 0.2) : t.cor('--pedra-topo-luz'));
  poligono(t, [ponta, [w, -h * GEMA.ombro], quina], rocha ? pedra(t, 0.15) : t.cor('--pedra-topo-sombra'));
}

function desenharGema(t, gema, estado) {
  const c = t.c;
  const camadas = camadasDaGema(gema.valores, gema.h);
  c.save();
  c.translate(gema.x, gema.y);
  c.rotate(gema.angulo);
  tracar(c, silhuetaDaGema(gema.h));
  c.clip();
  camadas.forEach((camada) => pintarCamada(t, camada, gema.h, CORES_DA_CAMADA[estado](t, camada.m)));
  if (estado !== 'rocha') camadas.forEach((camada) => riscoDaCamada(t, camada, gema.h));
  topoDaGema(t, gema.h, estado);
  c.restore();
}

function sombraDaGema(t, gema) {
  t.c.fillStyle = t.cor('--veio-bg');
  t.c.beginPath();
  t.c.ellipse(gema.x, gema.chao, gema.h * 0.24, gema.h * 0.028, 0, 0, Math.PI * 2);
  t.c.fill();
}

function gemasDoAno(caixa) {
  const maior = D.idiomas[0][1];
  const arranjo = ARRANJOS[Math.min(D.idiomas.length, 3)];
  return arranjo.map(([lugar, angulo], i) => {
    const h = caixa.a * 0.9 * Math.max(0.5, Math.sqrt(D.idiomas[i][1] / maior));
    const chao = caixa.y + caixa.a * 0.96;
    return { nome: D.idiomas[i][0], x: caixa.x + caixa.l * lugar, y: chao - h * 0.53, chao, h, angulo, valores: D.mesesPorIdioma[i] };
  });
}

function desenharCristais(t, caixa, estado) {
  const gemas = gemasDoAno(caixa);
  gemas.forEach((gema) => sombraDaGema(t, gema));
  gemas.forEach((gema) => desenharGema(t, gema, estado));
  return gemas;
}
