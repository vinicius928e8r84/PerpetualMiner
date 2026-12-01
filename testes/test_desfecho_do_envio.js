'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../painel/painel-envio-estado.js');
const { DesfechoDoEnvio } = globalThis.PerpetualMiner;

const cartao = (frase, status) => ({ phraseId: frase, status, error: null });
const IDS = [1, 2, 3, 4];

const TABELA = [
  {
    caso: 'tudo entrou, sem cards (Frases vindas do Histórico)',
    cru: { status: 'completed', successfulPhraseIds: [1, 2, 3, 4] },
    esperado: { terminou: true, frases: { enviadas: [1, 2, 3, 4], jaEstavam: [], naoEntraram: [] }, cartoes: { criados: 4, prontos: 0, total: 0 } },
  },
  {
    caso: 'Frase em sucesso e em falha ao mesmo tempo não entrou',
    cru: { status: 'partial', successfulPhraseIds: [1, 2, 3], failedPhraseIds: [3, 4] },
    esperado: { terminou: true, frases: { enviadas: [1, 2], jaEstavam: [], naoEntraram: [3, 4] }, cartoes: { criados: 2, prontos: 0, total: 0 } },
  },
  {
    caso: 'Frase duplicada é enviada e já estava; os ids chegam como texto',
    cru: { status: 'completed', successfulPhraseIds: ['1', 2], duplicatePhraseIds: ['2'] },
    envio: [1, 2],
    esperado: { terminou: true, frases: { enviadas: [1, 2], jaEstavam: [2], naoEntraram: [] }, cartoes: { criados: 1, prontos: 0, total: 0 } },
  },
  {
    caso: 'duplicada que também falhou não entrou nem já estava',
    cru: { status: 'partial', successfulPhraseIds: [1], failedPhraseIds: [1], duplicatePhraseIds: [1] },
    envio: [1],
    esperado: { terminou: true, frases: { enviadas: [], jaEstavam: [], naoEntraram: [1] }, cartoes: { criados: 0, prontos: 0, total: 0 } },
  },
  {
    caso: 'Envio sem estado ainda: nada entrou e não terminou',
    cru: null,
    esperado: { terminou: false, frases: { enviadas: [], jaEstavam: [], naoEntraram: [1, 2, 3, 4] }, cartoes: { criados: 0, prontos: 0, total: 0 } },
  },
  {
    caso: 'cards vazio (a Conexão ainda não criou nenhum): nenhum Cartão criado',
    cru: { status: 'running', successfulPhraseIds: [1], cards: {} },
    esperado: { terminou: false, frases: { enviadas: [1], jaEstavam: [], naoEntraram: [2, 3, 4] }, cartoes: { criados: 0, prontos: 0, total: 0 } },
  },
  {
    caso: 'Envio andando, sem cards',
    cru: { status: 'running', stage: 'generate_cards', successfulPhraseIds: [1] },
    esperado: { terminou: false, frases: { enviadas: [1], jaEstavam: [], naoEntraram: [2, 3, 4] }, cartoes: { criados: 1, prontos: 0, total: 0 } },
  },
  {
    caso: '#934: uma Frase gera vários Cartões, e conta-se Cartão, não Frase',
    cru: { status: 'completed', successfulPhraseIds: [1, 2], cards: { '1-0': cartao(1, 'added'), '1-1': cartao(1, 'added'), '2-0': cartao(2, 'added') } },
    envio: [1, 2],
    esperado: { terminou: true, frases: { enviadas: [1, 2], jaEstavam: [], naoEntraram: [] }, cartoes: { criados: 3, prontos: 3, total: 3 } },
  },
  {
    caso: 'Cartão que já existia é pronto, mas não é criado',
    cru: { status: 'completed', successfulPhraseIds: [1], cards: { '1-0': cartao(1, 'added'), '1-1': cartao(1, 'duplicate') } },
    envio: [1],
    esperado: { terminou: true, frases: { enviadas: [1], jaEstavam: [], naoEntraram: [] }, cartoes: { criados: 1, prontos: 2, total: 2 } },
  },
  {
    caso: 'todos os Cartões já existiam',
    cru: { status: 'completed', successfulPhraseIds: [1], duplicatePhraseIds: [1], cards: { '1-0': cartao(1, 'duplicate'), '1-1': cartao(1, 'duplicate') } },
    envio: [1],
    esperado: { terminou: true, frases: { enviadas: [1], jaEstavam: [1], naoEntraram: [] }, cartoes: { criados: 0, prontos: 2, total: 2 } },
  },
  {
    caso: 'um Cartão entrou e outro falhou: a Frase não entrou, mas o Cartão conta',
    cru: { status: 'partial', successfulPhraseIds: [], failedPhraseIds: [1], cards: { '1-0': cartao(1, 'added'), '1-1': cartao(1, 'failed') } },
    envio: [1],
    esperado: { terminou: true, frases: { enviadas: [], jaEstavam: [], naoEntraram: [1] }, cartoes: { criados: 1, prontos: 1, total: 2 } },
  },
  {
    caso: 'tudo falhou: os Cartões que faltam são os que não ficaram prontos',
    cru: { status: 'failed', failedPhraseIds: [1], cards: { '1-0': cartao(1, 'failed'), '1-1': cartao(1, 'pending') } },
    envio: [1],
    esperado: { terminou: true, frases: { enviadas: [], jaEstavam: [], naoEntraram: [1] }, cartoes: { criados: 0, prontos: 0, total: 2 } },
  },
  {
    caso: 'esperando o plano: não terminou, e faltam os Cartões não prontos',
    cru: { status: 'running', waiting: { reason: 'plan_limit' }, cards: { '1-0': cartao(1, 'added'), '1-1': cartao(1, 'pending'), '2-0': cartao(2, 'pending') } },
    envio: [1, 2],
    esperado: { terminou: false, frases: { enviadas: [], jaEstavam: [], naoEntraram: [1, 2] }, cartoes: { criados: 1, prontos: 1, total: 3 } },
  },
];

for (const { caso, cru, envio = IDS, esperado } of TABELA) {
  const d = DesfechoDoEnvio.de({ ids: envio }, cru);
  assert.deepStrictEqual({ terminou: d.terminou, frases: d.frases, cartoes: d.cartoes }, esperado, caso);
}

assert.deepStrictEqual([...DesfechoDoEnvio.FINS], ['completed', 'partial', 'failed']);
assert.deepStrictEqual(DesfechoDoEnvio.de({ ids: [] }, undefined).frases, { enviadas: [], jaEstavam: [], naoEntraram: [] });

console.log('ok');
