'use strict';

const assert = require('assert');
const test = require('node:test');
const { montar, adiante, frases, situacoes, gravadoDe, idsGravados, json, Remessa } = require('./remessa_em_memoria.js');

const SEM_RESPOSTA = () => { throw new Error('Failed to fetch'); };
const passosGravados = mundo => mundo.armazenamento.gravacoes.map(g => (g?.envios || []).map(e => `${e.id}:${e.jobId}`).join(','));

test('enviar Frases em inglês e em russo cria um Envio por Idioma, guarda cada passo, avisa para abrir e passa a acompanhar', async () => {
  const mundo = await montar();
  await mundo.remessa.enviar(frases(1, 2, 3));
  await adiante();
  assert.deepStrictEqual(mundo.anki.corposDe('/jobs').map(c => [c.jobId, c.lang, c.deckName, c.entries.map(e => e.phraseId)]), [
    ['u1', 'en', 'EN', [1, 3]], ['u2', 'ru', 'RU', [2]],
  ]);
  assert.deepStrictEqual(passosGravados(mundo), ['u1:null', 'u1:u1', 'u1:u1,u2:null', 'u1:u1,u2:u2']);
  assert.deepStrictEqual(gravadoDe(mundo).envios.map(e => [e.id, e.lang, e.ids, e.jobId, e.baralho, e.criadoEm]), [
    ['u1', 'en', [1, 3], 'u1', 'EN', 1000], ['u2', 'ru', [2], 'u2', 'RU', 1000],
  ]);
  assert.deepStrictEqual(mundo.mudancas[0], [Remessa.MUDANCA.ABRIR, 'u1:criando,u2:criando']);
  assert.deepStrictEqual(situacoes(mundo), [['u1', 'naFila'], ['u2', 'naFila']]);
  assert.strictEqual(mundo.remessa.foto().fase, 'acompanhando');
  assert.deepStrictEqual(mundo.relogio.repeticoes(), [2000]);
});

test('o Envio criado com uma Conta logada leva o uid dela no pedido, e sem Conta o pedido não leva conta', async () => {
  const daConta = await montar({ conta: 'uid-A' });
  await daConta.remessa.enviar(frases(1));
  const semConta = await montar();
  await semConta.remessa.enviar(frases(1));
  assert.strictEqual(daConta.anki.corposDe('/jobs')[0].conta, 'uid-A');
  assert.strictEqual('conta' in semConta.anki.corposDe('/jobs')[0], false);
});

test('os Ajustes que não leem deixam o Envio sem criar, com o motivo guardado, e nenhum pedido sai', async () => {
  const mundo = await montar({ ajustes: new Error('sem preset') });
  await mundo.remessa.enviar(frases(1));
  await adiante();
  assert.strictEqual(mundo.anki.pedidos('/jobs'), 0);
  assert.deepStrictEqual(gravadoDe(mundo).envios[0].falhaAoCriar, { motivo: 'ENV-03.motivoAjustes', causa: 'sem preset' });
  assert.deepStrictEqual(situacoes(mundo), [['u1', 'naoComecou']]);
  assert.strictEqual(mundo.remessa.foto().envios[0].situacao.causa, 'ajustes');
});

test('a Conexão que recusa ou não devolve o jobId guarda a causa do pedido e não acompanha o Envio', async () => {
  const recusada = await montar();
  recusada.anki.responderSempre('/jobs', () => json(500, { error: 'boom' }));
  await recusada.remessa.enviar(frases(1));
  await adiante();
  assert.deepStrictEqual(gravadoDe(recusada).envios[0].falhaAoCriar, { semResposta: false, causa: 'POST /jobs → HTTP 500 · boom' });
  assert.strictEqual(recusada.anki.pedidos('/jobs/list'), 0);
  const semJob = await montar();
  semJob.anki.responderSempre('/jobs', () => json(201, {}));
  await semJob.remessa.enviar(frases(1));
  assert.deepStrictEqual(gravadoDe(semJob).envios[0].falhaAoCriar, { semResposta: false, causa: 'POST /jobs → HTTP 201 ·' });
});

test('sem resposta com a Conexão ligada guarda a falha e não pede o Anki; com o Anki fechado que já conectou, pede e espera', async () => {
  const ligada = await montar();
  ligada.anki.responderSempre('/jobs', SEM_RESPOSTA);
  await ligada.remessa.enviar(frases(1));
  await adiante();
  assert.deepStrictEqual(gravadoDe(ligada).envios[0].falhaAoCriar, { semResposta: true, causa: 'POST /jobs → Failed to fetch' });
  assert.deepStrictEqual([ligada.painel.conferidas, ligada.painel.pedidosDoAnki], [1, []]);

  const fechado = await montar();
  fechado.painel.acharaDesligada = true;
  fechado.anki.responderSempre('/jobs', SEM_RESPOSTA);
  await fechado.remessa.enviar(frases(1));
  await adiante();
  assert.deepStrictEqual(fechado.painel.pedidosDoAnki, [[1]]);
  fechado.anki.voltar('/jobs');
  await fechado.remessa.aoLigarOAnki(fechado.painel.pedidosDoAnki[0]);
  await adiante();
  assert.deepStrictEqual(idsGravados(fechado), [['u1', 'u1']]);
  assert.strictEqual(fechado.anki.pedidos('/jobs'), 2);
});

test('com a Conexão desligada, enviar pede o Anki se já conectou e não faz nada se nunca conectou', async () => {
  const conectou = await montar({ conexaoLigada: false });
  await conectou.remessa.enviar(frases(1));
  assert.deepStrictEqual(conectou.painel.pedidosDoAnki, [[1]]);
  assert.strictEqual(conectou.anki.pedidos('/jobs'), 0);
  const nunca = await montar({ conexaoLigada: false, jaConectou: false });
  await nunca.remessa.enviar(frases(1));
  assert.deepStrictEqual(nunca.painel.pedidosDoAnki, []);
  assert.strictEqual(nunca.armazenamento.guardado(), undefined);
});

test('o Anki que liga depois de um pedido de abrir envia as Frases que esperavam', async () => {
  const mundo = await montar({ conexaoLigada: false });
  await mundo.remessa.enviar(frases(1));
  mundo.painel.desligada = false;
  await mundo.remessa.aoLigarOAnki([1]);
  await adiante();
  assert.deepStrictEqual(idsGravados(mundo), [['u1', 'u1']]);
});

test('sem Frases novas, enviar não faz nada sem Remessa e só pede para reabrir o progresso com Remessa; as já acompanhadas ficam de fora', async () => {
  const vazio = await montar();
  await vazio.remessa.enviar([]);
  assert.deepStrictEqual(vazio.mudancas, []);
  const mundo = await montar();
  await mundo.remessa.enviar(frases(1));
  await adiante();
  mundo.mudancas.length = 0;
  await mundo.remessa.enviar(frases(1));
  assert.deepStrictEqual(mundo.mudancas, [[Remessa.MUDANCA.ABRIR, 'u1:naFila']]);
  await mundo.remessa.enviar(frases(1, 2));
  await adiante();
  assert.deepStrictEqual(mundo.anki.corposDe('/jobs').map(c => c.entries.map(e => e.phraseId)), [[1], [2]]);
  assert.deepStrictEqual(situacoes(mundo), [['u1', 'naFila'], ['u2', 'naFila']]);
});

test('um segundo Enviar enquanto a Remessa ainda cria os Envios não cria nada de novo', async () => {
  const mundo = await montar();
  const primeiro = mundo.remessa.enviar(frases(1));
  await mundo.remessa.enviar(frases(2));
  await primeiro;
  await adiante();
  assert.deepStrictEqual(mundo.anki.corposDe('/jobs').map(c => c.jobId), ['u1']);
});

test('o progresso fechado sem nenhum job criado esquece a Remessa e deixa o armazenamento limpo', async () => {
  const mundo = await montar({ ajustes: new Error('sem preset') });
  mundo.remessa.progressoAbriu();
  await mundo.remessa.enviar(frases(1));
  await adiante();
  mundo.remessa.progressoFechou();
  await adiante();
  assert.strictEqual(mundo.remessa.foto().ativa, false);
  assert.strictEqual(mundo.armazenamento.guardado(), undefined);
});
