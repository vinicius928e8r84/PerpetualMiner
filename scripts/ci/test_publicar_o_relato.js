'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { segredosQueFaltam, mensagemDeSegredos, enderecoDoWorker, executar } = require('./publicar-o-relato.js');

const SHA = 'c'.repeat(40);
const ENV = { CLOUDFLARE_API_TOKEN: 'token-de-mentira-123', CLOUDFLARE_ACCOUNT_ID: 'conta-de-mentira', GITHUB_SHA: SHA, GITHUB_REF: 'refs/heads/main' };
const WRANGLER = fs.readFileSync(path.join(__dirname, '..', '..', 'relato', 'worker', 'wrangler.toml'), 'utf8');

function mundo({ publicado = [SHA] } = {}) {
  const feito = { implantados: [], leituras: 0, esperas: 0 };
  const ambiente = {
    lerWrangler: () => WRANGLER,
    implantar: sha => feito.implantados.push(sha),
    versaoPublicada: async () => {
      const resposta = publicado[Math.min(feito.leituras++, publicado.length - 1)];
      if (resposta instanceof Error) throw resposta;
      return resposta;
    },
    dormir: async () => { feito.esperas += 1; },
  };
  return { feito, ambiente };
}

(async () => {
  assert.deepStrictEqual(segredosQueFaltam(ENV), []);
  assert.deepStrictEqual(segredosQueFaltam({ ...ENV, CLOUDFLARE_API_TOKEN: '  ', CLOUDFLARE_ACCOUNT_ID: undefined }), ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']);
  assert.strictEqual(enderecoDoWorker(WRANGLER), 'https://relato.perpetualminer.com', 'o endereço sai do wrangler.toml');
  assert.throws(() => enderecoDoWorker('name = "x"'), /route pattern/);

  const falta = mundo();
  await assert.rejects(executar({ env: { GITHUB_SHA: SHA, GITHUB_REF: 'refs/heads/main', CLOUDFLARE_ACCOUNT_ID: 'x' }, ambiente: falta.ambiente }), erro => {
    assert.match(erro.message, /faltam segredos.*CLOUDFLARE_API_TOKEN/);
    assert.doesNotMatch(erro.message, /CLOUDFLARE_ACCOUNT_ID\./, 'só cita o que falta como faltando');
    for (const permissao of ['Workers Scripts › Edit', 'Workers Routes › Edit', 'Zone › DNS › Edit', 'perpetualminer.com']) assert.ok(erro.message.includes(permissao), `a mensagem diz ${permissao}`);
    return true;
  });
  assert.deepStrictEqual(falta.feito.implantados, [], 'sem segredo não há deploy');
  const sem = mensagemDeSegredos(['CLOUDFLARE_ACCOUNT_ID']);
  assert.match(sem, /Account ID/);
  assert(sem.includes('Environment "publicacao"') && sem.includes('--env publicacao') && sem.includes('não nos segredos do repositório'), 'manda criar os segredos no Environment, não no repositório');

  const bom = mundo();
  assert.deepStrictEqual(await executar({ env: ENV, ambiente: bom.ambiente }), { sha: SHA, endereco: 'https://relato.perpetualminer.com' });
  assert.deepStrictEqual(bom.feito.implantados, [SHA], 'o deploy leva o commit da execução');

  const demora = mundo({ publicado: [null, 'd'.repeat(40), new Error('sem DNS ainda'), SHA] });
  await executar({ env: ENV, ambiente: demora.ambiente });
  assert.strictEqual(demora.feito.leituras, 4, 'espera /versao dizer o commit novo');
  assert.strictEqual(demora.feito.esperas, 3);

  const nunca = mundo({ publicado: ['d'.repeat(40)] });
  await assert.rejects(executar({ env: ENV, ambiente: nunca.ambiente }), /não passou a dizer o commit c{40}.*dddddddd/s);
  assert.strictEqual(nunca.feito.leituras, 12);

  const emOutroRamo = mundo();
  await assert.rejects(executar({ env: { ...ENV, GITHUB_REF: 'refs/heads/pi/outro' }, ambiente: emOutroRamo.ambiente }), /só a main publica/);
  assert.deepStrictEqual(emOutroRamo.feito.implantados, [], 'um Run workflow num ramo que não é a main não publica');

  const semSha = mundo();
  await assert.rejects(executar({ env: { ...ENV, GITHUB_SHA: 'main' }, ambiente: semSha.ambiente }), /GITHUB_SHA/);
  assert.deepStrictEqual(semSha.feito.implantados, []);

  console.log('publicar-o-relato: ok');
})();
