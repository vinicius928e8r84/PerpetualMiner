import assert from 'node:assert/strict';
import { verify } from 'node:crypto';
import test from 'node:test';
import { criarGitHub } from '../src/github.mjs';
import { AGORA, umaChave, umGitHubFalso } from './falsos.mjs';

const doBase64Url = texto => Buffer.from(texto, 'base64url');

async function tokenPedidoCom(formato) {
  const { privateKey, publicKey } = umaChave(formato);
  const falso = umGitHubFalso({ chave: privateKey });
  const github = criarGitHub({ buscar: falso.buscar, appId: '123456', chavePrivada: privateKey, instalacao: '987', agora: () => AGORA, cache: {} });
  await github.pedir('POST', '/repos/dono/repo/issues', { title: 't' });
  const jwt = falso.chamadas[0].cabecalhos.Authorization.replace('Bearer ', '');
  return { jwt, publicKey, falso };
}

for (const formato of ['pkcs8', 'pkcs1']) {
  test(`o JWT do App sai assinado por uma chave ${formato} e o GitHub o verificaria`, async () => {
    const { jwt, publicKey } = await tokenPedidoCom(formato);
    const [cabecalho, corpo, assinatura] = jwt.split('.');
    assert.deepEqual(JSON.parse(doBase64Url(cabecalho)), { alg: 'RS256', typ: 'JWT' });
    assert.equal(verify('RSA-SHA256', Buffer.from(`${cabecalho}.${corpo}`), publicKey, doBase64Url(assinatura)), true);
    const { iss, iat, exp } = JSON.parse(doBase64Url(corpo));
    assert.equal(iss, '123456');
    assert.ok(exp - iat <= 600, 'o GitHub recusa JWT com mais de 10 minutos');
    assert.ok(iat <= AGORA / 1000);
  });
}

test('o token da instalacao e pedido uma vez e reaproveitado ate perto de vencer', async () => {
  const falso = umGitHubFalso();
  let agora = AGORA;
  const github = criarGitHub({ buscar: falso.buscar, appId: '1', chavePrivada: falso.chave, instalacao: '987', agora: () => agora, cache: {} });
  await github.pedir('POST', '/repos/dono/repo/issues', {});
  await github.pedir('POST', '/repos/dono/repo/issues', {});
  assert.equal(falso.chamadas.filter(chamada => chamada.caminho.endsWith('/access_tokens')).length, 1);
  assert.equal(falso.chamadas[1].cabecalhos.Authorization, 'Bearer token-da-instalacao');
  agora += 3600 * 1000;
  await github.pedir('POST', '/repos/dono/repo/issues', {});
  assert.equal(falso.chamadas.filter(chamada => chamada.caminho.endsWith('/access_tokens')).length, 2);
});

test('um erro do GitHub vira ErroDoGitHub com o status, sem o corpo', async () => {
  const falso = umGitHubFalso({ falhaEm: ({ caminho }) => caminho.endsWith('/issues') });
  const github = criarGitHub({ buscar: falso.buscar, appId: '1', chavePrivada: falso.chave, instalacao: '987', agora: () => AGORA, cache: {} });
  await assert.rejects(() => github.pedir('POST', '/repos/dono/repo/issues', {}), { name: 'ErroDoGitHub', status: 500 });
});
