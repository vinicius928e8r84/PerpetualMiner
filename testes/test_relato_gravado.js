'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../lib/relato-gravado.js');
const { criar, CHAVE_DA_INSTALACAO, CHAVE_DO_CONSENTIMENTO } = globalThis.PerpetualMiner.RelatoGravado;

function armazenamentoFalso(inicial = {}) {
  const dados = { ...inicial };
  return {
    dados,
    get: async padrao => Object.fromEntries(Object.entries(padrao).map(([chave, valor]) => [chave, chave in dados ? dados[chave] : valor])),
    set: async novos => { await Promise.resolve(); Object.assign(dados, novos); },
  };
}

function trancaFalsa() {
  let fila = Promise.resolve();
  return { request: (_nome, tarefa) => { const vez = fila.then(tarefa); fila = vez.catch(() => {}); return vez; } };
}

(async () => {
  const armazenamento = armazenamentoFalso();
  let sorteados = 0;
  const gravado = criar(armazenamento, { tranca: trancaFalsa(), novoId: () => `0000000${++sorteados}-0000-4000-8000-000000000000` });

  const [a, b] = await Promise.all([gravado.instalacao(), gravado.instalacao()]);
  assert.strictEqual(a, b, 'duas leituras juntas recebem o mesmo identificador');
  assert.strictEqual(sorteados, 1, 'o identificador é sorteado uma vez só');
  assert.strictEqual(armazenamento.dados[CHAVE_DA_INSTALACAO], a);
  assert.strictEqual(await gravado.instalacao(), a);

  const estragado = armazenamentoFalso({ [CHAVE_DA_INSTALACAO]: 'ana@exemplo.com' });
  const novo = await criar(estragado, { tranca: trancaFalsa() }).instalacao();
  assert(globalThis.PerpetualMiner.RelatoGravado.identificadorValido(novo), 'um valor que não é identificador é trocado');

  assert.strictEqual(await gravado.consentiu(), false);
  await gravado.consentir();
  assert.strictEqual(armazenamento.dados[CHAVE_DO_CONSENTIMENTO], true);
  assert.strictEqual(await gravado.consentiu(), true);
  assert.strictEqual(await criar(armazenamentoFalso({ [CHAVE_DO_CONSENTIMENTO]: 'sim' })).consentiu(), false, 'só `true` vale');

  console.log('ok: o identificador da instalação é um só e o consentimento fica gravado');
})();
