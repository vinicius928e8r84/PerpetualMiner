'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../lib/procura-da-legenda.js');
const { ProcuraDaLegenda } = globalThis.PerpetualMiner;
const { ESTADO, JANELA_DO_VIDEO_TOCANDO_MS, LEITURA_A_CADA_MS } = ProcuraDaLegenda;

function procura() {
  const mudancas = [];
  const p = ProcuraDaLegenda.criar({ aoMudar: estado => mudancas.push(estado) });
  return { p, mudancas };
}

const leiturasDe = (p, ms, { achou = false, tocando = true } = {}) => {
  for (let passou = 0; passou < ms; passou += LEITURA_A_CADA_MS) p.leu({ achou, tocando, passouMs: LEITURA_A_CADA_MS });
};

{
  const { p, mudancas } = procura();
  assert.strictEqual(p.estado(), ESTADO.PROCURANDO, 'começa procurando: o botão normal fica');
  p.tentouMinerar({ achou: false });
  assert.strictEqual(p.estado(), ESTADO.SEM_FONTE, 'uma tentativa sem legenda nos três leitores termina a procura');
  assert.deepStrictEqual(mudancas, [ESTADO.SEM_FONTE]);
  p.tentouMinerar({ achou: false });
  assert.deepStrictEqual(mudancas, [ESTADO.SEM_FONTE], 'outra tentativa sem legenda não avisa de novo');
  console.log('ok: uma tentativa de minerar sem legenda termina a procura sem fonte');
}

{
  const { p, mudancas } = procura();
  leiturasDe(p, JANELA_DO_VIDEO_TOCANDO_MS - LEITURA_A_CADA_MS);
  assert.strictEqual(p.estado(), ESTADO.PROCURANDO, 'antes dos 60 s de vídeo tocando, ainda procura');
  leiturasDe(p, 10 * 60_000, { tocando: false });
  assert.strictEqual(p.estado(), ESTADO.PROCURANDO, 'o vídeo parado não conta');
  leiturasDe(p, LEITURA_A_CADA_MS);
  assert.strictEqual(p.estado(), ESTADO.SEM_FONTE, 'aos 60 s de vídeo tocando sem legenda, a procura termina');
  assert.deepStrictEqual(mudancas, [ESTADO.SEM_FONTE]);
  console.log('ok: a leitura passiva termina a procura depois de 60 s de vídeo tocando sem legenda');
}

{
  const { p, mudancas } = procura();
  p.tentouMinerar({ achou: false });
  leiturasDe(p, LEITURA_A_CADA_MS, { achou: true });
  assert.strictEqual(p.estado(), ESTADO.ACHOU, 'uma legenda que aparece depois volta o botão normal');
  p.tentouMinerar({ achou: false });
  leiturasDe(p, 2 * JANELA_DO_VIDEO_TOCANDO_MS);
  assert.strictEqual(p.estado(), ESTADO.ACHOU, 'a página que já teve legenda nunca fica sem suporte');
  assert.deepStrictEqual(mudancas, [ESTADO.SEM_FONTE, ESTADO.ACHOU]);
  assert.strictEqual(p.precisaLer(), false, 'depois de achar, a leitura passiva para');
  console.log('ok: qualquer legenda achada volta o botão normal, e a página nunca mais fica sem suporte');
}

{
  const { p, mudancas } = procura();
  p.tentouMinerar({ achou: true });
  leiturasDe(p, 2 * JANELA_DO_VIDEO_TOCANDO_MS);
  p.tentouMinerar({ achou: false });
  assert.strictEqual(p.estado(), ESTADO.ACHOU, 'minerou uma legenda: a página tem fonte');
  assert.deepStrictEqual(mudancas, [ESTADO.ACHOU]);
  console.log('ok: uma mineração que achou legenda impede o sem suporte');
}

{
  const { p } = procura();
  assert.strictEqual(p.precisaLer(), true);
  p.tentouMinerar({ achou: false });
  assert.strictEqual(p.precisaLer(), true, 'sem fonte, a leitura segue, para a legenda que aparecer depois');
  console.log('ok: a leitura passiva segue enquanto não achou legenda');
}
