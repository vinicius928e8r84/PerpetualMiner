'use strict';

const assert = require('assert');
const test = require('node:test');
const { comDoisComputadores, textos } = require('./dois_computadores.js');

const ehAMarca = p => p.nome.startsWith('→ POST :commit');

test('a edição e a marca Enviada feitas sem rede ficam as duas, mesmo que a marca chegue por último', async () => {
  const { mundo, A, fazer, minerar, abrir, semRede, editar, naNuvem, marcasNaNuvem } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await semRede(async () => {
    await editar(A, 'antes', 'depois');
    await fazer(() => A.marcarEnviadas([A.comOTexto('depois').id]));
  });
  await abrir(A, { segurar: ehAMarca });
  assert.strictEqual(mundo.pendentes.filter(ehAMarca).length, 1, 'a marca ainda viaja');
  await mundo.correr();
  await abrir(A);
  assert.deepStrictEqual({ naTela: textos(A.naTela()), naNuvem: naNuvem(), marcas: marcasNaNuvem() },
    { naTela: ['depois'], naNuvem: ['depois'], marcas: ['exported'] });
});

test('a marca Enviada que chega à Nuvem depois da edição seguinte não a desfaz', async () => {
  const { mundo, A, fazer, minerar, abrir, editar, naNuvem, marcasNaNuvem } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await fazer(() => { A.marcarEnviadas([A.comOTexto('antes').id]); }, { segurar: ehAMarca });
  await editar(A, 'antes', 'depois', { segurar: ehAMarca });
  assert.strictEqual(mundo.pendentes.filter(ehAMarca).length, 1, 'a marca ainda viaja');
  await mundo.correr();
  await abrir(A);
  assert.deepStrictEqual({ naTela: textos(A.naTela()), naNuvem: naNuvem(), marcas: marcasNaNuvem() },
    { naTela: ['depois'], naNuvem: ['depois'], marcas: ['exported'] });
});

test('marcar como Enviada numa tela aberta antes não desfaz a edição do outro computador', async () => {
  const { A, B, fazer, minerar, abrir, editar, naNuvem, marcasNaNuvem } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await abrir(B);
  await editar(A, 'antes', 'depois');
  await fazer(() => B.marcarEnviadas([B.comOTexto('antes').id]));
  assert.deepStrictEqual({ naNuvem: naNuvem(), marcas: marcasNaNuvem() }, { naNuvem: ['depois'], marcas: ['exported'] });
});

test('a Frase que ainda não está na Nuvem sobe inteira com a marca Enviada, junto com as que já estão', async () => {
  const { mundo, A, B, fazer, minerar, abrir, semRede, editar } = comDoisComputadores();
  await minerar(A, 'uma');
  await abrir(A);
  await abrir(B);
  await semRede(() => minerar(A, 'outra'));
  await editar(B, 'uma', 'uma do B');
  await fazer(() => A.marcarEnviadas(['uma', 'outra'].map(texto => A.comOTexto(texto).id)));
  const vistas = mundo.google.frasesDe('u1').map(f => [f.texto, f.status, f.streaming]);
  assert.deepStrictEqual(vistas, [['uma do B', 'exported', 'netflix'], ['outra', 'exported', 'netflix']]);
});
