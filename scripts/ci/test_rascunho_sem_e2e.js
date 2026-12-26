'use strict';

const assert = require('assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { lerYaml } = require('../yaml-de-workflow.js');

const RAIZ = path.join(__dirname, '..', '..');
const lerWorkflow = nome => lerYaml(fs.readFileSync(path.join(RAIZ, '.github', 'workflows', `${nome}.yml`), 'utf8'));
const lista = texto => String(texto).replace(/^\[|\]$/g, '').split(',').map(item => item.trim()).filter(Boolean);
const testes = lerWorkflow('testes');
const deNovo = lerWorkflow('testes-de-novo');

function roda(job, evento, draft) {
  const github = { event_name: evento, event: evento === 'pull_request' ? { pull_request: { draft } } : {} };
  const condicao = String(job.if || 'true').replace(/^\$\{\{|\}\}$/g, '');
  return Boolean(vm.runInNewContext(condicao, { github, always: () => true }));
}

function gatilhos() {
  assert.deepStrictEqual(lista(testes.on.pull_request.types).sort(), ['opened', 'ready_for_review', 'reopened', 'synchronize'],
    'o Testes roda em todo commit da PR e quando ela sai do rascunho');
  assert.deepStrictEqual(lista(testes.on.push.branches), ['main'], 'o push na main continua rodando o Testes');
}

function quemRoda() {
  const { e2e, ...outros } = testes.jobs;
  assert.strictEqual(roda(e2e, 'pull_request', true), false, 'rascunho não roda os testes de tela');
  assert.strictEqual(roda(e2e, 'pull_request', false), true, 'PR pronta roda os testes de tela');
  assert.strictEqual(roda(e2e, 'push'), true, 'o push na main roda os testes de tela');
  for (const [id, job] of Object.entries(outros)) {
    for (const draft of [true, false]) assert.strictEqual(roda(job, 'pull_request', draft), true, `${id} roda com draft=${draft}`);
  }
}

function bash(script, env) {
  const r = spawnSync('bash', ['-e', '-o', 'pipefail', '-c', script], { encoding: 'utf8', env: { ...process.env, ...env } });
  assert.ifError(r.error);
  return r;
}

function testesOkReprovaSemE2e() {
  const job = testes.jobs['testes-ok'];
  assert(lista(job.needs).includes('e2e'), 'o Testes ok espera os testes de tela');
  const verde = { RAPIDOS: 'success', COMPLEMENTO: 'success', E2E: 'success', FIRESTORE: 'success' };
  const status = extra => bash(job.steps[0].run, { ...verde, ...extra }).status;
  assert.strictEqual(status({}), 0, 'com tudo verde o Testes ok passa');
  for (const E2E of ['skipped', 'cancelled', 'failure']) assert.notStrictEqual(status({ E2E }), 0, `com o e2e ${E2E} o Testes ok reprova`);
}

const GH_FALSO = `gh() {
  echo "$*" >> "$CHAMADAS"
  case "$*" in
    "run list"*) echo "$RUN_ID" ;;
    "run view"*skipped*) echo "$PULADOS" ;;
    "run view"*) echo "Testes rápidos" ;;
  esac
}
`;

function repete(pulados) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-de-novo-'));
  const chamadas = path.join(pasta, 'chamadas');
  const env = { CHAMADAS: chamadas, RUN_ID: '7', RAMO: 'x', URL: 'https://exemplo', PULADOS: String(pulados), GITHUB_STEP_SUMMARY: path.join(pasta, 'resumo') };
  const r = bash(GH_FALSO + deNovo.jobs['rodar-de-novo'].steps[0].run, env);
  const feitas = fs.readFileSync(chamadas, 'utf8');
  fs.rmSync(pasta, { recursive: true, force: true });
  assert.strictEqual(r.status, 0, r.stderr);
  return feitas.includes('run rerun 7 --failed');
}

gatilhos();
quemRoda();
testesOkReprovaSemE2e();
assert.strictEqual(repete(1), false, 'a rodada de rascunho não se repete');
assert.strictEqual(repete(0), true, 'a rodada de PR pronta que falhou se repete');
console.log('rascunho sem e2e ok');
