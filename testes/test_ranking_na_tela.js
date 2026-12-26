'use strict';

const assert = require('assert');
const { prepararAPagina, esperar } = require('./painel_de_mentira.js');
const { desenho } = require('./apoio-do-desenho.js');

const { documento, raiz } = prepararAPagina();
require('../lib/idioma.js');
require('../lib/ajustes-de-envio.js');
require('../lib/quiz-de-nivel.js');

const mundo = {};
const guardarCredenciais = () => {};
raiz.Sincronizacao = {
  lerCredenciais: async () => mundo.credenciais,
  criarSessao: opcoes => { mundo.sessoes.push(opcoes); return { sessao: opcoes.credenciais.uid }; },
  guardarCredenciais,
};
require('../lib/ranking.js');
const { Ranking: real, textoDaVoz } = raiz;
const nuvemDeMentira = {
  listar: async lang => { mundo.chamadas.push(['listar', lang]); return mundo.listar(); },
  entrar: async registro => { mundo.chamadas.push(['entrar', registro]); await mundo.gravar(); },
  sair: async lang => { mundo.chamadas.push(['sair', lang]); await mundo.gravar(); },
};
raiz.Ranking = { ...real, nuvem: ({ sessao }) => { mundo.nuvens.push(sessao); return nuvemDeMentira; } };

chrome.storage.local.get = async padroes => { mundo.leituras++; return { ...padroes, ...mundo.guardado }; };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async texto => { await mundo.copiar(); mundo.copiados.push(texto); } } } });
const timers = [];
globalThis.setTimeout = (funcao, atraso) => timers.push({ funcao, atraso });
Date.now = () => 1234;

require('../painel/painel-boas-vindas-ranking.js');

const PERFIL = { uid: 'eu', displayName: 'Ana', photoURL: 'https://foto/eu' };
const EU = { uid: 'eu', nome: 'Ana', foto: 'https://foto/eu', nivel: 'intermediario', nota: 1067, melhorSequencia: 2 };
const BIA = { uid: 'bia', nome: '', foto: 'http://foto/bia', nivel: 'avancado', nota: 2000, melhorSequencia: 5 };
const CAIO = { uid: 'caio', nome: 'Caio', foto: 'javascript:https://x', nivel: 'mestre', nota: 500, melhorSequencia: 1 };
const RESULTADO = { nivel: 'intermediario', acertos: 2, perguntas: 3, melhorSequencia: 2 };

function zerar(mudancas = {}) {
  Object.assign(mundo, {
    guardado: { pm_user_info: PERFIL }, credenciais: { uid: 'eu' }, sessoes: [], nuvens: [], chamadas: [], leituras: 0,
    listar: () => [], gravar: () => {}, copiar: () => {}, copiados: [], relatos: [], ...mudancas,
  });
  timers.length = 0;
  raiz.Veio = { ...raiz.Veio, reportarNoFimDaFrase: no => mundo.relatos.push(no.textContent) };
}

function montar(mudancas) {
  zerar(mudancas);
  const ranking = raiz.RankingNaTela.montar({ lang: 'en', idioma: 'inglês', resultado: RESULTADO });
  const palco = ranking.no.querySelector('.ranking__palco');
  return { ...ranking, palco };
}

async function aberta(mudancas) {
  const tela = montar(mudancas);
  tela.iniciar();
  await esperar();
  return tela;
}

const caixa = tela => tela.palco.querySelector('input');
const botaoDe = (tela, voz) => tela.palco.querySelectorAll('button').find(b => b.textContent === textoDaVoz(voz));
const falhaDe = tela => tela.palco.querySelector('.bv-falha');
const resumoDe = tela => tela.palco.querySelector('.quiz__resumo').textContent;
const notaDe = texto => ['  p.bv-nota', `    "${texto}"`];

async function montaOTituloEOPalco() {
  const tela = montar();
  assert.deepStrictEqual(desenho(tela.no), ['section.ranking', '  h5.ranking__titulo', `    "${textoDaVoz('ONB-24.titulo')}"`, '  div.ranking__palco']);
  tela.iniciar();
  assert.deepStrictEqual(desenho(tela.palco).slice(1), notaDe(textoDaVoz('ONB-24.carregando')));
  await esperar();
}

async function semContaDizQuePrecisaEntrar() {
  const casos = [
    { guardado: {} },
    { guardado: {}, credenciais: { uid: 'eu' } },
    { credenciais: null },
    { credenciais: { uid: 'outro' } },
  ];
  for (const caso of casos) {
    const tela = await aberta(caso);
    assert.deepStrictEqual(desenho(tela.palco).slice(1), notaDe(textoDaVoz('ONB-24.semConta')), JSON.stringify(caso));
    assert.deepStrictEqual([mundo.chamadas, mundo.sessoes], [[], []]);
  }
}

async function abreAContaUmaVezSoComASessaoQueRenovaAsCredenciais() {
  const tela = await aberta();
  assert.deepStrictEqual(mundo.sessoes, [{ credenciais: { uid: 'eu' }, aoRenovar: guardarCredenciais }]);
  assert.deepStrictEqual(mundo.nuvens, [{ sessao: 'eu' }]);
  tela.iniciar();
  await esperar();
  assert.strictEqual(mundo.leituras, 1);
  assert.deepStrictEqual(mundo.chamadas, [['listar', 'en'], ['listar', 'en']]);
}

function pessoa(texto, foto) {
  return ['    li.ranking__pessoa', '      span.ranking__foto', ...(foto ? [`        img src=${foto} referrerPolicy=no-referrer`] : []), '      span', `        "${texto}"`];
}

const textoDaPessoa = (nome, nivel, sequencia) => textoDaVoz('ONB-24.pessoa', { nome, nivel: textoDaVoz(`BRG-42.${nivel}`), sequencia });

async function mostraOGrupoEmOrdem() {
  const tela = await aberta({ listar: () => [CAIO, EU, BIA] });
  assert.deepStrictEqual(desenho(tela.palco).slice(1), [
    '  p.quiz__resumo',
    `    "${textoDaVoz('ONB-24.melhorQue', { x: 50 })}"`,
    '  label.ranking__topar',
    '    input.veio-checkbox type=checkbox checked',
    '    span',
    `      "${textoDaVoz('ONB-24.topar')}"`,
    ...notaDe(textoDaVoz('ONB-24.topouNota')),
    '  p.bv-falha hidden @role=alert',
    '    ""',
    '  h6.ranking__subtitulo',
    `    "${textoDaVoz('ONB-24.lista')}"`,
    '  ol.ranking__lista',
    ...pessoa(textoDaPessoa(textoDaVoz('ONB-24.semNome'), 'avancado', 5)),
    ...pessoa(textoDaPessoa(textoDaVoz('ONB-24.voce', { nome: 'Ana' }), 'intermediario', 2), 'https://foto/eu'),
    ...pessoa(textoDaPessoa('Caio', 'iniciante', 1)),
    '  div.ranking__convite',
    '    button.veio-botao.veio-botao--secundario type=button',
    `      "${textoDaVoz('ONB-24.chamar')}"`,
    '    span.bv-nota @role=status',
  ]);
  assert.strictEqual(tela.palco.querySelector('img').alt, '');
}

async function semNinguemAlemDeMimEPrimeiraVez() {
  const vazia = await aberta();
  assert.strictEqual(resumoDe(vazia), textoDaVoz('ONB-24.primeira'));
  assert.strictEqual(caixa(vazia).checked, false);
  assert.strictEqual(vazia.palco.querySelector('ol'), null);
  assert.deepStrictEqual(vazia.palco.querySelectorAll('p.bv-nota').map(p => p.textContent), [textoDaVoz('ONB-24.naoTopouNota'), textoDaVoz('ONB-24.vazia')]);
  const soEu = await aberta({ listar: () => [EU] });
  assert.strictEqual(resumoDe(soEu), textoDaVoz('ONB-24.primeira'));
  assert.strictEqual(caixa(soEu).checked, true);
}

async function toparGravaORegistroEReleALista() {
  let soltarAGravacao;
  const tela = await aberta({ gravar: () => new Promise(resolver => { soltarAGravacao = resolver; }) });
  const escolha = caixa(tela);
  escolha.checked = true;
  escolha.disparar('change');
  assert.strictEqual(escolha.disabled, true);
  mundo.listar = () => [EU];
  soltarAGravacao();
  await esperar();
  assert.deepStrictEqual(mundo.chamadas[1], ['entrar', real.registro({ uid: 'eu', idioma: 'en', nome: 'Ana', foto: 'https://foto/eu', resultado: RESULTADO, em: 1234 })]);
  assert.deepStrictEqual(mundo.chamadas.map(([nome]) => nome), ['listar', 'entrar', 'listar']);
  assert.strictEqual(caixa(tela).checked, true);
  assert.notStrictEqual(caixa(tela), escolha);
}

async function perfilSemNomeNemFotoGravaEmBranco() {
  const tela = await aberta({ guardado: { pm_user_info: { uid: 'eu' } } });
  const escolha = caixa(tela);
  escolha.checked = true;
  escolha.disparar('change');
  await esperar();
  const [, registro] = mundo.chamadas[1];
  assert.deepStrictEqual([registro.nome, registro.foto], ['', '']);
}

async function destoparSaiDaListaDoIdioma() {
  const tela = await aberta({ listar: () => [EU] });
  const escolha = caixa(tela);
  escolha.checked = false;
  escolha.disparar('change');
  await esperar();
  assert.deepStrictEqual(mundo.chamadas, [['listar', 'en'], ['sair', 'en'], ['listar', 'en']]);
}

async function aFalhaAoToparDesfazEAvisa() {
  const tela = await aberta({ gravar: () => { throw new Error('caiu'); } });
  const escolha = caixa(tela);
  escolha.checked = true;
  escolha.disparar('change');
  await esperar();
  assert.strictEqual(escolha.checked, false);
  assert.strictEqual(escolha.disabled, false);
  assert.strictEqual(falhaDe(tela).hidden, false);
  assert.strictEqual(falhaDe(tela).textContent, textoDaVoz('ONB-24.falhaAoTopar'));
  assert.deepStrictEqual(mundo.relatos, [textoDaVoz('ONB-24.falhaAoTopar')]);
  assert.strictEqual(mundo.chamadas.filter(([nome]) => nome === 'listar').length, 1);

  mundo.gravar = () => new Promise(() => {});
  escolha.checked = true;
  escolha.disparar('change');
  assert.strictEqual(falhaDe(tela).hidden, true, 'tentar de novo esconde a falha');
}

async function chamarUmAmigoCopiaOConviteEApagaOAviso() {
  const tela = await aberta();
  botaoDe(tela, 'ONB-24.chamar').disparar('click');
  await esperar();
  const aviso = tela.palco.querySelector('.ranking__convite span');
  assert.deepStrictEqual(mundo.copiados, [textoDaVoz('ONB-24.convite', { idioma: 'inglês' })]);
  assert.strictEqual(aviso.textContent, textoDaVoz('ONB-24.convidou'));
  assert.deepStrictEqual(timers.map(t => t.atraso), [4000]);
  timers[0].funcao();
  assert.strictEqual(aviso.textContent, '');

  mundo.copiar = () => { throw new Error('negado'); };
  botaoDe(tela, 'ONB-24.chamar').disparar('click');
  await esperar();
  assert.strictEqual(aviso.textContent, textoDaVoz('ONB-24.semConvite'));
}

async function aListaQueFalhaOfereceTentarDeNovo() {
  const tela = await aberta({ listar: () => { throw new Error('sem rede'); } });
  assert.deepStrictEqual(desenho(tela.palco).slice(1), [
    '  p.bv-falha @role=alert',
    `    "${textoDaVoz('ONB-24.falhou')}"`,
    '  button.veio-botao.veio-botao--secundario type=button',
    `    "${textoDaVoz('ONB-24.tentarDeNovo')}"`,
  ]);
  assert.strictEqual(falhaDe(tela).hidden, false);
  mundo.listar = () => [];
  botaoDe(tela, 'ONB-24.tentarDeNovo').disparar('click');
  await esperar();
  assert.strictEqual(resumoDe(tela), textoDaVoz('ONB-24.primeira'));
}

async function semOBotaoDeRelatarAFalhaAindaAparece() {
  zerar({ listar: () => { throw new Error('sem rede'); } });
  delete raiz.Veio.reportarNoFimDaFrase;
  const tela = raiz.RankingNaTela.montar({ lang: 'en', idioma: 'inglês', resultado: RESULTADO });
  tela.iniciar();
  await esperar();
  assert.strictEqual(tela.no.querySelector('.bv-falha').textContent, textoDaVoz('ONB-24.falhou'));
}

async function depoisDePararARespostaNaoDesenha() {
  const carregando = notaDe(textoDaVoz('ONB-24.carregando'));
  for (const listar of [() => [EU], () => { throw new Error('tarde'); }]) {
    const emVoo = montar({ listar });
    emVoo.iniciar();
    await null;
    emVoo.parar();
    await esperar();
    assert.deepStrictEqual(desenho(emVoo.palco).slice(1), carregando, 'parar antes de a conta abrir');
    assert.deepStrictEqual(mundo.chamadas, []);
  }
  for (const falha of [false, true]) {
    let responder;
    const tela = await aberta({ listar: () => new Promise((resolver, recusar) => { responder = falha ? () => recusar(new Error('tarde')) : () => resolver([EU]); }) });
    tela.parar();
    responder();
    await esperar();
    assert.deepStrictEqual(desenho(tela.palco).slice(1), carregando, 'parar com a lista em voo');
    assert.deepStrictEqual(mundo.relatos, []);
  }
}

process.exitCode = 1;
(async () => {
  await montaOTituloEOPalco();
  await semContaDizQuePrecisaEntrar();
  await abreAContaUmaVezSoComASessaoQueRenovaAsCredenciais();
  await mostraOGrupoEmOrdem();
  await semNinguemAlemDeMimEPrimeiraVez();
  await toparGravaORegistroEReleALista();
  await perfilSemNomeNemFotoGravaEmBranco();
  await destoparSaiDaListaDoIdioma();
  await aFalhaAoToparDesfazEAvisa();
  await chamarUmAmigoCopiaOConviteEApagaOAviso();
  await aListaQueFalhaOfereceTentarDeNovo();
  await semOBotaoDeRelatarAFalhaAindaAparece();
  await depoisDePararARespostaNaoDesenha();
  process.exitCode = 0;
  console.log('ranking na tela tests passed');
})().catch(erro => { console.error(erro); process.exit(1); });
