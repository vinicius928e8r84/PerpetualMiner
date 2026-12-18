'use strict';

const assert = require('assert');
const test = require('node:test');
const { montar, adiante, frases, situacoes, gravadoDe, json, Remessa } = require('./remessa_em_memoria.js');

const SEM_RESPOSTA = () => { throw new Error('Failed to fetch'); };
const DOIS_SEGUNDOS = 2000;

async function comEnvios(...ids) {
  const mundo = await montar();
  await mundo.remessa.enviar(frases(...ids));
  await adiante();
  mundo.anki.limparOsPedidos();
  return mundo;
}

test('uma leitura só de /jobs/list a cada 2 segundos, qualquer que seja o número de Envios, e nenhum /jobs/get', async () => {
  const mundo = await comEnvios(1, 2);
  await mundo.relogio.passar(DOIS_SEGUNDOS * 3);
  assert.deepStrictEqual(mundo.anki.todosOsPedidos(), ['/jobs/list', '/jobs/list', '/jobs/list']);
  assert.strictEqual(mundo.tetoAtualizado, 4);
});

test('a cada volta o relógio lê os Envios: o que a Conexão não conhece vira desconhecido, e sem notícia a Conexão é conferida', async () => {
  const mundo = await comEnvios(1, 2);
  mundo.anki.mudar('u1', { status: 'running', stage: 'generate_cards' });
  mundo.anki.esquecer('u2');
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.deepStrictEqual(situacoes(mundo), [['u1', 'andando'], ['u2', 'desconhecido']]);
  assert.strictEqual(mundo.remessa.foto().semNoticia, false);
  mundo.anki.responderSempre('/jobs/list', SEM_RESPOSTA);
  const antes = mundo.painel.conferidas;
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.deepStrictEqual([mundo.remessa.foto().semNoticia, mundo.painel.conferidas - antes], [true, 1]);
  assert.deepStrictEqual(situacoes(mundo), [['u1', 'andando'], ['u2', 'desconhecido']]);
  mundo.anki.voltar('/jobs/list');
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.strictEqual(mundo.remessa.foto().semNoticia, false);
});

test('com a Conexão desligada a Remessa confere a Conexão mesmo quando a leitura dos Envios responde, e o Envio fica parado', async () => {
  const mundo = await comEnvios(1);
  mundo.painel.desligada = true;
  const antes = mundo.painel.conferidas;
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.strictEqual(mundo.painel.conferidas - antes, 1);
  assert.strictEqual(mundo.remessa.foto().semNoticia, false);
  assert.deepStrictEqual(situacoes(mundo), [['u1', 'parado']]);
});

test('o Envio que a Conexão manda esperar aparece com o motivo: plano no limite, teto do mês, outro perfil e perfil sumido', async () => {
  const mundo = await comEnvios(1, 2, 3);
  mundo.anki.mudar('u1', { status: 'running', stage: 'generate_cards', waiting: { reason: 'plan_limit' } });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.deepStrictEqual(mundo.remessa.foto().envios.map(i => [i.situacao.estado, i.situacao.espera]), [['esperando', 'plano'], ['naFila', undefined]]);
  for (const [motivo, espera] of [['monthly_cap', 'teto'], ['other_profile', 'outroPerfil'], ['profile_missing', 'perfilSumiu']]) {
    mundo.anki.mudar('u1', { waiting: { reason: motivo, marked: 'Beto', profile: 'Ana' } });
    await mundo.relogio.passar(DOIS_SEGUNDOS);
    assert.strictEqual(mundo.remessa.foto().envios[0].situacao.espera, espera);
  }
});

test('a foto traz o desfecho de cada Envio, o resumo por Idioma e quando o Resumo está pronto', async () => {
  const mundo = await comEnvios(1, 2, 3);
  assert.strictEqual(mundo.remessa.foto().pronto, false);
  mundo.anki.mudar('u1', {
    status: 'partial', lastError: 'generation_error', successfulPhraseIds: [1], failedPhraseIds: [3], duplicatePhraseIds: [],
    cards: { '1-0': { status: 'added' }, '1-1': { status: 'added' }, '3-0': { status: 'failed' } },
  });
  mundo.anki.mudar('u2', { status: 'completed', successfulPhraseIds: [2], duplicatePhraseIds: [2], cards: { '2-0': { status: 'duplicate' } } });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  const foto = mundo.remessa.foto();
  assert.deepStrictEqual(foto.envios.map(i => [i.situacao.estado, i.desfecho.frases, i.desfecho.cartoes]), [
    ['emParte', { enviadas: [1], jaEstavam: [], naoEntraram: [3] }, { criados: 2, prontos: 2, total: 3 }],
    ['concluido', { enviadas: [2], jaEstavam: [2], naoEntraram: [] }, { criados: 0, prontos: 1, total: 1 }],
  ]);
  assert.deepStrictEqual(foto.idiomas.map(i => [i.lang, i.total, i.enviadas, i.duplicadas, i.falhas, i.cartoes]), [['en', 2, [1], [], 1, 2], ['ru', 1, [], [2], 0, 0]]);
  assert.deepStrictEqual([foto.pronto, foto.todosTerminaram, foto.algumPendente], [true, true, false]);
});

test('a Remessa para de ler quando não há Envio andando', async () => {
  const mundo = await comEnvios(1);
  mundo.anki.mudar('u1', { status: 'completed' });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  await mundo.relogio.passar(DOIS_SEGUNDOS * 2);
  assert.strictEqual(mundo.anki.pedidos('/jobs/list'), 1);
});

test('uma Remessa guardada é retomada ao abrir o Painel: o que tem corpo e não tem job é criado, o resto só é acompanhado', async () => {
  const guardado = { envios: [
    { id: 'a', lang: 'en', ids: [1], jobId: 'a', criadoEm: 1, falhaAoCriar: null, baralho: 'EN' },
    { id: 'b', lang: 'ru', ids: [2], jobId: null, criadoEm: 1, falhaAoCriar: null, baralho: 'RU', corpo: { jobId: 'b', lang: 'ru', entries: [{ phraseId: 2, line: 'x' }] } },
    { id: 'c', lang: 'en', ids: [3], jobId: null, criadoEm: 1, falhaAoCriar: { semResposta: false, causa: 'c' }, corpo: { jobId: 'c', entries: [] } },
  ] };
  const mundo = await montar({ guardado });
  mundo.anki.mudar('a', { status: 'running', stage: 'generate_cards' });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.deepStrictEqual(mundo.anki.todosOsPedidos().slice(0, 2), ['/jobs', '/jobs/list']);
  assert.deepStrictEqual(mundo.anki.corposDe('/jobs').map(c => c.jobId), ['b']);
  assert.deepStrictEqual(gravadoDe(mundo).envios.map(e => [e.id, e.jobId]), [['a', 'a'], ['b', 'b'], ['c', null]]);
  assert.deepStrictEqual(situacoes(mundo), [['a', 'andando'], ['b', 'naFila'], ['c', 'naoComecou']]);
  const sem = await montar({ guardado: { envios: [{ id: 'z', lang: 'en', ids: [1], jobId: null, criadoEm: 1, falhaAoCriar: null }] } });
  assert.deepStrictEqual([sem.remessa.foto().ativa, sem.anki.todosOsPedidos()], [false, []]);
});

test('o Envio retomado de uma Remessa que a Conexão já terminou aparece terminado ao abrir o Painel', async () => {
  const guardado = { envios: [{ id: 'a', lang: 'en', ids: [1], jobId: 'a', criadoEm: 1, falhaAoCriar: null, baralho: 'EN' }] };
  const mundo = await montar({ guardado, retomar: false });
  mundo.anki.mudar('a', { status: 'completed', successfulPhraseIds: [1] });
  await mundo.remessa.retomar();
  await adiante();
  assert.deepStrictEqual(situacoes(mundo), [['a', 'concluido']]);
  assert.strictEqual(mundo.remessa.foto().pronto, true);
});

test('o apagar das Frases pedido de outro lugar encerra o acompanhamento só quando não resta Envio e é na área local', async () => {
  const mundo = await comEnvios(1);
  mundo.mudancas.length = 0;
  mundo.remessa.aoMudarOArmazenamento({ pm_envio: { newValue: { apagarFrases: true, envios: [{}] } } }, 'local');
  mundo.remessa.aoMudarOArmazenamento({ pm_envio: { newValue: { apagarFrases: true, envios: [] } } }, 'sync');
  assert.deepStrictEqual(mundo.mudancas, []);
  mundo.remessa.aoMudarOArmazenamento({ pm_envio: { newValue: { apagarFrases: true, envios: [] } } }, 'local');
  await adiante();
  assert.deepStrictEqual(mundo.mudancas.map(([mudanca]) => mudanca), [Remessa.MUDANCA.ENCERROU]);
  assert.deepStrictEqual([mundo.remessa.foto().ativa, mundo.relogio.repeticoes()], [false, []]);
});

test('o apagar das Frases pedido de fora, sem Remessa acompanhada, não mexe em nada', async () => {
  const mundo = await montar();
  mundo.remessa.aoMudarOArmazenamento({ pm_envio: { newValue: { apagarFrases: true, envios: [] } } }, 'local');
  await adiante();
  assert.deepStrictEqual(mundo.mudancas, []);
});

test('Apagar tudo encerra, grava só a marca, e o Envio que ainda estava sendo criado não volta', async () => {
  const mundo = await comEnvios(1);
  mundo.mudancas.length = 0;
  await mundo.remessa.esquecer();
  assert.deepStrictEqual(mundo.mudancas.map(([mudanca]) => mudanca), [Remessa.MUDANCA.ENCERROU]);
  assert.deepStrictEqual(gravadoDe(mundo), { envios: [], apagarFrases: true });
  assert.deepStrictEqual([mundo.remessa.foto().fase, mundo.remessa.foto().ativa, mundo.relogio.repeticoes()], ['parada', false, []]);

  const noMeio = await montar();
  let soltar;
  const segurada = new Promise(resolve => { soltar = resolve; });
  noMeio.anki.responderSempre('/jobs', async corpo => { await segurada; return json(201, { jobId: corpo.jobId, status: 'queued' }); });
  const enviando = noMeio.remessa.enviar(frases(1, 2));
  await adiante();
  await noMeio.remessa.esquecer();
  soltar();
  await enviando;
  await adiante();
  assert.deepStrictEqual([noMeio.anki.pedidos('/jobs'), noMeio.anki.pedidos('/jobs/list')], [1, 0]);
  assert.deepStrictEqual(gravadoDe(noMeio), { envios: [], apagarFrases: true });
  assert.deepStrictEqual([noMeio.remessa.foto().ativa, noMeio.relogio.repeticoes()], [false, []]);
});

test('fechar o progresso: com Envio andando só fecha; sem nenhum job esquece a Remessa', async () => {
  const andando = await comEnvios(1);
  andando.remessa.progressoFechou();
  await adiante();
  assert.deepStrictEqual([andando.remessa.foto().ativa, andando.remessa.foto().progressoAberto, gravadoDe(andando).envios.map(e => e.jobId)], [true, false, ['u1']]);
  const semJob = await montar();
  semJob.anki.responderSempre('/jobs', () => json(500, { error: 'x' }));
  await semJob.remessa.enviar(frases(1));
  await adiante();
  semJob.remessa.progressoFechou();
  await adiante();
  assert.deepStrictEqual([semJob.remessa.foto().ativa, semJob.armazenamento.guardado(), semJob.relogio.repeticoes()], [false, undefined, []]);
});

test('fechar o progresso com todos terminados e alguma pendência desiste das pendências e pede o Resumo depois', async () => {
  const mundo = await comEnvios(1, 2);
  mundo.anki.mudar('u1', { status: 'completed', successfulPhraseIds: [1] });
  mundo.anki.mudar('u2', { status: 'failed', lastError: 'frases_apagadas' });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.deepStrictEqual([mundo.remessa.foto().todosTerminaram, mundo.remessa.foto().algumPendente, mundo.remessa.foto().desistiuDasPendencias], [true, true, false]);
  mundo.mudancas.length = 0;
  mundo.remessa.progressoFechou();
  assert.deepStrictEqual([mundo.remessa.foto().desistiuDasPendencias, mundo.mudancas.length], [true, 0]);
  await mundo.relogio.passar(0);
  assert.deepStrictEqual(mundo.mudancas.map(([mudanca]) => mudanca), [Remessa.MUDANCA.MUDOU]);
});

test('esquecer um Envio de dois guarda o outro; esquecer o último encerra a Remessa e limpa o armazenamento', async () => {
  const mundo = await comEnvios(1, 2);
  mundo.mudancas.length = 0;
  await mundo.remessa.esquecerOEnvio(mundo.remessa.foto().envios[0].envio);
  assert.deepStrictEqual(gravadoDe(mundo).envios.map(e => e.id), ['u2']);
  assert.deepStrictEqual(mundo.mudancas, [[Remessa.MUDANCA.MUDOU, 'u2:naFila']]);
  mundo.mudancas.length = 0;
  await mundo.remessa.esquecerOEnvio(mundo.remessa.foto().envios[0].envio);
  await adiante();
  assert.deepStrictEqual(mundo.mudancas.map(([mudanca]) => mudanca), [Remessa.MUDANCA.ENCERROU]);
  assert.deepStrictEqual([mundo.armazenamento.guardado(), mundo.remessa.foto().ativa, mundo.relogio.repeticoes()], [undefined, false, []]);
});

test('tentar de novo um Envio que falhou pede de novo, devolve ok e volta a acompanhar', async () => {
  const mundo = await comEnvios(1);
  mundo.anki.mudar('u1', { status: 'failed', lastError: 'generation_error', failedPhraseIds: [1] });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  const envio = mundo.remessa.foto().envios[0].envio;
  assert.strictEqual(mundo.remessa.foto().envios[0].situacao.estado, 'naoConcluido');
  mundo.anki.limparOsPedidos();
  assert.strictEqual(await mundo.remessa.tentarDeNovo(envio), true);
  assert.deepStrictEqual(mundo.anki.corposDe('/jobs/retry'), [{ jobId: 'u1' }]);
  assert.strictEqual(mundo.remessa.foto().envios[0].situacao.estado, 'naFila');
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.strictEqual(mundo.anki.pedidos('/jobs/get'), 0);
  assert.strictEqual(mundo.anki.pedidos('/jobs/list'), 1);
});

test('tentar de novo que a Conexão recusa guarda a falha na foto, e o Envio apagado em outro navegador vira apagado', async () => {
  const mundo = await comEnvios(1, 2);
  mundo.anki.mudar('u1', { status: 'partial', lastError: 'openai_rate_limited' });
  mundo.anki.mudar('u2', { status: 'failed', lastError: 'generation_error' });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  const [um, dois] = mundo.remessa.foto().envios.map(i => i.envio);
  mundo.anki.responderSempre('/jobs/retry', () => json(500, { error: 'retry_failed' }));
  assert.strictEqual(await mundo.remessa.tentarDeNovo(um), false);
  assert.match(mundo.remessa.foto().envios[0].falhaAoRetomar, /POST \/jobs\/retry u1 · HTTP 500 · retry_failed/);
  mundo.anki.responderSempre('/jobs/retry', () => json(409, { error: 'job_wiped' }));
  assert.strictEqual(await mundo.remessa.tentarDeNovo(dois), false);
  assert.strictEqual(mundo.remessa.foto().envios[1].situacao.estado, 'naoConcluido');
  assert.strictEqual(mundo.remessa.foto().envios[1].situacao.apagadas, true);
});

test('Usar a minha chave passa pelo Envio acompanhado: ok, sem chave na Conexão e falha', async () => {
  const mundo = await comEnvios(1);
  const envio = mundo.remessa.foto().envios[0].envio;
  assert.deepStrictEqual(await mundo.remessa.usarAChave(envio), { ok: true });
  mundo.anki.responderSempre('/jobs/usar-a-chave', () => json(409, { error: 'openai_key_missing' }));
  assert.deepStrictEqual(await mundo.remessa.usarAChave(envio), { semChave: true });
  mundo.anki.responderSempre('/jobs/usar-a-chave', SEM_RESPOSTA);
  assert.match((await mundo.remessa.usarAChave(envio)).falha, /POST \/jobs\/usar-a-chave u1/);
  assert.strictEqual(mundo.anki.pedidos('/jobs/get'), 0);
});

test('o Resumo pede tentar de novo o Idioma: o Envio que a Conexão retoma volta para a fila', async () => {
  const mundo = await comEnvios(1, 3);
  mundo.anki.mudar('u1', { status: 'partial', lastError: 'generation_error', successfulPhraseIds: [1], failedPhraseIds: [3], cards: { '1-0': { status: 'added' } } });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  assert.strictEqual(mundo.remessa.foto().pronto, true);
  mundo.remessa.resumir();
  assert.strictEqual(mundo.remessa.foto().fase, 'resumo');
  mundo.mudancas.length = 0;
  await mundo.remessa.fecharOResumo('en');
  await adiante();
  assert.strictEqual(mundo.mudancas[0][0], Remessa.MUDANCA.ABRIR);
  assert.strictEqual(mundo.anki.pedidos('/jobs/retry'), 1);
  assert.deepStrictEqual(situacoes(mundo), [['u1', 'naFila']]);
  assert.strictEqual(mundo.remessa.foto().fase, 'acompanhando');
});

test('o Resumo pede tentar de novo o Idioma de um Envio que a Conexão não retoma: o que não entrou vira um Envio novo', async () => {
  const mundo = await comEnvios(1, 3);
  mundo.anki.mudar('u1', { status: 'partial', wiped: true, successfulPhraseIds: [1], failedPhraseIds: [3], cards: { '1-0': { status: 'added' } } });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  mundo.remessa.resumir();
  await mundo.remessa.fecharOResumo('en');
  await adiante();
  assert.strictEqual(mundo.anki.pedidos('/jobs/retry'), 0);
  assert.deepStrictEqual(mundo.anki.corposDe('/jobs').slice(-1).map(c => [c.jobId, c.entries.map(e => e.phraseId)]), [['u2', [3]]]);
  assert.deepStrictEqual(mundo.remessa.foto().envios.map(i => [i.envio.ids, i.situacao.estado]), [[[1], 'emParte'], [[3], 'naFila']]);
  assert.deepStrictEqual(gravadoDe(mundo).envios.map(e => [e.id, e.ids, e.jobId]), [['u1', [1], 'u1'], ['u2', [3], 'u2']]);
});

test('o Resumo respondido sem tentar de novo esquece a Remessa', async () => {
  const mundo = await comEnvios(1);
  mundo.anki.mudar('u1', { status: 'completed', successfulPhraseIds: [1] });
  await mundo.relogio.passar(DOIS_SEGUNDOS);
  mundo.remessa.resumir();
  await mundo.remessa.fecharOResumo();
  assert.deepStrictEqual([mundo.remessa.foto().fase, mundo.remessa.foto().ativa, mundo.armazenamento.guardado()], ['parada', false, undefined]);
});

const APAGAR = '/jobs/apagar-frases';

test('Apagar tudo esquece a Remessa antes de pedir à Conexão que apague, e a marca sai só quando a Conexão confirma', async () => {
  const mundo = await comEnvios(1);
  const visto = [];
  mundo.anki.responderSempre(APAGAR, async () => {
    visto.push([mundo.remessa.foto().ativa, gravadoDe(mundo)]);
    return json(200, {});
  });
  assert.strictEqual(await mundo.remessa.apagarTudo(), true);
  assert.deepStrictEqual(visto, [[false, { envios: [], apagarFrases: true }]]);
  assert.strictEqual(mundo.anki.pedidos(APAGAR), 1);
  assert.strictEqual(gravadoDe(mundo), undefined);
});

test('Apagar tudo com a Conexão sem resposta devolve falso e deixa a marca para a próxima vez', async () => {
  const mundo = await comEnvios(1);
  mundo.anki.responderSempre(APAGAR, SEM_RESPOSTA);
  assert.strictEqual(await mundo.remessa.apagarTudo(), false);
  assert.deepStrictEqual(gravadoDe(mundo), { envios: [], apagarFrases: true });
  mundo.anki.voltar(APAGAR);
  mundo.anki.responderSempre(APAGAR, () => json(200, {}));
  assert.strictEqual(await mundo.remessa.apagarAsFrases(), true);
  assert.strictEqual(gravadoDe(mundo), undefined);
  assert.strictEqual(mundo.anki.pedidos(APAGAR), 2);
});

test('sem marca de apagar nada sai para a Conexão, e pedidos ao mesmo tempo viram um só', async () => {
  const semMarca = await comEnvios(1);
  assert.strictEqual(await semMarca.remessa.apagarAsFrases(), true);
  assert.strictEqual(semMarca.anki.pedidos(APAGAR), 0);

  const mundo = await comEnvios(1);
  await mundo.remessa.esquecer();
  mundo.anki.responderSempre(APAGAR, () => json(200, {}));
  const resultados = await Promise.all([mundo.remessa.apagarAsFrases(), mundo.remessa.apagarAsFrases()]);
  assert.deepStrictEqual(resultados, [true, true]);
  assert.strictEqual(mundo.anki.pedidos(APAGAR), 1);
});
