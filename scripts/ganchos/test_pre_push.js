'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { lerYaml } = require('../yaml-de-workflow.js');
const { RAIZ, ambiente, clonarComOGancho, cloneDoPrePush, git, saida } = require('./clone-do-pre-push.js');

const clone = cloneDoPrePush();
const { pasta, remoto, trabalho, commitar, empurrar, noRemoto } = clone;

function aBranchCertaChegaAoRemoto() {
  git(trabalho, 'checkout', '-q', '-b', 'certa');
  commitar('docs/pre-push-certa.md', 'texto\n');
  const r = empurrar('origin', 'certa');
  assert.strictEqual(r.status, 0, saida(r));
  assert(noRemoto('certa'), 'a branch chegou ao remoto');
  assert(/pre-push: refs\/heads\/certa contra origin\/main/.test(saida(r)) && /autoria ok/.test(saida(r)), saida(r));
}

function umCloneComCrlfPassa() {
  const comCRLF = path.join(pasta, 'trabalho-crlf');
  clonarComOGancho(remoto, comCRLF, '-c', 'core.autocrlf=true');
  assert(fs.readFileSync(path.join(comCRLF, '.github', 'workflows', 'testes.yml'), 'utf8').includes('\r\n'), 'o workflow do clone tem CRLF');
  git(comCRLF, 'checkout', '-q', '-b', 'certa-crlf', 'origin/main');
  fs.writeFileSync(path.join(comCRLF, 'docs', 'pre-push-crlf.md'), 'texto\r\n');
  git(comCRLF, 'add', '-A');
  git(comCRLF, 'commit', '-q', '-m', 'muda docs/pre-push-crlf.md');
  const r = spawnSync('git', ['push', 'origin', 'certa-crlf'], { cwd: comCRLF, encoding: 'utf8', env: ambiente() });
  assert.strictEqual(r.status, 0, saida(r));
  assert(noRemoto('certa-crlf') && /regras ok/.test(saida(r)) && /autoria ok/.test(saida(r)), saida(r));
}

function semBaseAvisaEDeixaPassar() {
  git(trabalho, 'checkout', '-q', '-b', 'sem-base', 'main');
  commitar('docs/pre-push-sem-base.md', 'texto\n');
  git(trabalho, 'update-ref', '-d', 'refs/remotes/origin/main');
  const r = empurrar('origin', 'sem-base');
  assert.strictEqual(r.status, 0, saida(r));
  assert(/aviso: sem origin\/main nem origin\/main para comparar/.test(saida(r)) && noRemoto('sem-base'), saida(r));
}

const leAPR = passo => Boolean(passo.env) && ('PR_BODY' in passo.env || 'PR_NUMERO' in passo.env);

function oGanchoRodaAsConferenciasDoCI() {
  const passosDoCI = lerYaml(fs.readFileSync(path.join(RAIZ, '.github', 'workflows', 'regras.yml'), 'utf8')).jobs.regras.steps;
  const conferenciasDoCI = passosDoCI.filter(passo => passo.run && !leAPR(passo))
    .map(passo => /^node (scripts\/\S+)/.exec(passo.run)).filter(Boolean).map(achado => achado[1]).filter(script => script !== 'scripts/testar.mjs');
  const gancho = fs.readFileSync(path.join(__dirname, 'pre-push'), 'utf8');
  assert.deepStrictEqual(conferenciasDoCI, ['scripts/regras/verificar.js', 'scripts/ganchos/limite-de-tokens.js', 'scripts/ci/lint-do-que-mudou.js', 'scripts/ci/auditoria-de-dependencias.js', 'scripts/ci/autoria.js']);
  assert.deepStrictEqual(conferenciasDoCI.filter(script => !gancho.includes(`node ${script} `)), [],
    'o pre-push roda cada conferência do job Regras que não lê o corpo da PR');
  for (const script of ['scripts/regras/verificar.js', 'scripts/ganchos/limite-de-tokens.js']) {
    const passo = passosDoCI.find(p => p.run && p.run.startsWith(`node ${script}`));
    assert.strictEqual(passo.env && passo.env.REGRAS_BASE, "${{ github.event_name == 'push' && github.event.before || 'HEAD^1' }}",
      `${script} no PR compara com o HEAD^1, a main sobre a qual o GitHub montou o merge ref; o origin/main da hora pode já ter andado e dar falso vermelho`);
  }
}

function apagarBranchETagNaoConferem() {
  let r = empurrar('origin', '--delete', 'certa');
  assert.strictEqual(r.status, 0, saida(r));
  assert(!/pre-push:/.test(saida(r)) && !noRemoto('certa'), saida(r));
  git(trabalho, 'tag', 'v-teste');
  r = empurrar('origin', 'v-teste');
  assert.strictEqual(r.status, 0, saida(r));
  assert(!/pre-push:/.test(saida(r)), saida(r));
}

aBranchCertaChegaAoRemoto();
oGanchoRodaAsConferenciasDoCI();
apagarBranchETagNaoConferem();
umCloneComCrlfPassa();
semBaseAvisaEDeixaPassar();
clone.apagar();
console.log('pre-push ok');
