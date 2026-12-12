'use strict';

const assert = require('assert');
const { cloneDoPrePush, git, saida } = require('./clone-do-pre-push.js');

const clone = cloneDoPrePush();
const { trabalho, commitar, escrever, empurrar, noRemoto } = clone;

function aAutoriaErradaBarra() {
  git(trabalho, 'checkout', '-q', '-b', 'autoria-errada', 'main');
  commitar('docs/pre-push-autoria.md', 'texto\n', 'agente@exemplo.com');
  const r = empurrar('origin', 'autoria-errada');
  assert.notStrictEqual(r.status, 0, 'a autoria errada barra');
  assert(/sem a autoria do dono/.test(saida(r)) && /muda docs\/pre-push-autoria\.md/.test(saida(r)) && /Push barrado/.test(saida(r)), saida(r));
  assert(!noRemoto('autoria-errada'), 'nada chegou ao remoto');
}

function oCoAutorDeOutroEmailBarra() {
  git(trabalho, 'checkout', '-q', '-b', 'com-coautor', 'main');
  escrever('docs/pre-push-coautor.md', 'texto\n');
  git(trabalho, 'add', '-A');
  git(trabalho, 'commit', '-q', '-m', 'muda docs/pre-push-coautor.md', '-m', 'Co-Authored-By: Agente <agente@exemplo.com>');
  const r = empurrar('origin', 'com-coautor');
  assert.notStrictEqual(r.status, 0, `o co-autor de outro e-mail barra: ${saida(r)}`);
  assert(/sem a autoria do dono/.test(saida(r)) && /co-autor Agente <agente@exemplo\.com>/.test(saida(r)) && /Push barrado/.test(saida(r)), saida(r));
  assert(!noRemoto('com-coautor'), 'nada chegou ao remoto');
}

function aAutoriaValeParaQualquerBranch() {
  git(trabalho, 'checkout', '-q', '-b', 'outra', 'main');
  const r = empurrar('origin', 'autoria-errada:outra-destino');
  assert.notStrictEqual(r.status, 0, 'a autoria vale para qualquer branch');
  assert(/não é o HEAD; as regras de revisão e o limite de tamanho foram pulados/.test(saida(r)) && /sem a autoria do dono/.test(saida(r)), saida(r));
  assert(!noRemoto('outra-destino'));
}

aAutoriaErradaBarra();
oCoAutorDeOutroEmailBarra();
aAutoriaValeParaQualquerBranch();
clone.apagar();
console.log('pre-push autoria ok');
