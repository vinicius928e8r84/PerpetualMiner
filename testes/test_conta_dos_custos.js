'use strict';

const assert = require('assert');
const { prepararAPagina } = require('./painel_de_mentira.js');
const { desenho } = require('./apoio-do-desenho.js');

const { raiz } = prepararAPagina();
raiz.ColunaDoChatGPT = { GERENCIAR_USO: 'https://uso' };
require('../painel/painel-anki-plano.js');

const { PlanoDosCustos: plano, RetratoDosCustos: retrato, SomaDosCustos: soma, textoDaVoz } = raiz;

const RealDate = Date;
function noDia(ano, mes, dia, acao) {
  globalThis.Date = class extends RealDate {
    constructor(...partes) { super(...(partes.length ? partes : [ano, mes, dia, 12])); }
  };
  try { return acao(); } finally { globalThis.Date = RealDate; }
}

function asDatasDeCadaPeriodo() {
  noDia(2026, 0, 5, () => {
    assert.deepStrictEqual(retrato.datasDoPeriodo('hoje'), { periodo: 'hoje', de: '2026-01-05', ate: '2026-01-05' });
    assert.deepStrictEqual(retrato.datasDoPeriodo('mes'), { periodo: 'mes', de: '2026-01-01', ate: '2026-01-05' });
    assert.deepStrictEqual(retrato.datasDoPeriodo('tudo'), { periodo: 'tudo', de: '', ate: '' });
  });
}

function asPartesDeUmEnvio() {
  assert.strictEqual(soma.numero('2.5'), 2.5);
  assert.strictEqual(soma.numero('x'), 0);
  assert.strictEqual(soma.numero(Infinity), 0);
  const zeros = { cartoes: 0, geradas: 0, escolha: 0, triagem: 0, outros: 0, correcao: 0, total: 0 };
  assert.deepStrictEqual(soma.partes({}), zeros);
  assert.deepStrictEqual(soma.partes({ costs: { cardUsd: 1, imageGenerationUsd: 2, imageJudgeUsd: 4, imageGuardUsd: 8, otherUsd: 16, correctionUsd: 32 } }),
    { cartoes: 1, geradas: 2, escolha: 4, triagem: 8, outros: 16, correcao: 32, total: 63 });
}

function aSomaDosEnvios() {
  const envios = [
    { status: 'completed', requestedCards: 3, successfulCards: 2, costs: { cardUsd: 1 }, images: { real: 2, generated: 1, savingsUsd: 0.5 } },
    { status: 'partial', requestedCards: 4, successfulCards: 1, costs: { otherUsd: 2 }, images: { real: 1, savingsUsd: 0.25 } },
    { status: 'failed' },
  ];
  assert.deepStrictEqual(soma.somar(envios, [{ chave: 'real' }, { chave: 'generated' }]), {
    cartoes: 1, geradas: 0, escolha: 0, triagem: 0, outros: 2, correcao: 0, total: 3, economia: 0.75,
    pedidas: 7, enviadas: 3, concluidos: 1, n: 3, imagens: 4, real: 3, generated: 1,
  });
}

function oCartaoDoPlanoDoChatGPT() {
  const dinheiro = valor => `$${valor}`;
  assert.strictEqual(plano.cartao([], dinheiro), null);
  assert.strictEqual(plano.cartao([{}, { plan: { cards: 0, wouldCostUsd: 3 } }], dinheiro), null);
  const secao = plano.cartao([{ plan: { cards: 2, wouldCostUsd: 1.5 } }, {}, { plan: { cards: 3, wouldCostUsd: 0.25 } }], dinheiro);
  assert.deepStrictEqual(desenho(secao), [
    `section#anki-custos-plano.anki-cartao @aria-label=${textoDaVoz('BRG-40.titulo')}`,
    '  h3',
    `    "${textoDaVoz('BRG-40.titulo')}"`,
    '    " "',
    '    small',
    `      "· ${textoDaVoz('BRG-40.cartoes', { n: 5 })}"`,
    '  p',
    `    "${textoDaVoz('BRG-40.economizou', { valor: '$1.75' })}"`,
    '  p.anki-apoio',
    `    "${textoDaVoz('BRG-40.nota')}"`,
    '  p',
    '    a.veio-botao.veio-botao--link href=https://uso target=_blank rel=noopener noreferrer',
    `      "${textoDaVoz('BRG-40.gerenciar')}"`,
  ]);
}

function aVistaQueCadaRetratoPede() {
  const vista = mudancas => retrato.vistaDosCustos({ desligada: false, respondeu: true, carregando: false, erro: null, dados: { envios: [1] }, ...mudancas });
  assert.strictEqual(vista({}), 'dados');
  assert.strictEqual(vista({ dados: { envios: [] } }), 'vazio');
  assert.strictEqual(vista({ dados: null }), 'carregando');
  assert.strictEqual(vista({ carregando: true, erro: 'x' }), 'carregando');
  assert.strictEqual(vista({ erro: 'x' }), 'erro');
  assert.strictEqual(vista({ desligada: true, dados: null }), 'erro');
  assert.strictEqual(vista({ desligada: true }), 'antiga');
  assert.strictEqual(vista({ respondeu: false }), 'esqueleto');
  assert.strictEqual(vista({ respondeu: false, desligada: true }), 'antiga');
}

function oQueALeituraDevolve() {
  const jobs = [{ jobId: 'a' }];
  assert.deepStrictEqual(retrato.resultadoDaLeitura({ ok: true, dados: { jobs } }, 'P'), { envios: jobs, erro: null });
  assert.deepStrictEqual(retrato.resultadoDaLeitura({ ok: true, dados: { jobs: 'x' } }, 'P'), { envios: [], erro: null });
  assert.deepStrictEqual(retrato.resultadoDaLeitura({ ok: false, status: 300, detalhes: 'd' }, 'P'), { envios: null, erro: 'P · HTTP 300' });
  assert.deepStrictEqual(retrato.resultadoDaLeitura({ ok: false, status: 299, detalhes: 'd' }, 'P'), { envios: null, erro: 'P · d' });
  assert.deepStrictEqual(retrato.resultadoDaLeitura({ ok: false, detalhes: 'sem rede' }, 'P'), { envios: null, erro: 'P · sem rede' });
}

function osEnviosDoIdiomaDoMaisNovoAoMaisVelho() {
  const envios = [{ lang: 'en', createdAt: '2026-01-02' }, { lang: 'ru', createdAt: '2026-01-03' }, { lang: 'en', createdAt: '2026-01-04' }];
  const copia = [...envios];
  assert.deepStrictEqual(retrato.enviosDoIdioma(envios, 'all').map(e => e.createdAt), ['2026-01-04', '2026-01-03', '2026-01-02']);
  assert.deepStrictEqual(retrato.enviosDoIdioma(envios, 'en').map(e => e.createdAt), ['2026-01-04', '2026-01-02']);
  assert.deepStrictEqual(envios, copia);
}

function aSituacaoDeCadaEnvio() {
  assert.deepStrictEqual(retrato.statusDoEnvio({ status: 'completed' }), { tom: 'ok', selo: 'veio-selo--ok', retomavel: false });
  assert.deepStrictEqual(retrato.statusDoEnvio({ status: 'partial' }), { tom: 'parte', selo: 'veio-selo--parte', retomavel: true });
  assert.deepStrictEqual(retrato.statusDoEnvio({ status: 'failed' }), { tom: 'erro', selo: 'veio-selo--erro', retomavel: true });
  assert.deepStrictEqual(retrato.statusDoEnvio({ status: 'running' }), { tom: 'andando', selo: 'veio-selo--info', retomavel: false });
  const estado = { apagados: new Set(['b']), falhasAoRetomar: new Map([['a', 'caiu']]) };
  assert.deepStrictEqual(retrato.situacaoDoDetalhe({ jobId: 'a', status: 'failed' }, estado), { apagado: false, retomavel: true, falhaAoRetomar: 'caiu' });
  assert.deepStrictEqual(retrato.situacaoDoDetalhe({ jobId: 'b', status: 'failed' }, estado), { apagado: true, retomavel: false, falhaAoRetomar: undefined });
  assert.deepStrictEqual(retrato.situacaoDoDetalhe({ jobId: 'c', status: 'failed', lastError: 'frases_apagadas' }, estado),
    { apagado: true, retomavel: false, falhaAoRetomar: undefined });
}

function osQueNaoEntraramEAsLinhasDeCusto() {
  assert.strictEqual(retrato.naoEntraram({ failedCards: 2, requestedCards: 9, successfulCards: 1 }), 2);
  assert.strictEqual(retrato.naoEntraram({ requestedCards: 9, successfulCards: 1 }), 8);
  assert.strictEqual(retrato.naoEntraram({ requestedCards: 1, successfulCards: 4 }), 0);
  const p = { cartoes: 1, geradas: 2, escolha: 3, triagem: 4, outros: 0, correcao: 0 };
  const fixas = [['BRG-08.criacaoDeCartoes', 1], ['BRG-08.imagensGeradas', 2], ['BRG-29.escolhaETriagem', 7]];
  assert.deepStrictEqual(retrato.linhasDosCustos(p), fixas);
  assert.deepStrictEqual(retrato.linhasDosCustos({ ...p, outros: 5, correcao: 6 }), [...fixas, ['BRG-29.outros', 5], ['BRG-51', 6]]);
}

asDatasDeCadaPeriodo();
asPartesDeUmEnvio();
aSomaDosEnvios();
oCartaoDoPlanoDoChatGPT();
aVistaQueCadaRetratoPede();
oQueALeituraDevolve();
osEnviosDoIdiomaDoMaisNovoAoMaisVelho();
aSituacaoDeCadaEnvio();
osQueNaoEntraramEAsLinhasDeCusto();
console.log('conta dos custos tests passed');
