'use strict';

const assert = require('assert');
const test = require('node:test');
const { criarMundo } = require('./mundo_das_edicoes.js');

const DIA = 24 * 60 * 60 * 1000;
const textos = frases => frases.map(f => f.texto).sort();
const emTodoLugar = (...nomes) => ({ naTela: nomes, nesteComputador: nomes, naNuvem: nomes });

function comUmComputador() {
  const mundo = criarMundo();
  const A = mundo.computador('A');
  const fazer = async (acao, opcoes) => {
    const pronto = acao();
    Promise.resolve(pronto).catch(() => {});
    await mundo.correr(opcoes);
    return pronto;
  };
  const abrir = async opcoes => {
    A.fecharOPainel();
    await fazer(() => A.abrirOPainel(), opcoes);
  };
  const minerarSemRede = async texto => {
    mundo.falhaDaRede = () => 'não chega';
    const frase = await fazer(() => A.minerar(texto));
    mundo.falhaDaRede = () => null;
    return frase;
  };
  const tudo = () => ({ naTela: textos(A.naTela()), nesteComputador: textos(A.local.frases), naNuvem: textos(mundo.google.frasesDe('u1')) });
  const tombstoneNaNuvem = (id, em) => A.painel.pm.FrasesNuvem.nuvem().gravarTombstones([String(id)], em);
  return { mundo, A, fazer, abrir, minerarSemRede, tudo, tombstoneNaNuvem };
}

test('a que nunca chegou à Nuvem sobe mesmo com um tombstone velho do mesmo id', async () => {
  const { mundo, A, fazer, abrir, minerarSemRede, tudo, tombstoneNaNuvem } = comUmComputador();
  await abrir();
  const { id } = await minerarSemRede('nunca subiu');
  await fazer(() => tombstoneNaNuvem(id, mundo.tempo - 31 * DIA));
  await abrir();
  assert.deepStrictEqual(tudo(), emTodoLugar('nunca subiu'));
  assert.deepStrictEqual(A.local.pm_ja_na_nuvem, { u1: [String(id)] });
});

test('a que nunca subiu e tem o id de um apagamento pendente sobe e fica', async () => {
  const { A, abrir, minerarSemRede, tudo } = comUmComputador();
  await abrir();
  const { id } = await minerarSemRede('nunca subiu');
  Object.assign(A.local, { pm_deleted_ids: [String(id)], pm_listas_pendentes_uid: 'u1' });
  await abrir();
  assert.deepStrictEqual(tudo(), emTodoLugar('nunca subiu'));
  await abrir();
  assert.deepStrictEqual(tudo(), emTodoLugar('nunca subiu'));
});

test('a que o service worker sobe enquanto o Painel lê a Nuvem não é tomada por apagada', async () => {
  const { mundo, A, fazer, abrir, tudo, tombstoneNaNuvem } = comUmComputador();
  await abrir();
  const listaLida = p => p.nome === '← GET usuarios/u1/frases';
  const recarregando = A.recarregar();
  await mundo.correr({ segurar: listaLida });
  const { id } = await fazer(() => A.minerar('chegou depois da lista'), { segurar: listaLida });
  await fazer(() => tombstoneNaNuvem(id, mundo.tempo - 31 * DIA), { segurar: listaLida });
  await mundo.correr();
  await recarregando;
  assert.deepStrictEqual(tudo(), emTodoLugar('chegou depois da lista'));
});

test('a que sumiu da Nuvem sem ninguém ter apagado sobe de novo', async () => {
  const { A, fazer, abrir, tudo } = comUmComputador();
  const { id } = await fazer(() => A.minerar('a Nuvem perdeu'));
  await abrir();
  await fazer(() => A.painel.pm.FrasesNuvem.nuvem().apagarFrases([String(id)]));
  assert.deepStrictEqual(tudo().naNuvem, []);
  await abrir();
  assert.deepStrictEqual(tudo(), emTodoLugar('a Nuvem perdeu'));
});

test('a lembrada numa Conta sobe para a outra Conta', async () => {
  const { mundo, A, fazer, abrir } = comUmComputador();
  await fazer(() => A.minerar('das duas'));
  await abrir();
  await fazer(() => A.sair());
  await fazer(() => A.entrar('u2'));
  assert.deepStrictEqual(textos(mundo.google.frasesDe('u2')), ['das duas']);
});

test('a apagada sai da lembrança deste computador', async () => {
  const { A, fazer, abrir } = comUmComputador();
  const [sai, fica] = [await fazer(() => A.minerar('sai')), await fazer(() => A.minerar('fica'))];
  await abrir();
  await fazer(() => A.apagar([sai.id]));
  await abrir();
  assert.deepStrictEqual(A.local.pm_ja_na_nuvem, { u1: [String(fica.id)] });
});

test('os dados guardados pela versão de hoje: a que falta na Nuvem sobe e a apagada fora da Conta sai dela com tombstone', async () => {
  const { mundo, A, abrir, tudo } = comUmComputador();
  const daVersaoDeHoje = (id, texto) => ({ id, texto, data: '18/11/2026', streaming: 'netflix', idioma: 'Inglês' });
  const [naNuvem, soAqui, apagada] = [daVersaoDeHoje(1, 'já na Nuvem'), daVersaoDeHoje(2, 'só aqui'), daVersaoDeHoje(3, 'apagada fora da Conta')];
  mundo.google.gravarFrases('u1', [naNuvem, apagada]);
  Object.assign(A.local, { frases: [soAqui, naNuvem], pm_deleted_ids: ['3'], pm_listas_pendentes_uid: 'u1' });
  await abrir();
  assert.deepStrictEqual(tudo(), emTodoLugar('já na Nuvem', 'só aqui'));
  assert.deepStrictEqual(mundo.google.apagadasDe('u1'), ['3']);
  assert.deepStrictEqual(A.local.pm_deleted_ids, []);
  assert.deepStrictEqual(A.local.pm_ja_na_nuvem.u1.sort(), ['1', '2']);
});
