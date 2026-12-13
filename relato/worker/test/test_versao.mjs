import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.mjs';

const COMMIT = 'a'.repeat(40);
const DO_RESTO = { REPO_PUBLICO: 'dono/publico', REPO_PRIVADO: 'dono/privado' };
const pedir = (env, { metodo = 'GET', caminho = '/versao' } = {}) => worker.fetch(new Request(`https://relato.perpetualminer.com${caminho}`, { method: metodo }), env);

test('GET /versao diz o commit que o deploy gravou, sem guardar em cache', async () => {
  const resposta = await pedir({ COMMIT });
  assert.equal(resposta.status, 200);
  assert.deepEqual(await resposta.json(), { commit: COMMIT });
  assert.equal(resposta.headers.get('cache-control'), 'no-store');
});

test('um deploy que não gravou o commit, ou gravou outra coisa, diz commit nulo', async () => {
  for (const env of [{}, { COMMIT: '' }, { COMMIT: 'ghp_nao-e-um-commit' }, { COMMIT: COMMIT.toUpperCase() }]) {
    const resposta = await pedir(env);
    assert.equal(resposta.status, 200);
    assert.deepEqual(await resposta.json(), { commit: null });
  }
});

test('/versao só atende GET, e não abre o resto do Worker', async () => {
  const resposta = await pedir({ COMMIT, ...DO_RESTO }, { metodo: 'POST' });
  assert.equal(resposta.status, 405);
  assert.equal(resposta.headers.get('allow'), 'GET');
  assert.equal((await pedir({ COMMIT, ...DO_RESTO }, { caminho: '/outra' })).status, 404);
  assert.equal((await pedir({ COMMIT, ...DO_RESTO }, { caminho: '/versao/x' })).status, 404);
});
