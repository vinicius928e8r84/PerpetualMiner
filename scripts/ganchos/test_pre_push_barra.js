'use strict';

const assert = require('assert');
const { cloneDoPrePush, git, saida } = require('./clone-do-pre-push.js');

const clone = cloneDoPrePush();
const { trabalho, commitar, escrever, empurrar, noRemoto } = clone;

function aRegraQuebradaBarraENoVerifyPula() {
  git(trabalho, 'checkout', '-q', '-b', 'regra-quebrada', 'main');
  commitar('test_sem_grupo.js', "'use strict';\n");
  let r = empurrar('origin', 'regra-quebrada');
  assert.notStrictEqual(r.status, 0, 'a regra quebrada barra');
  assert(/testes-no-portao/.test(saida(r)) && /test_sem_grupo\.js/.test(saida(r)) && /Push barrado/.test(saida(r)), saida(r));
  assert(!noRemoto('regra-quebrada'), 'nada chegou ao remoto');
  r = empurrar('--no-verify', 'origin', 'regra-quebrada');
  assert.strictEqual(r.status, 0, saida(r));
  assert(noRemoto('regra-quebrada'), '--no-verify pula o gancho');
}

function oArquivoAcimaDoLimiteBarra() {
  git(trabalho, 'checkout', '-q', '-b', 'arquivo-grande', 'main');
  escrever('docs/pre-push-grande.md', 'linha de texto\n'.repeat(1400));
  git(trabalho, 'add', '-A');
  git(trabalho, 'commit', '-q', '--no-verify', '-m', 'muda docs/pre-push-grande.md');
  const r = empurrar('origin', 'arquivo-grande');
  assert.notStrictEqual(r.status, 0, 'o arquivo acima do limite de tamanho barra');
  assert(/docs\/pre-push-grande\.md: 21000 bytes/.test(saida(r)) && /acima do limite/.test(saida(r)) && /Push barrado/.test(saida(r)), saida(r));
  assert(!noRemoto('arquivo-grande'), 'nada chegou ao remoto');
}

aRegraQuebradaBarraENoVerifyPula();
oArquivoAcimaDoLimiteBarra();
clone.apagar();
console.log('pre-push barra ok');
