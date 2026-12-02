import assert from 'node:assert/strict';
import test from 'node:test';
import { filtrar, LIMITE_DA_DESCRICAO } from '../src/filtro.mjs';
import { contratoDoFiltro } from './falsos.mjs';

for (const caso of contratoDoFiltro.filtro) {
  test(`o filtro do contrato: ${JSON.stringify(caso.entrada).slice(0, 50)}`, () => {
    const saida = filtrar(caso.entrada);
    assert.equal(saida.texto, caso.texto);
    assert.equal(saida.tirouAlgo, caso.tirouAlgo);
  });
}

test('a descricao e cortada em 2.000 caracteres, e cortar nao e tirar', () => {
  const saida = filtrar('palavra '.repeat(400));
  assert.ok([...saida.texto].length <= LIMITE_DA_DESCRICAO);
  assert.equal(saida.cortou, true);
  assert.equal(saida.tirouAlgo, false);
});

test('filtrar o que ja foi filtrado nao muda nada', () => {
  const uma = filtrar('veja https://a.b/c e escreva a@example.com ou @fulano em /etc/passwd').texto;
  assert.equal(filtrar(uma).texto, uma);
  assert.equal(uma, 'veja e escreva ou em');
});

test('entrada que nao e texto vira vazio', () => {
  assert.deepEqual(filtrar(undefined), { texto: '', tirouAlgo: false, cortou: false });
  assert.deepEqual(filtrar(42), { texto: '', tirouAlgo: false, cortou: false });
});
