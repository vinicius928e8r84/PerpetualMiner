'use strict';

const assert = require('assert');
const { fichaDoRepositorio, hashesDasImagens } = require('./ficha.js');
const { sincronizar, oQueMudou, descreverMudanca } = require('./sincronizar.js');
const path = require('path');

const ficha = fichaDoRepositorio(path.resolve(__dirname, '..', '..'));
const IGUAL = { descricao: ficha.descricao, finalidadeUnica: ficha.finalidadeUnica, hostPermission: ficha.hostPermission, politica: ficha.politica, justificativas: ficha.justificativas };
const SEM_ENVIO = { imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: false };

function painelDeMentira({ lido = IGUAL, envio = { enviado: true } } = {}) {
  const chamadas = [];
  return {
    chamadas,
    ler: async () => lido,
    preencher: async mudanca => chamadas.push(['preencher', mudanca.textos, mudanca.permissoes]),
    trocarImagens: async grupos => chamadas.push(['imagens', grupos]),
    salvar: async () => chamadas.push(['salvar']),
    enviarParaRevisao: async () => {
      chamadas.push(['enviar']);
      return envio;
    },
    guardarPrints: async pasta => {
      chamadas.push(['prints', pasta]);
      return [`${pasta}/listagem.png`];
    },
  };
}

async function rodar({ painel, estado = SEM_ENVIO, ensaio = false }) {
  const estados = [];
  const linhas = [];
  const resultado = await sincronizar({ ficha, painel, estado, guardarOEstado: novo => estados.push(novo), ensaio, pastaDasEvidencias: '/ev', registrar: linha => linhas.push(linha) });
  return { resultado, estados, linhas, chamadas: painel.chamadas };
}

async function iguaisNaoFazemNada() {
  const { resultado, estados, chamadas } = await rodar({ painel: painelDeMentira() });
  assert.deepStrictEqual(resultado, { mudou: false, enviou: false });
  assert.deepStrictEqual(chamadas, [], 'nem preencher, nem salvar, nem enviar');
  assert.deepStrictEqual(estados, []);
}

async function umTextoDiferenteSalvaEEnviaNessaOrdem() {
  const { resultado, estados, chamadas } = await rodar({ painel: painelDeMentira({ lido: { ...IGUAL, descricao: 'velha', justificativas: { ...ficha.justificativas, tabs: 'velha' } } }) });
  assert.deepStrictEqual(chamadas, [['preencher', ['descricao'], ['tabs']], ['imagens', []], ['salvar'], ['enviar']]);
  assert.deepStrictEqual(resultado, { mudou: true, enviou: true, nomes: ['descrição', 'justificativa de tabs'] });
  assert.deepStrictEqual(estados.map(estado => estado.pendenteDeEnvio), [true, false], 'o rascunho salvo fica pendente até o envio dar certo');
  assert.deepStrictEqual(estados[0].imagens, hashesDasImagens(ficha.imagens));
  assert.deepStrictEqual(estados[1].imagens, hashesDasImagens(ficha.imagens));
}

async function soAImagemQueMudouVaiParaOPainel() {
  const estado = { imagens: { ...hashesDasImagens(ficha.imagens), promoPequena: ['0'.repeat(64)], capturas: [] }, pendenteDeEnvio: false };
  const { chamadas, resultado, estados } = await rodar({ painel: painelDeMentira(), estado });
  assert.deepStrictEqual(chamadas.map(chamada => chamada[0]), ['preencher', 'imagens', 'salvar', 'enviar']);
  assert.deepStrictEqual(chamadas[1][1], ['capturas', 'promoPequena']);
  assert.deepStrictEqual(resultado.nomes, ['capturas de tela', 'imagem promocional pequena']);
  const semRegistro = await rodar({ painel: painelDeMentira(), estado: { imagens: {}, pendenteDeEnvio: false } });
  assert.deepStrictEqual(chamadas.length, 4);
  assert.deepStrictEqual(estados[0].imagens, hashesDasImagens(ficha.imagens), 'o rascunho salvo já registra as imagens novas');
  assert.deepStrictEqual(semRegistro.chamadas[1][1], ['icone', 'capturas', 'promoPequena', 'promoGrande'], 'sem registro (primeira execução) todas as imagens vão');
}

async function oEnsaioPreencheTiraOPrintEParaAntesDeSalvar() {
  const { chamadas, estados, resultado } = await rodar({ painel: painelDeMentira({ lido: { ...IGUAL, politica: 'https://velha.test/' } }), ensaio: true });
  assert.deepStrictEqual(chamadas, [['preencher', ['politica'], []], ['prints', '/ev']]);
  assert.deepStrictEqual(estados, [], 'o ensaio não mexe no estado');
  assert.strictEqual(resultado.ensaio, true);
  assert.strictEqual(resultado.enviou, false);
  const semMudanca = await rodar({ painel: painelDeMentira(), ensaio: true });
  assert.deepStrictEqual(semMudanca.chamadas, [], 'ensaio sem diferença também não faz nada');
}

async function envioPendenteSemMudancaSoEnvia() {
  const pendente = { ...SEM_ENVIO, pendenteDeEnvio: true };
  const { chamadas, estados, resultado } = await rodar({ painel: painelDeMentira(), estado: pendente });
  assert.deepStrictEqual(chamadas, [['enviar']], 'o rascunho já está salvo: só falta enviar');
  assert.deepStrictEqual(estados.map(estado => estado.pendenteDeEnvio), [false]);
  assert.deepStrictEqual(resultado, { mudou: false, enviou: true, nomes: [] });
  const ensaio = await rodar({ painel: painelDeMentira(), estado: pendente, ensaio: true });
  assert(!ensaio.chamadas.some(chamada => chamada[0] === 'enviar'), 'o ensaio nunca envia');
}

async function seOPainelRecusaOEnvioFicaPendente() {
  const recusa = { enviado: false, motivo: 'já há uma revisão' };
  const { estados, resultado, linhas } = await rodar({ painel: painelDeMentira({ lido: { ...IGUAL, descricao: 'velha' }, envio: recusa }) });
  assert.strictEqual(resultado.enviou, false);
  assert.deepStrictEqual(estados.map(estado => estado.pendenteDeEnvio), [true], 'o estado fica pendente, e a próxima execução tenta de novo');
  assert.match(linhas.join('\n'), /já há uma revisão/);
  const aindaPendente = await rodar({ painel: painelDeMentira({ envio: recusa }), estado: { ...SEM_ENVIO, pendenteDeEnvio: true } });
  assert.deepStrictEqual(aindaPendente.estados, [], 'recusado de novo: nada a registrar');
}

function descricoes() {
  const mudanca = oQueMudou({ ficha, lido: { ...IGUAL, finalidadeUnica: 'x' }, estado: SEM_ENVIO });
  assert.deepStrictEqual(mudanca, { textos: ['finalidadeUnica'], permissoes: [], imagens: [], haMudanca: true });
  assert.deepStrictEqual(descreverMudanca(mudanca), ['finalidade única']);
  assert.strictEqual(oQueMudou({ ficha, lido: IGUAL, estado: SEM_ENVIO }).haMudanca, false);
}

(async () => {
  await iguaisNaoFazemNada();
  await umTextoDiferenteSalvaEEnviaNessaOrdem();
  await soAImagemQueMudouVaiParaOPainel();
  await oEnsaioPreencheTiraOPrintEParaAntesDeSalvar();
  await envioPendenteSemMudancaSoEnvia();
  await seOPainelRecusaOEnvioFicaPendente();
  descricoes();
  console.log('ok test_sincronizar');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
