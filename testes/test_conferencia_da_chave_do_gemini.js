'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../lib/conferencia-da-chave-do-gemini.js');
const { conferir, VEREDITO } = globalThis.PerpetualMiner.ConferenciaDaChaveDoGemini;

const CHAVE = 'AIzaSyD4kQ7wL2mXe9pRtB8nVfH0cJ3kQ9';

function buscaQueResponde(status) {
  const pedidos = [];
  const buscar = async (url, opcoes) => {
    pedidos.push({ url, opcoes });
    return { status, ok: status >= 200 && status < 300 };
  };
  return { buscar, pedidos };
}

async function veredito(status) {
  return conferir(CHAVE, buscaQueResponde(status).buscar);
}

async function principal() {
  assert.strictEqual(await veredito(200), VEREDITO.VALIDA, '200: o Google reconheceu a chave');

  for (const status of [400, 401, 403]) {
    assert.strictEqual(await veredito(status), VEREDITO.RECUSADA, `${status}: o Google recusou a chave`);
  }

  for (const status of [404, 429, 500, 503]) {
    assert.strictEqual(await veredito(status), VEREDITO.SEM_RESPOSTA, `${status}: não é um veredito sobre a chave`);
  }

  const semRede = async () => { throw new TypeError('Failed to fetch'); };
  assert.strictEqual(await conferir(CHAVE, semRede), VEREDITO.SEM_RESPOSTA, 'sem rede não é uma chave recusada');

  const { buscar, pedidos } = buscaQueResponde(200);
  await conferir(CHAVE, buscar);
  assert.strictEqual(pedidos.length, 1, 'uma única chamada');
  const { url, opcoes } = pedidos[0];
  assert.strictEqual(url, 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', 'a chamada leve: só lista um modelo, não gera nada');
  assert.strictEqual(opcoes.method, 'GET', 'não é um POST de geração');
  assert.strictEqual(opcoes.headers['x-goog-api-key'], CHAVE, 'a chave vai no cabeçalho, não na URL');
  assert.ok(!url.includes(CHAVE), 'a chave não entra no endereço');

  for (const chave of ['', 'AIza com espaço', 'AIzaçãõ', 'AIza\nchave']) {
    const sem = buscaQueResponde(200);
    assert.strictEqual(await conferir(chave, sem.buscar), VEREDITO.RECUSADA, `a chave ${JSON.stringify(chave)} não cabe num cabeçalho: o Google nem é consultado`);
    assert.strictEqual(sem.pedidos.length, 0, 'sem chamada para uma chave que não pode ir ao Google');
  }
}

principal().then(() => console.log('ok: a conferência da chave do Gemini'));
