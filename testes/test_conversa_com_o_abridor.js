'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const { carregar, exemploDoAbridor } = require('./abrir_o_anki_de_mentira.js');

const CODIGO = fs.readFileSync(path.join(__dirname, '..', 'painel', 'painel-conversa-com-o-abridor.js'), 'utf8');
const deixarAndar = () => new Promise(resolver => setImmediate(resolver));
const esperar = async () => { for (let i = 0; i < 8; i++) await deixarAndar(); };

function montarConversa(opcoes) {
  const mundo = carregar(opcoes);
  const guardados = [];
  const ouvintesDoArmazenamento = [];
  const abridor = {
    ...mundo.Abridor,
    guardarAgoraNao: async sim => { guardados.push(sim); },
    lerAgoraNao: async () => opcoes.agoraNao === true,
    ...opcoes.trocar,
  };
  const raiz = {};
  vm.runInNewContext(CODIGO, { globalThis: { PerpetualMiner: raiz } });
  const storage = { onChanged: { addListener: ouvinte => ouvintesDoArmazenamento.push(ouvinte) } };
  const conversa = raiz.ConversaComOAbridor.criar({ abridor, storage });
  const fases = [];
  conversa.ouvir(() => fases.push(conversa.estado().fase));
  return { ...mundo, conversa, guardados, fases, ouvintesDoArmazenamento, CONVERSA: raiz.ConversaComOAbridor };
}

async function achaOAnkiNoLugarEIniciaUmaVezSo() {
  const t = montarConversa({ permissao: true, responder: () => exemploDoAbridor('conferir', 'no_lugar') });
  t.conversa.iniciar();
  t.conversa.iniciar();
  await esperar();
  t.conversa.ligou();
  await esperar();
  assert.deepStrictEqual(t.fases, ['antes', 'lendo', 'procurando', 'achou']);
  assert.deepStrictEqual(t.enviadas.map(e => e.mensagem.acao), ['conferir']);
  assert.strictEqual(t.conversa.resolvido(), true);
  assert.strictEqual(t.ouvintesDoArmazenamento.length, 1);
}

async function pedeAPermissaoNoCliqueEDepoisConfere() {
  const t = montarConversa({ permissao: true, jaTem: false, responder: () => exemploDoAbridor('conferir', 'no_lugar') });
  t.conversa.ligou();
  await esperar();
  assert.deepStrictEqual(t.fases, ['lendo', 'pedir']);
  assert.deepStrictEqual(t.enviadas, []);
  t.conversa.permitir();
  assert.strictEqual(t.chamadas.length, 1);
  assert.strictEqual(t.conversa.estado().fase, 'pedindo');
  await esperar();
  assert.deepStrictEqual(t.fases, ['lendo', 'pedir', 'pedindo', 'procurando', 'achou']);
  assert.deepStrictEqual(t.enviadas.map(e => e.mensagem.acao), ['conferir']);
  t.conversa.permitir();
  assert.strictEqual(t.chamadas.length, 1);
}

async function recusarAPermissaoVoltaAPedir() {
  const t = montarConversa({ permissao: false, jaTem: false });
  t.conversa.ligou();
  await esperar();
  t.conversa.permitir();
  await esperar();
  assert.strictEqual(t.conversa.estado().fase, 'pedir');
  assert.strictEqual(t.conversa.estado().recusada, true);
  assert.deepStrictEqual(t.enviadas, []);
}

async function agoraNaoGuardaEResolve() {
  const t = montarConversa({ permissao: false, jaTem: false });
  t.conversa.ligou();
  await esperar();
  t.conversa.agoraNao();
  assert.deepStrictEqual(t.guardados, [true]);
  assert.strictEqual(t.conversa.estado().agoraNao, true);
  assert.strictEqual(t.conversa.resolvido(), true);
  assert.deepStrictEqual(t.chamadas, []);
}

async function tentarDeNovoProcuraOutraVez() {
  const t = montarConversa({ permissao: true, responder: () => exemploDoAbridor('conferir', 'sumiu') });
  t.conversa.ligou();
  await esperar();
  assert.strictEqual(t.conversa.estado().fase, 'nao_achou');
  t.conversa.tentar();
  assert.strictEqual(t.conversa.estado().fase, 'procurando');
}

async function mudancaNoArmazenamentoAtualizaAgoraNao() {
  const t = montarConversa({ permissao: true, agoraNao: false, responder: () => exemploDoAbridor('conferir', 'no_lugar') });
  t.conversa.iniciar();
  await esperar();
  t.ouvintesDoArmazenamento[0]({ pm_abridor: { newValue: { agoraNao: true } } }, 'local');
  assert.strictEqual(t.conversa.estado().agoraNao, true);
  t.ouvintesDoArmazenamento[0]({ pm_abridor: { newValue: { agoraNao: false } } }, 'sync');
  assert.strictEqual(t.conversa.estado().agoraNao, true);
  t.ouvintesDoArmazenamento[0]({ pm_abridor: { newValue: { agoraNao: false } } }, 'local');
  assert.strictEqual(t.conversa.estado().agoraNao, false);
}

async function conferirLimpaOAgoraNaoGuardado() {
  const t = montarConversa({ permissao: true, responder: () => exemploDoAbridor('conferir', 'no_lugar') });
  t.conversa.despachar('agoraNao', { valor: true });
  t.conversa.ligou();
  await esperar();
  assert.deepStrictEqual(t.guardados, [false]);
  assert.strictEqual(t.conversa.estado().fase, 'achou');
  assert.strictEqual(t.conversa.estado().agoraNao, false);
}

async function permissaoQueNaoSeLeVoltaAPedir() {
  const t = montarConversa({ trocar: { temPermissao: async () => { throw new Error('sem resposta'); } } });
  t.conversa.ligou();
  await esperar();
  assert.strictEqual(t.conversa.estado().fase, 'pedir');
}

async function conferirSemPermissaoMantemOAgoraNaoGuardado() {
  const t = montarConversa({ trocar: { conferirOAnki: async () => ({ resultado: 'sem_permissao', detalhe: '' }) } });
  t.conversa.despachar('agoraNao', { valor: true });
  t.conversa.ligou();
  await esperar();
  assert.deepStrictEqual(t.guardados, []);
  assert.strictEqual(t.conversa.estado().fase, 'pedir');
  assert.strictEqual(t.conversa.estado().agoraNao, true);
}

async function mudarOAgoraNaoProcurandoNaoConfereDeNovo() {
  let conferencias = 0;
  const t = montarConversa({ trocar: { conferirOAnki: () => { conferencias++; return new Promise(() => {}); } } });
  t.conversa.iniciar();
  t.conversa.ligou();
  await esperar();
  assert.strictEqual(t.conversa.estado().fase, 'procurando');
  t.ouvintesDoArmazenamento[0]({ pm_abridor: { newValue: { agoraNao: true } } }, 'local');
  await esperar();
  assert.strictEqual(t.conversa.estado().agoraNao, true);
  assert.strictEqual(conferencias, 1);
}

async function soARespostaDaPessoaContaComoRespondida() {
  const semResposta = montarConversa({ permissao: false, jaTem: false });
  assert.strictEqual(semResposta.conversa.respondida(), false);
  semResposta.conversa.ligou();
  await esperar();
  assert.strictEqual(semResposta.conversa.respondida(), false);
  semResposta.conversa.permitir();
  assert.strictEqual(semResposta.conversa.respondida(), false);
  await esperar();
  assert.strictEqual(semResposta.conversa.respondida(), false);
  semResposta.conversa.agoraNao();
  assert.strictEqual(semResposta.conversa.respondida(), true);

  for (const exemplo of ['no_lugar', 'sumiu']) {
    const permitida = montarConversa({ permissao: true, responder: () => exemploDoAbridor('conferir', exemplo) });
    permitida.conversa.ligou();
    assert.strictEqual(permitida.conversa.respondida(), false);
    await esperar();
    assert.strictEqual(permitida.conversa.respondida(), true);
  }
}

(async () => {
  await achaOAnkiNoLugarEIniciaUmaVezSo();
  await pedeAPermissaoNoCliqueEDepoisConfere();
  await recusarAPermissaoVoltaAPedir();
  await agoraNaoGuardaEResolve();
  await tentarDeNovoProcuraOutraVez();
  await mudancaNoArmazenamentoAtualizaAgoraNao();
  await conferirLimpaOAgoraNaoGuardado();
  await permissaoQueNaoSeLeVoltaAPedir();
  await conferirSemPermissaoMantemOAgoraNaoGuardado();
  await mudarOAgoraNaoProcurandoNaoConfereDeNovo();
  await soARespostaDaPessoaContaComoRespondida();
  console.log('test_conversa_com_o_abridor.js: ok');
})().catch(erro => { console.error(erro); process.exit(1); });
