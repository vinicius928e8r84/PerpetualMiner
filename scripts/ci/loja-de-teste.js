'use strict';

const assert = require('assert');
const { SEGREDOS, criarCliente } = require('./loja-api.js');

const ENV = Object.fromEntries(SEGREDOS.map(nome => [nome, `valor-de-${nome}`]));

const json = (corpo, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(corpo) });
const rotaDe = url => url.replace(/^https:\/\/[^/]+/, '').replace(/publishers\/[^/]+\/items\/[^/:]+/, 'item');

function estadoDaLoja(loja) {
  if (loja.corpoDoEstado) return json(loja.corpoDoEstado);
  return json({
    submittedItemRevisionStatus: loja.submetida ? { state: loja.submetida, distributionChannels: [{ crxVersion: loja.versaoSubmetida }] } : undefined,
    publishedItemRevisionStatus: { state: 'PUBLISHED', distributionChannels: [{ crxVersion: loja.versaoPublicada }] },
    lastAsyncUploadState: loja.enviado && loja.esperasDoEnvio-- > 0 ? 'IN_PROGRESS' : loja.uploadState,
  });
}

function receberEnvio(loja, opcoes) {
  loja.enviado = opcoes.body;
  return json({ uploadState: loja.uploadState === 'SUCCEEDED' && loja.esperasDoEnvio > 0 ? 'IN_PROGRESS' : loja.uploadState });
}

const ROTAS = new Map([
  [':fetchStatus', estadoDaLoja],
  [':upload', receberEnvio],
  [':publish', loja => (loja.respostaDoPublish ? json(loja.respostaDoPublish.corpo, loja.respostaDoPublish.status) : json({ state: loja.estadoDoPublish }))],
]);

function responderAoToken(loja) {
  return loja.tokenValido ? json({ access_token: 'token-de-acesso' }) : json({ error: 'invalid_grant' }, 400);
}

function responder(loja, url, opcoes) {
  const rota = rotaDe(url);
  loja.chamadas.push(`${opcoes.method} ${rota}`);
  if (url.startsWith('https://oauth2.googleapis.com/token')) return responderAoToken(loja);
  assert.strictEqual(opcoes.headers.Authorization, 'Bearer token-de-acesso', 'toda chamada da API leva o token');
  const fim = [...ROTAS.keys()].find(sufixo => rota.endsWith(sufixo));
  if (!fim) throw new Error(`rota que a loja falsa não conhece: ${rota}`);
  return ROTAS.get(fim)(loja, opcoes);
}

function lojaFalsa(inicial = {}) {
  const loja = { versaoPublicada: '5.0.1', submetida: null, versaoSubmetida: '5.0.1', uploadState: 'SUCCEEDED', esperasDoEnvio: 0, estadoDoPublish: 'PENDING_REVIEW', tokenValido: true, ...inicial, chamadas: [] };
  loja.cliente = criarCliente({ env: ENV, buscar: async (url, opcoes) => responder(loja, url, opcoes), dormir: async () => {} });
  return loja;
}

module.exports = { ENV, lojaFalsa };
