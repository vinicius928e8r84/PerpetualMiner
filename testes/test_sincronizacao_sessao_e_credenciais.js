'use strict';

const assert = require('assert');
const { demora, igual, carregarOCodigo, rodarCasos } = require('./apoio-da-sincronizacao.js');

async function aRenovacaoDoToken() {
  const mundo = carregarOCodigo();
  const { S } = mundo;
  let relogio = 10_000_000;
  const renovadas = [];
  const resposta = { ok: true, json: async () => ({ id_token: 'novo', refresh_token: 'r2' }) };
  const pedidos = [];
  const sessao = S.criarSessao({
    credenciais: { uid: 'u1', idToken: 'velho', refreshToken: 'r1', expiresAt: relogio + 120_000 },
    buscar: async (...pedido) => { pedidos.push(pedido); return resposta; },
    aoRenovar: async credenciais => { await demora(5); renovadas.push(credenciais); },
    agora: () => relogio,
  });
  assert.strictEqual(await sessao.token(), 'velho', 'a dois minutos do fim ainda vale');
  relogio += 1;
  assert.strictEqual(await sessao.token(), 'novo');
  assert.strictEqual(renovadas.length, 1, 'só entrega o token depois de guardar a renovação');
  igual(renovadas[0], { uid: 'u1', idToken: 'novo', refreshToken: 'r2', expiresAt: relogio + 3_300_000 });
  const [[url, opcoes]] = pedidos;
  assert.match(S.CHAVE_DA_API, /^AIza/);
  assert.strictEqual(url, `https://securetoken.googleapis.com/v1/token?key=${S.CHAVE_DA_API}`);
  igual(opcoes, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: 'r1' }) });

  sessao.invalidar();
  await sessao.token();
  assert.strictEqual(pedidos.length, 2, 'o token invalidado é pedido de novo');

  const padrao = S.criarSessao({ credenciais: { refreshToken: 'r' } });
  assert.strictEqual(await padrao.token(), 'do-fetch');

  await assert.rejects(S.criarSessao({ credenciais: {} }).token(), { message: 'Sem refresh token', motivo: 'expirou' });
  sessao.revogar();
  await assert.rejects(sessao.token(), { message: 'Sessão revogada', motivo: 'expirou' });
}

async function quemSaiDuranteARenovacaoNaoRecebeToken() {
  const { S } = carregarOCodigo();
  const nova = opcoes => S.criarSessao({ credenciais: { refreshToken: 'r' }, ...opcoes });
  const ok = { ok: true, json: async () => ({ id_token: 'novo' }) };

  const aoGuardar = nova({ buscar: async () => ok, aoRenovar: async () => { aoGuardar.revogar(); } });
  await assert.rejects(aoGuardar.token(), { message: 'Sessão revogada' });

  const semRede = nova({ buscar: async () => { semRede.revogar(); throw new Error('sem rede'); } });
  await assert.rejects(semRede.token(), { message: 'Sessão revogada' });

  const naoGuarda = nova({ buscar: async () => ok, aoRenovar: async () => { await demora(); throw new Error('cota'); } });
  await assert.rejects(naoGuarda.token(), { message: 'cota' });
}

async function oStorageDoChrome() {
  const mundo = carregarOCodigo();
  const chamadas = [];
  const area = {
    get: (arg, feito) => feito({ pediu: arg }),
    set: (arg, feito) => { chamadas.push(['set', arg]); feito(); },
    remove: (arg, feito) => { chamadas.push(['remove', arg]); feito(); },
  };
  const { local, sync } = mundo.S.armazenamentoDoChrome({ local: area, sync: area });
  igual(await local.get('a'), { pediu: 'a' });
  await sync.set({ b: 1 });
  await sync.remove('c');
  igual(chamadas, [['set', { b: 1 }], ['remove', 'c']]);
  mundo.chrome.runtime.lastError = { message: 'cota' };
  await assert.rejects(local.set({ b: 1 }), { message: 'cota' });
  delete mundo.chrome.runtime;
  await local.set({ b: 1 });
}

async function asCredenciaisNoBanco() {
  const mundo = carregarOCodigo();
  const { S } = mundo;
  assert.strictEqual(await S.lerCredenciais(), null);
  igual(mundo.bancos['pm-sessao'], { versao: 1, lojas: { sessao: {} } }, 'sem sessão antiga nada é escrito');
  igual(mundo.removidas, []);

  await S.guardarCredenciais({ uid: 'u1' });
  igual(mundo.bancos['pm-sessao'].lojas.sessao, { migrada: true, firebase: { uid: 'u1' } });
  igual(await S.lerCredenciais(), { uid: 'u1' });
  await S.apagarCredenciais();
  igual(mundo.bancos['pm-sessao'].lojas.sessao, { migrada: true });
  assert.strictEqual(mundo.fechados, 4, 'cada transação fecha o banco');

  mundo.antiga = { uid: 'velha' };
  assert.strictEqual(await S.lerCredenciais(), null, 'quem já saiu não volta pela sessão antiga');
  igual(mundo.removidas, ['pm_firebase_auth']);

  const primeira = carregarOCodigo();
  primeira.antiga = { uid: 'velha' };
  igual(await primeira.S.lerCredenciais(), { uid: 'velha' });
  igual(primeira.bancos['pm-sessao'].lojas.sessao, { firebase: { uid: 'velha' }, migrada: true });
  igual(primeira.removidas, ['pm_firebase_auth']);

  const apagou = carregarOCodigo();
  await apagou.S.apagarCredenciais();
  apagou.antiga = { uid: 'velha' };
  assert.strictEqual(await apagou.S.lerCredenciais(), null);

  const interrompida = carregarOCodigo();
  interrompida.antiga = { uid: 'velha' };
  interrompida.aborta = true;
  await assert.rejects(interrompida.S.lerCredenciais(), { message: 'abortou' });
  await demora(30);
  igual(interrompida.removidas, [], 'a sessão antiga só sai depois de migrada');

  const fechado = carregarOCodigo();
  fechado.naoAbre = true;
  await assert.rejects(fechado.S.lerCredenciais(), { message: 'nao abre' });
  const abortado = carregarOCodigo();
  abortado.aborta = true;
  await assert.rejects(abortado.S.guardarCredenciais({}), { message: 'abortou' });
  assert.strictEqual(abortado.fechados, 1);
}

rodarCasos('test_sincronizacao_sessao_e_credenciais', [
  aRenovacaoDoToken,
  quemSaiDuranteARenovacaoNaoRecebeToken,
  oStorageDoChrome,
  asCredenciaisNoBanco,
]);
