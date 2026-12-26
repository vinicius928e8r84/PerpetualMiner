'use strict';

const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { soDocumentacao, arquivosMudados } = require('./so-documentacao.js');
const { instaveis, resumo } = require('./instaveis.js');
const { ARQUIVO_DA_LISTA, checksDosWorkflows, checksQueFaltam } = require('./checks-obrigatorios.js');

assert.strictEqual(soDocumentacao(['CLAUDE.md']), true);
assert.strictEqual(soDocumentacao(['docs/instalar-extensao.md', 'complemento/LEIA-ME.md', 'engine/prompts/README.md']), true);
assert.strictEqual(soDocumentacao(['docs/design/painel/anki/prototipo-anki.html', 'docs/design/foto/ref.png']), true);
assert.strictEqual(soDocumentacao(['.agents/skills/popup/SKILL.md', '.claude/skills/x/SKILL.md']), true);

assert.strictEqual(soDocumentacao(['CLAUDE.md', 'painel.js']), false);
assert.strictEqual(soDocumentacao(['e2e/tests/popup.spec.js']), false);
assert.strictEqual(soDocumentacao(['.github/workflows/testes.yml']), false);
assert.strictEqual(soDocumentacao(['.agents/skills/verify-perpetualminer/scripts/doctor.sh']), false);
assert.strictEqual(soDocumentacao(['scripts/ci/so-documentacao.js']), false);

assert.strictEqual(soDocumentacao([]), false);

assert.strictEqual(soDocumentacao(['docs/design/voz/README.md']), true);
assert.strictEqual(soDocumentacao(['docs/design/voz/catalogo-textos.json']), false);
assert.strictEqual(soDocumentacao(['docs/design/voz/notas-global.json']), false);
assert.strictEqual(soDocumentacao(['docs/design/voz/catalogo.html']), false);
assert.strictEqual(soDocumentacao(['docs/design/identidade-veio/assets/veio.svg']), false);
assert.strictEqual(soDocumentacao(['docs/loja/pequena.png']), false);
assert.strictEqual(soDocumentacao(['docs/design/cartao-do-russo.html']), false, 'e2e/tests/cartao-do-russo-visual.spec.js fotografa esta página');

assert.strictEqual(soDocumentacao(['e2e/pages/fixture.md']), false);
assert.strictEqual(soDocumentacao(['e2e/tests/painel-visual.spec.js-snapshots/a.png']), false);
assert.strictEqual(soDocumentacao(['e2e/tests/referencia.png']), false);
assert.strictEqual(soDocumentacao(['.github/workflows/testes.md']), false);
assert.strictEqual(soDocumentacao(['scripts/ci/LEIA-ME.md']), false);
assert.strictEqual(soDocumentacao(['lib/voz/catalogo.md']), false);
assert.strictEqual(soDocumentacao(['docs/scripts/check.js']), false);
assert.strictEqual(soDocumentacao(['docs/overlay.spec.js']), false);
assert.strictEqual(soDocumentacao(['.agents/skills/x/check.ts']), false);
assert.strictEqual(soDocumentacao(['.agents/skills/x/dados.yaml']), false);
assert.strictEqual(soDocumentacao(['painel.png']), false);
assert.strictEqual(soDocumentacao(['CLAUDE.md', 'docs/design/foto/ref.png']), true);

const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-ci-'));
const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' });
const escrever = (arquivo, texto) => {
  fs.mkdirSync(path.dirname(path.join(repo, arquivo)), { recursive: true });
  fs.writeFileSync(path.join(repo, arquivo), texto);
};
git('init', '-q');
const teste = Array.from({ length: 30 }, (_, i) => `test('caso ${i}', async () => {});`).join('\n');
escrever('e2e/tests/overlay.spec.js', teste);
escrever('docs/leia.md', 'um\n');
escrever('painel.js', '// painel\n');
git('add', '-A'); git('commit', '-q', '-m', 'base');
const classificar = alteracao => {
  alteracao();
  git('add', '-A'); git('commit', '-q', '-m', 'mudança');
  return soDocumentacao(arquivosMudados('HEAD~1', 'HEAD', repo));
};
assert.strictEqual(classificar(() => escrever('docs/leia.md', 'dois\n')), true, 'editar um texto');
assert.strictEqual(classificar(() => escrever('CLAUDE.md', 'novo\n')), true, 'criar um texto');
assert.strictEqual(classificar(() => {
  fs.renameSync(path.join(repo, 'e2e/tests/overlay.spec.js'), path.join(repo, 'docs/overlay.spec.js'));
}), false, 'mover um teste para docs/ (o Git diz "renomeado": só o destino aparece sem --no-renames)');
assert.strictEqual(classificar(() => {
  fs.renameSync(path.join(repo, 'docs/overlay.spec.js'), path.join(repo, 'e2e/tests/overlay.spec.js'));
}), false, 'trazer um teste de volta');
assert.strictEqual(classificar(() => fs.rmSync(path.join(repo, 'e2e/tests/overlay.spec.js'))), false, 'apagar um teste');
assert.strictEqual(classificar(() => escrever('.github/workflows/testes.yml', 'name: x\n')), false, 'mexer num workflow');
assert.strictEqual(classificar(() => escrever('e2e/tests/ref.png', 'png')), false, 'uma referência visual');
assert.strictEqual(classificar(() => fs.rmSync(path.join(repo, 'painel.js'))), false, 'apagar código');
fs.rmSync(repo, { recursive: true, force: true });

const relatorio = {
  suites: [{
    title: 'a.spec.js',
    specs: [
      { title: 'passa de primeira', file: 'a.spec.js', line: 3, tests: [{ status: 'expected', results: [{ status: 'passed' }] }] },
      { title: 'oscila', file: 'a.spec.js', line: 9, tests: [{ status: 'flaky', results: [{ status: 'failed' }, { status: 'passed' }] }] },
    ],
    suites: [{
      title: 'grupo',
      specs: [
        { title: 'cai sempre', file: 'a.spec.js', line: 20, tests: [{ status: 'unexpected', results: [{ status: 'failed' }, { status: 'failed' }] }] },
        { title: 'oscila no grupo', file: 'a.spec.js', line: 30, tests: [{ status: 'flaky', results: [{ status: 'timedOut' }, { status: 'passed' }] }] },
      ],
    }],
  }],
};
assert.deepStrictEqual(
  instaveis(relatorio).map(t => `${t.arquivo}:${t.linha} ${t.titulo}`),
  ['a.spec.js:9 oscila', 'a.spec.js:30 oscila no grupo'],
  'só os que passaram na segunda tentativa; quem caiu nas duas é falha, não instável');
assert.deepStrictEqual(instaveis({ suites: [] }), []);

assert.strictEqual(resumo([]), '');
const texto = resumo(instaveis(relatorio));
assert(texto.includes('a.spec.js:9') && texto.includes('oscila no grupo'), 'o resumo nomeia cada teste');
assert(/2/.test(texto.split('\n')[0]), 'o título conta quantos foram');

function saidaDoPasso(conteudo) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'instaveis-'));
  const arquivoRelatorio = path.join(pasta, 'relatorio.json');
  const arquivoSaida = path.join(pasta, 'saida');
  fs.writeFileSync(arquivoRelatorio, JSON.stringify(conteudo));
  execFileSync('node', [path.join(__dirname, 'instaveis.js'), arquivoRelatorio], {
    env: { ...process.env, GITHUB_OUTPUT: arquivoSaida, GITHUB_STEP_SUMMARY: path.join(pasta, 'resumo') },
    stdio: 'ignore',
  });
  const saida = fs.readFileSync(arquivoSaida, 'utf8');
  fs.rmSync(pasta, { recursive: true, force: true });
  return saida;
}
assert.strictEqual(saidaDoPasso(relatorio), 'achou=true\n', 'com um teste instável o job guarda os resultados');
assert.strictEqual(saidaDoPasso({ suites: [] }), 'achou=false\n', 'sem nenhum, não guarda');

{
  const RAIZ = path.resolve(__dirname, '..', '..');
  assert.deepStrictEqual(checksQueFaltam(RAIZ), [], 'todo check obrigatório sai de um workflow (ou a lista e a proteção da main mudam juntas)');
  const lista = JSON.parse(fs.readFileSync(path.join(RAIZ, ARQUIVO_DA_LISTA), 'utf8')).checks;
  assert.strictEqual(new Set(lista).size, lista.length, 'a lista não repete nome');
  assert.strictEqual(lista.length, 19, 'a proteção da main exige 19 checks: a lista tem os 19');
  assert(lista.includes('Registro da PR'), 'o Registro da PR é obrigatório na proteção da main e está na lista');
  assert(checksDosWorkflows(RAIZ).has('e2e (12/12)') && checksDosWorkflows(RAIZ).has('Testes do complemento (Python 3.13)'), 'a matriz é expandida');

  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-checks-'));
  fs.mkdirSync(path.join(copia, '.github', 'workflows'), { recursive: true });
  fs.mkdirSync(path.join(copia, 'scripts', 'ci'), { recursive: true });
  fs.copyFileSync(path.join(RAIZ, ARQUIVO_DA_LISTA), path.join(copia, ARQUIVO_DA_LISTA));
  for (const arquivo of fs.readdirSync(path.join(RAIZ, '.github', 'workflows'))) {
    fs.copyFileSync(path.join(RAIZ, '.github', 'workflows', arquivo), path.join(copia, '.github', 'workflows', arquivo));
  }
  const reescrever = (arquivo, de, para) => {
    const caminho = path.join(copia, '.github', 'workflows', arquivo);
    const antes = fs.readFileSync(caminho, 'utf8');
    assert(antes.includes(de), `${arquivo} tem "${de}"`);
    fs.writeFileSync(caminho, antes.replace(de, para));
  };
  reescrever('regras.yml', 'name: Regras de revisão', 'name: Regras');
  assert.deepStrictEqual(checksQueFaltam(copia), ['Regras de revisão'], 'um job renomeado deixa o merge esperando um check que não existe');
  reescrever('regras.yml', '    name: Regras\n', '    name: Regras de revisão\n');
  reescrever('registro-da-pr.yml', '    name: Registro da PR\n', '    name: Registro\n');
  assert.deepStrictEqual(checksQueFaltam(copia), ['Registro da PR'], 'o Registro da PR renomeado deixa o merge esperando');
  reescrever('registro-da-pr.yml', '    name: Registro\n', '    name: Registro da PR\n');
  const DA_FABRICA = ['Fábrica / Freios', 'Fábrica / Auditoria de dependências'];
  reescrever('fabrica.yml', '    name: Fábrica\n', '    name: Freios\n');
  assert.deepStrictEqual(checksQueFaltam(copia), DA_FABRICA, 'a Fábrica renomeada deixa o merge esperando os dois checks');
  reescrever('fabrica.yml', '    name: Freios\n', '    name: Fábrica\n');
  reescrever('fabrica.yml', 'fabrica.yml@c3fdf785', 'fabrica.yml@00000000');
  assert.deepStrictEqual(checksQueFaltam(copia), DA_FABRICA, 'outro commit da Fábrica pede conferir os nomes dos jobs dela');
  reescrever('fabrica.yml', 'fabrica.yml@00000000', 'fabrica.yml@c3fdf785');
  reescrever('testes.yml', 'name: e2e (${{ matrix.fatia }}/12)', 'name: e2e ${{ matrix.fatia }}');
  assert.strictEqual(checksQueFaltam(copia).length, 12, 'a matriz renomeada perde as doze fatias');
  reescrever('testes.yml', 'name: e2e ${{ matrix.fatia }}', 'name: e2e (${{ matrix.fatia }}/12)');
  reescrever('testes.yml', 'fatia: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]', 'fatia: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]');
  assert.deepStrictEqual(checksQueFaltam(copia), ['e2e (12/12)'], 'uma fatia a menos');
  reescrever('testes.yml', 'fatia: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]', 'fatia: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]');
  reescrever('testes.yml', '"ubuntu-24.04"', '"ubuntu-22.04"');
  assert.deepStrictEqual(checksQueFaltam(copia), [], 'trocar o runner (CI_RUNS_ON) não muda nenhum nome');
  fs.rmSync(copia, { recursive: true, force: true });
}

console.log('ci ok');
