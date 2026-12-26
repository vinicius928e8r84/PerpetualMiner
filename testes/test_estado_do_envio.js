'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../painel/painel-envio-estado.js');
const { SituacaoDoEnvio, FaseDaRemessa } = globalThis.PerpetualMiner;

const { ESTADO, ESPERA, AJUDA, situacaoDoEnvio, terminou, retomavel, foraDoResumo, doCodigo } = SituacaoDoEnvio;
const AGORA = Date.parse('2026-09-18T12:00:00Z');
const ENVIO = { id: 'e1', jobId: 'e1', falhaAoCriar: null };
const de = (job, contexto = {}, envio = ENVIO) => situacaoDoEnvio(envio, job, { agora: AGORA, ...contexto });
const rodando = (mais = {}) => ({ status: 'running', stage: 'generate_cards', updatedAt: '2026-09-18T11:59:00Z', ...mais });
const espera = (job, contexto) => { const s = de(job, contexto); return [s.estado, s.espera]; };
const linha = codigo => { const { fala, noPainel, ajuda, chave } = doCodigo(codigo); return [fala, noPainel, ajuda, chave]; };

function provarOsEstadosAntesDeComecar() {
  assert.deepStrictEqual(Object.values(ESTADO).sort(),
    ['andando', 'apagado', 'concluido', 'criando', 'desconhecido', 'emParte', 'esperando', 'naFila', 'naoComecou', 'naoConcluido', 'parado']);

  assert.strictEqual(de(null, {}, { id: 'e1', jobId: null, falhaAoCriar: null }).estado, ESTADO.CRIANDO);
  assert.deepStrictEqual(de(null, {}, { jobId: null, falhaAoCriar: { semResposta: true, causa: 'x' } }), { estado: ESTADO.NAO_COMECOU, causa: 'semResposta' });
  assert.deepStrictEqual(de(null, {}, { jobId: null, falhaAoCriar: { semResposta: false, causa: 'x' } }), { estado: ESTADO.NAO_COMECOU, causa: 'erro' });
  assert.deepStrictEqual(de(null, {}, { jobId: null, falhaAoCriar: { motivo: 'ENV-03.motivoAjustes', causa: 'x' } }), { estado: ESTADO.NAO_COMECOU, causa: 'ajustes' });
  assert.strictEqual(de(rodando(), { desconhecido: true }).estado, ESTADO.DESCONHECIDO);
  assert.deepStrictEqual(de(null), { estado: ESTADO.NA_FILA, etapa: 'queued', feitos: 0, total: 0 });
  assert.strictEqual(de({ status: 'queued', stage: 'queued' }).estado, ESTADO.NA_FILA);
  assert.deepStrictEqual(de(rodando({ stage: 'generate_audio', progress: { done: 1, total: 4 } })), { estado: ESTADO.ANDANDO, etapa: 'generate_audio', feitos: 1, total: 4 });
  assert.deepStrictEqual(de(rodando({ progress: {} })), { estado: ESTADO.ANDANDO, etapa: 'generate_cards', feitos: 0, total: 0 });
}

function provarAEspera() {
  assert.strictEqual(de(rodando({ waiting: { reason: 'plan_limit' } }), { ankiFechado: true }).estado, ESTADO.PARADO);
  assert.strictEqual(de({ status: 'queued', stage: 'queued' }, { ankiFechado: true }).estado, ESTADO.PARADO);
  assert.deepStrictEqual(espera(rodando({ waiting: { reason: 'plan_limit' } })), [ESTADO.ESPERANDO, ESPERA.PLANO]);
  assert.deepStrictEqual(espera(rodando({ waiting: { reason: 'monthly_cap' } })), [ESTADO.ESPERANDO, ESPERA.TETO]);
  assert.deepStrictEqual(espera(rodando({ stage: 'generate_images', waiting: { reason: 'photo_quota' } })), [ESTADO.ESPERANDO, ESPERA.FOTOS]);
  assert.deepStrictEqual(espera(rodando({ stage: 'wait_anki', waiting: { reason: 'other_profile', profile: 'A', marked: 'B' } })), [ESTADO.ESPERANDO, ESPERA.OUTRO_PERFIL]);
  assert.deepStrictEqual(espera(rodando({ stage: 'wait_anki', waiting: { reason: 'profile_missing', marked: 'B' } })), [ESTADO.ESPERANDO, ESPERA.PERFIL_SUMIU]);
  assert.strictEqual(de(rodando({ stage: 'wait_anki', updatedAt: '2026-09-18T11:56:00Z' })).estado, ESTADO.ANDANDO);
  assert.deepStrictEqual(espera(rodando({ stage: 'wait_anki', updatedAt: '2026-09-18T11:55:00Z' })), [ESTADO.ESPERANDO, ESPERA.ANKI]);
  assert.strictEqual(de({ status: 'queued', stage: 'wait_anki', updatedAt: '2026-09-18T11:00:00Z' }).estado, ESTADO.NA_FILA);
  assert.strictEqual(de(rodando({ waiting: { reason: 'novidade' } })).estado, ESTADO.ANDANDO);
}

function provarOsEstadosFinais() {
  assert.deepStrictEqual(de({ status: 'completed', stage: 'completed' }), { estado: ESTADO.CONCLUIDO });
  assert.deepStrictEqual(de({ status: 'partial', stage: 'partial', lastError: 'cards_failed' }), { estado: ESTADO.EM_PARTE, motivo: 'cards_failed' });
  assert.deepStrictEqual(de({ status: 'failed', stage: 'failed', lastError: 'openai_key_rejected' }), { estado: ESTADO.NAO_CONCLUIDO, motivo: 'openai_key_rejected' });
  assert.strictEqual(de({ status: 'failed', lastError: 'x', waiting: { reason: 'plan_limit' } }, { ankiFechado: true }).estado, ESTADO.NAO_CONCLUIDO);
  assert.deepStrictEqual(de({ status: 'failed', stage: 'failed', lastError: 'frases_apagadas', wiped: true }), { estado: ESTADO.APAGADO });
  assert.strictEqual(de({ status: 'failed', lastError: 'frases_apagadas' }).estado, ESTADO.APAGADO);
  assert.deepStrictEqual(de({ status: 'completed', wiped: true }), { estado: ESTADO.CONCLUIDO });
  assert.deepStrictEqual(de({ status: 'partial', wiped: true, lastError: 'cards_failed' }), { estado: ESTADO.EM_PARTE, motivo: 'cards_failed', apagadas: true });
  assert.strictEqual(retomavel(de({ status: 'partial', wiped: true, lastError: 'cards_failed' })), false);
  assert.strictEqual(retomavel(de({ status: 'partial', lastError: 'cards_failed' })), true);
}

function provarOQueCadaEstadoPermite() {
  const TABELA = {
    [ESTADO.CRIANDO]:        [false,    false,     false],
    [ESTADO.NAO_COMECOU]:    [true,     false,     false],
    [ESTADO.DESCONHECIDO]:   [true,     false,     true],
    [ESTADO.NA_FILA]:        [false,    false,     false],
    [ESTADO.ANDANDO]:        [false,    false,     false],
    [ESTADO.PARADO]:         [false,    false,     false],
    [ESTADO.ESPERANDO]:      [false,    false,     false],
    [ESTADO.CONCLUIDO]:      [true,     false,     false],
    [ESTADO.EM_PARTE]:       [true,     true,      false],
    [ESTADO.NAO_CONCLUIDO]:  [true,     true,      false],
    [ESTADO.APAGADO]:        [true,     false,     true],
  };
  assert.deepStrictEqual(Object.keys(TABELA).sort(), Object.values(ESTADO).sort());
  for (const [estado, esperado] of Object.entries(TABELA)) {
    assert.deepStrictEqual([terminou({ estado }), retomavel({ estado }), foraDoResumo({ estado })], esperado, estado);
  }
}

function provarAContagemPorIdioma() {
  const envios = [
    { id: 'a', jobId: 'a', lang: 'en', baralho: 'PM::Inglês', ids: [1, 2, 3, 4] },
    { id: 'b', jobId: null, lang: 'en', ids: [5], falhaAoCriar: { semResposta: true, causa: 'x' } },
    { id: 'c', jobId: 'c', lang: 'ru', baralho: 'PM::Russo', ids: [6] },
    { id: 'd', jobId: 'd', lang: 'ru', ids: [7] },
    { id: 'e', jobId: 'e', lang: 'en', ids: [8] },
  ];
  const jobs = {
    a: { status: 'partial', lastError: 'openai_key_rejected', successfulPhraseIds: [1, 2, 3], failedPhraseIds: [3, 4], duplicatePhraseIds: ['2'] },
    c: { status: 'completed', successfulPhraseIds: [6] },
    d: { status: 'failed', lastError: 'frases_apagadas', wiped: true },
  };
  const estadoDoJob = envio => jobs[envio.jobId] || null;
  const situacaoDe = envio => situacaoDoEnvio(envio, estadoDoJob(envio), { desconhecido: envio.id === 'e', agora: AGORA });
  assert.deepStrictEqual(SituacaoDoEnvio.contagemPorIdioma(envios, situacaoDe, estadoDoJob), [
    { lang: 'en', baralho: 'PM::Inglês', total: 5, enviadas: [1], duplicadas: [2], falhas: 3, cartoes: 1, codigo: 'openai_key_rejected' },
    { lang: 'ru', baralho: 'PM::Russo', total: 1, enviadas: [6], duplicadas: [], falhas: 0, cartoes: 1, codigo: undefined },
  ]);
}

function provarOQueOEnvioContaAoRelato() {
  const item = (envio, job) => ({ envio, estado: job, situacao: situacaoDoEnvio(envio, job, { agora: AGORA }) });
  const emParte = item({ id: 'a', jobId: 'a', lang: 'en', baralho: 'PM::Baralho da Ana', ids: [1, 2, 3] },
    { status: 'partial', stage: 'wait_anki', lastError: 'anki_write_failed', successfulPhraseIds: [1, 2], failedPhraseIds: [3] });
  const concluido = item({ id: 'b', jobId: 'b', lang: 'ru', ids: [4] }, { status: 'completed', stage: 'done', successfulPhraseIds: [4] });
  const andando = item({ id: 'c', jobId: 'c', lang: 'en', ids: [5, 6] }, rodando({ lastError: 'openai_rate_limited' }));

  assert.strictEqual(SituacaoDoEnvio.paraORelato([]), null, 'sem Envio, o relato não leva o campo');
  assert.deepStrictEqual(SituacaoDoEnvio.paraORelato([concluido, emParte]),
    { etapa: 'wait_anki', terminouComo: 'em_parte', cartoes: 4, falhas: 1, codigos: ['anki_write_failed'] },
    'a Etapa é a do Envio que não entrou inteiro, e nenhum nome de Baralho vai junto');
  assert.deepStrictEqual(SituacaoDoEnvio.paraORelato([concluido]),
    { etapa: 'done', terminouComo: 'concluido', cartoes: 1, falhas: 0, codigos: [] });
  assert.deepStrictEqual(SituacaoDoEnvio.paraORelato([concluido, andando]),
    { etapa: 'generate_cards', terminouComo: null, cartoes: 3, falhas: 0, codigos: ['openai_rate_limited'] },
    'enquanto um Envio anda, ainda não terminou, e as frases dele não contam como falha');
  const falhou = item({ id: 'd', jobId: 'd', lang: 'en', ids: [7] }, { status: 'failed', stage: 'generate_cards', lastError: 'openai_key_rejected' });
  assert.strictEqual(SituacaoDoEnvio.paraORelato([falhou]).terminouComo, 'nao_concluido');
  assert.strictEqual(SituacaoDoEnvio.paraORelato([falhou, concluido]).terminouComo, 'em_parte', 'um entrou e outro não: o todo entrou em parte');
  const semCriar = item({ id: 'e', jobId: null, lang: 'en', ids: [8], falhaAoCriar: { semResposta: true, causa: 'x' } }, null);
  assert.deepStrictEqual(SituacaoDoEnvio.paraORelato([semCriar]),
    { etapa: null, terminouComo: 'nao_comecou', cartoes: 1, falhas: 1, codigos: [] });
}

function provarQueOResumoContaOsCartoesCriados() {
  const cartao = (frase, status) => ({ phraseId: frase, status, error: null });
  const contar = (ids, job) => {
    const envio = { id: 'a', jobId: 'a', lang: 'en', ids };
    const estadoDoJob = () => ({ status: 'completed', ...job });
    const situacaoDe = daLista => situacaoDoEnvio(daLista, estadoDoJob(), { agora: AGORA });
    const [idioma] = SituacaoDoEnvio.contagemPorIdioma([envio], situacaoDe, estadoDoJob);
    return idioma;
  };

  const doisTermos = contar([1], { successfulPhraseIds: [1], cards: { '1-0': cartao(1, 'added'), '1-1': cartao(1, 'added') } });
  assert.deepStrictEqual([doisTermos.enviadas, doisTermos.cartoes], [[1], 2]);

  const umTermo = contar([1], { successfulPhraseIds: [1], cards: { '1-0': cartao(1, 'added') } });
  assert.deepStrictEqual([umTermo.enviadas, umTermo.cartoes], [[1], 1]);

  const nenhum = contar([1], { status: 'failed', failedPhraseIds: [1], cards: { '1-0': cartao(1, 'failed'), '1-1': cartao(1, 'failed') } });
  assert.deepStrictEqual([nenhum.falhas, nenhum.cartoes], [1, 0]);

  const umFalhou = contar([1], { status: 'partial', successfulPhraseIds: [], failedPhraseIds: [1], cards: { '1-0': cartao(1, 'added'), '1-1': cartao(1, 'failed') } });
  assert.deepStrictEqual([umFalhou.enviadas, umFalhou.falhas, umFalhou.cartoes], [[], 1, 1]);

  const umJaExistia = contar([1], { successfulPhraseIds: [1], cards: { '1-0': cartao(1, 'added'), '1-1': cartao(1, 'duplicate') } });
  assert.deepStrictEqual([umJaExistia.enviadas, umJaExistia.duplicadas, umJaExistia.cartoes], [[1], [], 1]);

  const todosJaExistiam = contar([1], { successfulPhraseIds: [1], duplicatePhraseIds: [1], cards: { '1-0': cartao(1, 'duplicate'), '1-1': cartao(1, 'duplicate') } });
  assert.deepStrictEqual([todosJaExistiam.enviadas, todosJaExistiam.duplicadas, todosJaExistiam.cartoes], [[], [1], 0]);

  const duasFrases = contar([1, 2], { successfulPhraseIds: [1, 2], cards: { '1-0': cartao(1, 'added'), '1-1': cartao(1, 'added'), '2-0': cartao(2, 'added') } });
  assert.deepStrictEqual([duasFrases.enviadas, duasFrases.cartoes], [[1, 2], 3]);

  const doHistoricoSemCartoes = contar([1, 2], { successfulPhraseIds: [1, 2] });
  assert.deepStrictEqual([doHistoricoSemCartoes.enviadas, doHistoricoSemCartoes.cartoes], [[1, 2], 2]);
}

function provarOsMotivosDeCadaCodigo() {
  assert.deepStrictEqual(linha('openai_key_missing'), ['ONB-23.motivoSemChave', 'ONB-23.motivoSemChave', AJUDA.TROCAR_A_CHAVE, true]);
  assert.deepStrictEqual(linha('openai_key_rejected'), ['ONB-23.motivoChaveRecusada', 'ONB-23.motivoChaveRecusada', AJUDA.TROCAR_A_CHAVE, true]);
  assert.deepStrictEqual(linha('openai_no_credit'), ['ONB-23.motivoSemCredito', 'ONB-23.motivoSemCredito', AJUDA.TROCAR_A_CHAVE, true]);
  for (const codigo of ['openai_rate_limited', 'openai_unreachable', 'generation_error', 'empty_response']) {
    assert.deepStrictEqual(linha(codigo), ['ONB-23.motivoOpenAI', 'ONB-23.motivoOpenAI', AJUDA.TENTAR, false], codigo);
  }
  assert.deepStrictEqual(linha('chatgpt_rejected'), ['ONB-23.motivoChatGPT', null, AJUDA.TENTAR, true]);
  assert.deepStrictEqual(linha('chatgpt_signed_out'), ['ONB-23.motivoChatGPT', 'CFG-46.noEnvio', AJUDA.ESCOLHER_QUEM_PAGA, true]);
  assert.deepStrictEqual(linha('chatgpt_not_eligible'), ['ONB-23.motivoChatGPT', 'CFG-35.erroChatgptNaoServe', AJUDA.USAR_A_CHAVE, true]);
  assert.deepStrictEqual(linha('chatgpt_usage_limit'), ['ONB-23.motivoOutro', 'ENV-20.limite', AJUDA.GERENCIAR_USO, true]);
  assert.deepStrictEqual(linha('note_type_missing'), ['ONB-23.motivoTipoDeNota', 'ONB-23.motivoTipoDeNota', AJUDA.TENTAR, false]);
  assert.deepStrictEqual(linha('anki_write_failed'), ['ONB-23.motivoAnki', 'ONB-23.motivoAnki', AJUDA.TENTAR, false]);
  assert.deepStrictEqual(linha('keyword_missing'), ['ONB-23.motivoSemPalavra', 'ONB-23.motivoSemPalavra', AJUDA.TENTAR, false]);
  for (const codigo of ['cards_failed', 'novidade', 'toString', null, undefined]) {
    assert.deepStrictEqual(linha(codigo), ['ONB-23.motivoOutro', null, AJUDA.TENTAR, true], String(codigo));
  }
}

function provarQueCadaCodigoTemTextoNaVoz() {
  require('../lib/voz/catalogo.js');
  require('../lib/voz/catalogo-configuracoes.js');
  require('../lib/voz/catalogo-anki.js');
  require('../lib/voz/catalogo-boas-vindas.js');
  require('../lib/voz/catalogo-envio.js');
  require('../lib/voz/catalogo-nivel.js');
  require('../lib/voz/catalogo-relato.js');
  require('../lib/voz/texto.js');
  const codigos = ['openai_key_missing', 'openai_key_rejected', 'openai_no_credit', 'openai_rate_limited', 'chatgpt_signed_out', 'chatgpt_not_eligible', 'chatgpt_usage_limit', 'note_type_missing', 'anki_write_failed', 'keyword_missing', null];
  for (const codigo of codigos) {
    for (const id of [doCodigo(codigo).fala, doCodigo(codigo).noPainel].filter(Boolean)) assert.ok(globalThis.PerpetualMiner.textoDaVoz(id), id);
  }
}

const { FASE, EVENTO, PRAZO_DO_PEDIDO_MS, proxima, aceita } = FaseDaRemessa;

function provarAsTransicoesDaFase() {
  const depoisDe = (eventos, fase = FASE.PARADA) => eventos.reduce((f, evento) => proxima(f, typeof evento === 'string' ? { tipo: evento } : evento), fase);
  const CRIOU = { tipo: EVENTO.CRIOU, sobrou: true };
  const NADA_SOBROU = { tipo: EVENTO.CRIOU, sobrou: false };

  assert.deepStrictEqual(Object.values(FASE).sort(), ['acompanhando', 'criando', 'parada', 'resumo']);
  assert.ok(PRAZO_DO_PEDIDO_MS > 0 && PRAZO_DO_PEDIDO_MS <= 30_000);

  assert.strictEqual(depoisDe([EVENTO.CRIAR]), FASE.CRIANDO);
  assert.strictEqual(depoisDe([EVENTO.CRIAR, CRIOU]), FASE.ACOMPANHANDO);
  assert.strictEqual(depoisDe([EVENTO.CRIAR, CRIOU, EVENTO.RESUMIR]), FASE.RESUMO);
  assert.strictEqual(depoisDe([EVENTO.CRIAR, CRIOU, EVENTO.RESUMIR, { tipo: EVENTO.RESPONDER, tentar: false }]), FASE.PARADA);
  assert.strictEqual(depoisDe([EVENTO.CRIAR, CRIOU, EVENTO.RESUMIR, { tipo: EVENTO.RESPONDER, tentar: true }]), FASE.ACOMPANHANDO);
  assert.strictEqual(depoisDe([EVENTO.CRIAR, CRIOU, EVENTO.RESUMIR, { tipo: EVENTO.RESPONDER, tentar: true }, EVENTO.CRIAR]), FASE.CRIANDO);
  assert.strictEqual(depoisDe([EVENTO.CRIAR, NADA_SOBROU]), FASE.PARADA);
  assert.strictEqual(depoisDe([EVENTO.CRIAR, CRIOU, EVENTO.CRIAR]), FASE.CRIANDO);
  assert.strictEqual(depoisDe([EVENTO.CRIAR, CRIOU, EVENTO.ESQUECER]), FASE.PARADA);
  for (const fase of Object.values(FASE)) assert.strictEqual(proxima(fase, { tipo: EVENTO.APAGAR_TUDO }), FASE.PARADA, fase);
}

function provarOQueCadaFaseAceita() {
  const ACEITA = {
    [FASE.PARADA]: [EVENTO.CRIAR, EVENTO.APAGAR_TUDO],
    [FASE.CRIANDO]: [EVENTO.CRIOU, EVENTO.APAGAR_TUDO],
    [FASE.ACOMPANHANDO]: [EVENTO.CRIAR, EVENTO.RESUMIR, EVENTO.ESQUECER, EVENTO.APAGAR_TUDO],
    [FASE.RESUMO]: [EVENTO.RESPONDER, EVENTO.APAGAR_TUDO],
  };
  for (const fase of Object.values(FASE)) {
    for (const tipo of Object.values(EVENTO)) {
      assert.strictEqual(aceita(fase, tipo), ACEITA[fase].includes(tipo), `${fase} × ${tipo}`);
      if (!ACEITA[fase].includes(tipo)) assert.strictEqual(proxima(fase, { tipo, sobrou: true, tentar: true }), fase, `${fase} × ${tipo}`);
    }
  }
  for (const fase of Object.values(FASE)) assert.ok(ACEITA[fase].some(tipo => proxima(fase, { tipo, sobrou: true, tentar: true }) !== fase), fase);
}

require('../lib/envio-gravado.js');
const { EnvioGravado } = globalThis.PerpetualMiner;
const { EVENTO: EVENTO_GRAVADO, proximo, criar } = EnvioGravado;
const ENVIOS = [{ id: 'a', lang: 'en', ids: [1], jobId: 'a' }];
const SO_A_MARCA = { envios: [], apagarFrases: true };
const COM_MARCA = { envios: ENVIOS, apagarFrases: true };

function provarAsTransicoesDoGravado() {
  const TABELA = [
    [null,               { envios: ENVIOS },  null,         SO_A_MARCA,   null],
    [{ envios: ENVIOS }, { envios: ENVIOS },  null,         SO_A_MARCA,   { envios: ENVIOS }],
    [COM_MARCA,          COM_MARCA,           SO_A_MARCA,   SO_A_MARCA,   { envios: ENVIOS }],
    [SO_A_MARCA,         COM_MARCA,           SO_A_MARCA,   SO_A_MARCA,   null],
  ];
  for (const [guardado, ...esperados] of TABELA) {
    [EVENTO_GRAVADO.ACOMPANHAR, EVENTO_GRAVADO.ESQUECER, EVENTO_GRAVADO.APAGAR_TUDO, EVENTO_GRAVADO.CONFIRMOU].forEach((tipo, i) => {
      assert.deepStrictEqual(proximo(guardado, { tipo, envios: ENVIOS }), esperados[i], `${JSON.stringify(guardado)} × ${tipo}`);
    });
  }
  assert.deepStrictEqual(proximo(COM_MARCA, { tipo: 'novidade' }), COM_MARCA);
}

async function provarOGravadoNoStorage() {
  const guardado = {};
  const storage = {
    get: async chaves => Object.fromEntries(Object.keys(chaves).map(chave => [chave, chave in guardado ? guardado[chave] : chaves[chave]])),
    set: async valores => { Object.assign(guardado, valores); },
    remove: async chave => { delete guardado[chave]; },
  };
  const gravado = criar(storage);
  await gravado.mudar(EVENTO_GRAVADO.APAGAR_TUDO);
  await gravado.mudar(EVENTO_GRAVADO.ACOMPANHAR, { envios: ENVIOS });
  assert.deepStrictEqual(guardado, { pm_envio: COM_MARCA });
  assert.deepStrictEqual(await gravado.ler(), COM_MARCA);
  await gravado.mudar(EVENTO_GRAVADO.ACOMPANHAR, { envios: [], seAinda: () => false });
  assert.deepStrictEqual(guardado, { pm_envio: COM_MARCA });
  await gravado.mudar(EVENTO_GRAVADO.CONFIRMOU);
  assert.deepStrictEqual(guardado, { pm_envio: { envios: ENVIOS } });
  await gravado.mudar(EVENTO_GRAVADO.ESQUECER);
  assert.deepStrictEqual(guardado, {});
}

(async () => {
  provarOsEstadosAntesDeComecar();
  provarAEspera();
  provarOsEstadosFinais();
  provarOQueCadaEstadoPermite();
  provarAContagemPorIdioma();
  provarQueOResumoContaOsCartoesCriados();
  provarOQueOEnvioContaAoRelato();
  provarOsMotivosDeCadaCodigo();
  provarQueCadaCodigoTemTextoNaVoz();
  provarAsTransicoesDaFase();
  provarOQueCadaFaseAceita();
  provarAsTransicoesDoGravado();
  await provarOGravadoNoStorage();

  console.log('estado do envio ok');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
