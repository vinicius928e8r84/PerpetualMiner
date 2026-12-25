'use strict';

const assert = require('assert');
const test = require('node:test');
const { criarMundoComVideo } = require('./mundo_da_mineracao_automatica.js');

const DIA = 24 * 60 * 60 * 1000;
const FALA = 'The ferry left the harbour.';
const textos = frases => frases.map(f => f.texto).sort();

function comDoisComputadores() {
  const { mundo, computador } = criarMundoComVideo();
  const [A, B] = [computador('A'), computador('B')];
  const fazer = async (acao, opcoes) => {
    const pronto = acao();
    await mundo.correr(opcoes);
    return pronto;
  };
  const ouvir = (pc, texto = FALA) => fazer(() => pc.ouvirAFala(texto));
  const minerarAMao = (pc, texto = FALA) => fazer(() => pc.minerarAMao(texto));
  const abrir = pc => fazer(() => { pc.fecharOPainel(); return pc.abrirOPainel(); });
  const naNuvem = () => textos(mundo.google.frasesDe('u1'));
  const contaDoDia = pc => pc.local.pm_auto_miner_daily?.en.count || 0;
  return { mundo, A, B, fazer, ouvir, minerarAMao, abrir, naNuvem, contaDoDia };
}

test('10 dois computadores minerando sozinhos a mesma fala deixam uma Frase só', async () => {
  const { mundo, A, B, ouvir, abrir, naNuvem } = comDoisComputadores();
  await ouvir(A);
  await abrir(A);
  mundo.tempo += DIA;
  await abrir(B);
  await ouvir(B);
  await abrir(A);
  assert.deepStrictEqual(naNuvem(), [FALA]);
});

test('minerar à mão a fala que o outro computador já tem guarda as duas, como hoje', async () => {
  const { A, B, ouvir, minerarAMao, naNuvem } = comDoisComputadores();
  await ouvir(A);
  await minerarAMao(B);
  assert.deepStrictEqual(naNuvem(), [FALA, FALA]);
});
