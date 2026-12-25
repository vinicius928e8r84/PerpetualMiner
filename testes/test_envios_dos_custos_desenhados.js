'use strict';

const assert = require('assert');
const { abrirOsCustos, comEnvios, corpoDe, depoisDe, escolher, ENVIO_INGLES, ENVIO_QUE_FALHOU } = require('./painel_dos_custos_de_mentira.js');

const PROPRIEDADES = ['id', 'className', 'tabIndex', 'href', 'download'];

function desenho(no, recuo = '') {
  if (typeof no === 'string') return [`${recuo}"${no}"`];
  const propriedades = PROPRIEDADES.filter(p => no[p] !== undefined && no[p] !== '').map(p => `${p}=${no[p]}`);
  const atributos = Object.entries(no.atributos).map(([n, v]) => `@${n}=${v}`);
  const dados = Object.entries(no.dataset).map(([n, v]) => `data-${n}=${v}`);
  const estilo = Object.entries(no.style).map(([n, v]) => `style.${n}=${v}`);
  return [`${recuo}${[no.tag, ...propriedades, ...atributos, ...dados, ...estilo].join(' ')}`, ...no.filhos.flatMap(filho => desenho(filho, `${recuo}  `))];
}

const valor = texto => `BRG-03.valor{"valor":"${texto}"}`;
const titulo = (idioma, n) => `ENV-08.titulo{"idioma":"${idioma}","n":${n}}`;

function opcaoDesenhada({ jobId, quando, idioma, n, total, tom, escolhida }) {
  return [
    `      div tabIndex=${escolhida ? 0 : -1} className=anki-opcao @role=option @aria-selected=${escolhida} data-foco=envio:${jobId}`,
    '        span className=anki-opcao__titulo',
    `          "${titulo(idioma, n)}"`,
    '          small',
    `            "há:${quando}"`,
    '        span className=anki-opcao__valor',
    `          span className=anki-ponto-status anki-ponto-status--${tom} @aria-hidden=true`,
    '          span',
    `            "${total}"`,
  ];
}

const semOrdem = linha => {
  const [cabeca, ...resto] = linha.trim().split(/ (?=(?:@|data-|style\.|id=|className=|tabIndex=|href=|download=))/);
  return `${linha.match(/^ */)[0]}${[cabeca, ...resto.sort()].join(' ')}`;
};
const igual = (obtido, esperado, mensagem) => assert.deepStrictEqual(obtido.map(semOrdem), esperado.map(semOrdem), mensagem);

async function aListaEODetalhe() {
  const painel = await abrirOsCustos({ respostas: [comEnvios([ENVIO_INGLES, ENVIO_QUE_FALHOU])] });
  await painel.entrar();
  const listaEDetalhe = corpoDe(painel).querySelector('.anki-lista-e-detalhe');
  assert.strictEqual(listaEDetalhe.children.length, 2);
  const [cartao, detalhe] = listaEDetalhe.children;
  igual(desenho(cartao), [
    'section className=anki-cartao anki-cartao--lista',
    '  h3',
    '    "BRG-31.titulo"',
    '    " "',
    '    small',
    '      "· BRG-28.envios{"n":2}"',
    '  div className=anki-lista @role=listbox @aria-label=BRG-31.titulo',
    ...opcaoDesenhada({ jobId: 'en1', quando: ENVIO_INGLES.createdAt, idioma: 'inglês', n: 3, total: valor('0,78'), tom: 'ok', escolhida: true })
      .map(linha => linha.slice(2)),
    ...opcaoDesenhada({ jobId: 'en2', quando: ENVIO_QUE_FALHOU.createdAt, idioma: 'inglês', n: 5, total: valor('0,00'), tom: 'erro', escolhida: false })
      .map(linha => linha.slice(2)),
  ]);
  const parte = (codigo, texto) => ['    dt', `      "${codigo}"`, '    dd', `      "${texto}"`];
  const serie = (nome, texto) => ['      span', `        i className=anki-serie--${nome} @aria-hidden=true`, `        "${texto}"`];
  igual(desenho(detalhe), [
    'section className=anki-cartao anki-detalhe @aria-labelledby=anki-detalhe-titulo',
    '  p className=anki-apoio',
    `    "há:${ENVIO_INGLES.createdAt} · Inglês"`,
    '  h3 id=anki-detalhe-titulo',
    `    "${titulo('inglês', 3)}"`,
    '  span className=veio-selo veio-selo--ok',
    '    "ENV-07.concluido"',
    '  dl className=anki-partes',
    ...parte('BRG-08.criacaoDeCartoes', valor('0,50')),
    ...parte('BRG-08.imagensGeradas', valor('0,25')),
    ...parte('BRG-29.escolhaETriagem', valor('0,03')),
    '    dt className=anki-partes__total',
    '      "BRG-29.total"',
    '    dd className=anki-partes__total',
    `      "${valor('0,78')}"`,
    '  div className=anki-imagens-do-envio',
    '    h4',
    '      "BRG-31.imagens"',
    '    div className=anki-barra-serie anki-barra-serie--grossa @aria-hidden=true',
    '      i className=anki-serie--real style.flex=2',
    '      i className=anki-serie--gerada style.flex=1',
    '    p className=anki-legenda',
    ...serie('real', 'BRG-31.fotosReais{"n":2}'),
    ...serie('gerada', 'BRG-09.geradas{"n":1}'),
    ...serie('sem', 'BRG-31.semImagem{"n":0}'),
    ...serie('falhou', 'BRG-31.falharam{"n":0}'),
  ]);
}

async function umEnvioSemImagensNemIdiomaContaZero() {
  const painel = await abrirOsCustos({ respostas: [comEnvios([{ jobId: 'v1', lang: '', createdAt: '2026-11-01' }])] });
  await painel.entrar();
  const detalhe = corpoDe(painel).querySelector('.anki-detalhe');
  assert.strictEqual(detalhe.querySelector('.anki-barra-serie').children.length, 0);
  assert.strictEqual(detalhe.querySelector('.anki-legenda').textContent,
    'BRG-31.fotosReais{"n":0}BRG-09.geradas{"n":0}BRG-31.semImagem{"n":0}BRG-31.falharam{"n":0}');
  const celula = painel.porId('anki-custos-diagnostico').children[0].children[1];
  assert.strictEqual(celula.textContent, 'há:2026-11-01 · ');
}

async function semEnvioDoIdiomaNaoHaDetalhe() {
  const painel = await abrirOsCustos({ respostas: [comEnvios([ENVIO_INGLES])] });
  await painel.entrar();
  await depoisDe(() => painel.porId('anki-custos-azulejos').children[2].click());
  const listaEDetalhe = corpoDe(painel).querySelector('.anki-lista-e-detalhe');
  assert.strictEqual(listaEDetalhe.children.length, 1);
  assert.strictEqual(listaEDetalhe.querySelector('small').textContent, '· BRG-28.envios{"n":0}');
}

async function oAvancadoEATabelaDeDiagnostico() {
  const painel = await abrirOsCustos({ respostas: [comEnvios([ENVIO_INGLES])] });
  await painel.entrar();
  const numero = (rotulo, texto) => ['div className=anki-numero', '  dt', `    "${rotulo}"`, '  dd', `    "${texto}"`];
  igual(painel.porId('anki-custos-avancado-numeros').children.flatMap(no => desenho(no)), [
    ...numero('BRG-08.escolhaDeImagem', valor('0,0100')),
    ...numero('BRG-08.triagemDeImagem', valor('0,0200')),
    ...numero('BRG-32.totalQuatroCasas', valor('0,7800')),
  ]);
  igual(painel.porId('anki-custos-diagnostico').children.flatMap(no => desenho(no)), [
    'tr',
    '  td',
    `    "${titulo('inglês', 3)}"`,
    '  td className=anki-apoio',
    `    "há:${ENVIO_INGLES.createdAt} · BRG-28.codigoEn"`,
    '  td className=anki-tabela__acao',
    '    button className=veio-botao veio-botao--fantasma veio-botao--compacto',
    '      "BRG-23.baixar"',
  ]);
}

async function oArquivoBaixadoUsaOEnderecoCriado() {
  const painel = await abrirOsCustos({ respostas: [comEnvios([ENVIO_INGLES]), { ok: true, dados: {} }] });
  await painel.entrar();
  await depoisDe(() => painel.porId('anki-custos-diagnostico').children[0].querySelector('button').click());
  const link = painel.documento.cliques.at(-1);
  assert.deepStrictEqual([link.tag, link.href, link.download, link.pai], ['a', 'blob:1', 'diagnostico-en1.json', null]);
}

async function escolherNaListaLevaOFocoAoEscolhido() {
  const painel = await abrirOsCustos({ respostas: [comEnvios([ENVIO_INGLES, ENVIO_QUE_FALHOU])] });
  await painel.entrar();
  painel.documento.activeElement = null;
  await escolher(painel, 'en2');
  assert.strictEqual(painel.documento.activeElement, corpoDe(painel).querySelector('[data-foco="envio:en2"]'));
}

process.exitCode = 1;
(async () => {
  await aListaEODetalhe();
  await umEnvioSemImagensNemIdiomaContaZero();
  await semEnvioDoIdiomaNaoHaDetalhe();
  await oAvancadoEATabelaDeDiagnostico();
  await oArquivoBaixadoUsaOEnderecoCriado();
  await escolherNaListaLevaOFocoAoEscolhido();
  process.exitCode = 0;
  console.log('envios dos custos desenhados tests passed');
})().catch(erro => { console.error(erro); process.exit(1); });
