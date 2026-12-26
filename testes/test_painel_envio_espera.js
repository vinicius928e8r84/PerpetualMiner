'use strict';

const assert = require('assert');
const test = require('node:test');
const { montar, adiante, frases, json } = require('./remessa_em_memoria.js');

const SEM_RESPOSTA = () => { throw new Error('Failed to fetch'); };
const DOIS_SEGUNDOS = 2000;

async function comEnvios(...ids) {
  const mundo = await montar();
  await mundo.remessa.enviar(frases(...ids));
  await adiante();
  mundo.anki.limparOsPedidos();
  return mundo;
}

const esperaDe = mundo => mundo.remessa.foto().envios[0].espera;
const primeiroEnvio = mundo => mundo.remessa.foto().envios[0].envio;

test('Usar a minha chave: a foto diz pedindo, depois escolheu; a segunda ordem enquanto pede não vira outro pedido; sem chave e falha não escolhem', async () => {
  const mundo = await comEnvios(1);
  const envio = primeiroEnvio(mundo);
  mundo.anki.mudar('u1', { status: 'running', stage: 'generate_cards', waiting: { reason: 'plan_limit' } });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  let soltar;
  const segurada = new Promise(resolve => { soltar = resolve; });
  mundo.anki.responderSempre('/jobs/usar-a-chave', async () => { await segurada; return json(200, { jobId: 'u1', status: 'running' }); });
  const primeira = mundo.remessa.usarAChave(envio);
  await adiante();
  assert.strictEqual(esperaDe(mundo).pedindoAChave, true);
  assert.strictEqual(await mundo.remessa.usarAChave(envio), undefined);
  mundo.mudancas.length = 0;
  soltar();
  assert.deepStrictEqual(await primeira, { ok: true });
  assert.ok(mundo.mudancas.length >= 1, 'a resposta da chave redesenha o cartão');
  assert.deepStrictEqual([esperaDe(mundo).pedindoAChave, esperaDe(mundo).escolheuAChave, mundo.anki.pedidos('/jobs/usar-a-chave')], [false, true, 1]);

  const semChave = await comEnvios(1);
  semChave.anki.responderSempre('/jobs/usar-a-chave', () => json(409, { error: 'openai_key_missing' }));
  await semChave.remessa.usarAChave(primeiroEnvio(semChave));
  assert.deepStrictEqual([esperaDe(semChave).escolheuAChave, esperaDe(semChave).naoDeuAChave], [false, false]);

  const falhou = await comEnvios(1);
  falhou.anki.responderSempre('/jobs/usar-a-chave', SEM_RESPOSTA);
  await falhou.remessa.usarAChave(primeiroEnvio(falhou));
  assert.deepStrictEqual([esperaDe(falhou).escolheuAChave, esperaDe(falhou).naoDeuAChave], [false, true]);
  falhou.anki.voltar('/jobs/usar-a-chave');
  await falhou.remessa.usarAChave(primeiroEnvio(falhou));
  assert.deepStrictEqual([esperaDe(falhou).escolheuAChave, esperaDe(falhou).naoDeuAChave], [true, false]);
});

test('a chave escolhida vale só enquanto o Envio espera o plano: quando a Conexão solta a espera, a próxima leitura esquece', async () => {
  const mundo = await comEnvios(1);
  mundo.anki.mudar('u1', { status: 'running', stage: 'generate_cards', waiting: { reason: 'plan_limit' } });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  await mundo.remessa.usarAChave(primeiroEnvio(mundo));
  assert.strictEqual(esperaDe(mundo).escolheuAChave, true);
  mundo.anki.mudar('u1', { waiting: undefined });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.strictEqual(esperaDe(mundo).escolheuAChave, false);
});

test('gerar imagens pagas: um pedido só, vale enquanto o Envio espera as fotos e não se mistura com a chave do plano', async () => {
  const mundo = await comEnvios(1);
  const envio = primeiroEnvio(mundo);
  mundo.anki.mudar('u1', { status: 'running', stage: 'generate_images', waiting: { reason: 'photo_quota' } });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.strictEqual(mundo.anki.pedidos('/jobs/gerar-imagens'), 0);
  const primeira = mundo.remessa.gerarImagens(envio);
  assert.strictEqual(esperaDe(mundo).asImagens.pedindo, true);
  assert.strictEqual(await mundo.remessa.gerarImagens(envio), undefined);
  assert.deepStrictEqual(await primeira, { ok: true });
  assert.deepStrictEqual([esperaDe(mundo).asImagens, esperaDe(mundo).escolheuAChave], [{ escolheu: true, naoDeu: false, pedindo: false }, false]);
  assert.deepStrictEqual([mundo.anki.pedidos('/jobs/gerar-imagens'), mundo.anki.pedidos('/jobs/usar-a-chave')], [1, 0]);
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.strictEqual(esperaDe(mundo).asImagens.escolheu, false);
});

test('Continuar envio abre o Anki na hora do clique, marca abrindo na foto e avisa; a falha fica com a causa, e a próxima tentativa limpa a anterior', async () => {
  const mundo = await comEnvios(1);
  const envio = primeiroEnvio(mundo);
  mundo.mudancas.length = 0;
  const abrindo = mundo.remessa.abrirOAnki(envio);
  assert.strictEqual(mundo.abridor.chamadas(), 1);
  assert.strictEqual(esperaDe(mundo).abrindoOAnki, true);
  assert.strictEqual(await mundo.remessa.abrirOAnki(envio), null);
  assert.strictEqual(mundo.abridor.chamadas(), 1);
  mundo.abridor.responder({ desfecho: 'nao_abriu', motivo: 'sem abridor' });
  assert.strictEqual(await abrindo, null);
  assert.deepStrictEqual([esperaDe(mundo).abrindoOAnki, esperaDe(mundo).naoAbriu], [false, { causa: 'causa sem abridor' }]);
  assert.ok(mundo.mudancas.length >= 2);
  const de_novo = mundo.remessa.abrirOAnki(envio);
  assert.strictEqual(esperaDe(mundo).naoAbriu, null);
  mundo.abridor.responder({ desfecho: 'aberto' });
  await de_novo;
  assert.strictEqual(esperaDe(mundo).naoAbriu, null);
});

test('Continuar envio: o abridor com sucesso devolve o texto para o toast e não é falha; sem resposta, com fala e com erro guardam a causa', async () => {
  const mundo = await comEnvios(1);
  const envio = primeiroEnvio(mundo);
  const tentar = async resposta => {
    const andando = mundo.remessa.abrirOAnki(envio);
    resposta instanceof Error ? mundo.abridor.estourar(resposta) : mundo.abridor.responder(resposta);
    return [await andando, esperaDe(mundo).naoAbriu];
  };
  assert.deepStrictEqual(await tentar({ desfecho: 'reiniciado', fala: { sucesso: true, texto: 'Anki reiniciado' } }), ['Anki reiniciado', null]);
  assert.deepStrictEqual(await tentar({ desfecho: 'sem_resposta' }), [null, { causa: 'abridor · sem resposta da Conexão no prazo' }]);
  const comFala = (await tentar({ desfecho: 'sumiu', motivo: 'foi', passos: ['p1'], fala: { texto: 'texto', acao: 'a' } }))[1];
  assert.deepStrictEqual([comFala.causa, String(comFala.fala), comFala.fala.acao], ['abridor · sumiu · foi\np1', 'texto', 'a']);
  assert.deepStrictEqual(await tentar(new Error('quebrou')), [null, { causa: 'abridor · quebrou' }]);
});

test('abrir o perfil marcado: a foto diz se falhou, e a próxima tentativa que responde limpa a falha', async () => {
  const mundo = await comEnvios(1);
  const envio = primeiroEnvio(mundo);
  mundo.anki.responderSempre('/anki/profile/open', SEM_RESPOSTA);
  await mundo.remessa.abrirOPerfil(envio);
  assert.deepStrictEqual([esperaDe(mundo).abrindoOPerfil, esperaDe(mundo).falhouOPerfil], [false, true]);
  mundo.anki.responderSempre('/anki/profile/open', () => json(200, {}));
  await mundo.remessa.abrirOPerfil(envio);
  assert.strictEqual(esperaDe(mundo).falhouOPerfil, false);
});

test('abrir o perfil marcado duas vezes ao mesmo tempo pede à Conexão uma vez só', async () => {
  const mundo = await comEnvios(1);
  const envio = primeiroEnvio(mundo);
  mundo.anki.responderSempre('/anki/profile/open', () => json(200, {}));
  await Promise.all([mundo.remessa.abrirOPerfil(envio), mundo.remessa.abrirOPerfil(envio)]);
  assert.strictEqual(mundo.anki.pedidos('/anki/profile/open'), 1);
});
