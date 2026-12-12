import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { trabalhadoresDoGrupo } = require('./grupos-de-teste.js');

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const DO_EXECUTOR = ['testar.mjs', 'grupos-de-teste.js', 'unittest-em-paralelo.js', 'arquivos-em-paralelo.js', 'arquivos-do-pacote.js', 'regras/comum.js'];

function repositorioEmMiniatura(grupos, arquivos) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-miniatura-'));
  for (const arquivo of DO_EXECUTOR) {
    fs.mkdirSync(path.dirname(path.join(raiz, 'scripts', arquivo)), { recursive: true });
    fs.copyFileSync(path.join(RAIZ, 'scripts', arquivo), path.join(raiz, 'scripts', arquivo));
  }
  fs.writeFileSync(path.join(raiz, 'scripts', 'testes.json'), JSON.stringify({ grupos }));
  for (const [arquivo, conteudo] of Object.entries(arquivos)) {
    fs.mkdirSync(path.dirname(path.join(raiz, arquivo)), { recursive: true });
    fs.writeFileSync(path.join(raiz, arquivo), conteudo);
  }
  spawnSync('git', ['init', '-q'], { cwd: raiz });
  return raiz;
}

{
  const grupos = { node: require('./grupos-de-teste.js').lerRegistro(RAIZ).grupos.node };
  const arquivos = Object.fromEntries(['sync', 'auto_keyword', 'empacotar', 'abridor', 'fake_anki'].map(nome => [`testes/test_${nome}.js`, `console.log('ok: ${nome}');\n`]));
  const raiz = repositorioEmMiniatura(grupos, arquivos);
  const ferramentas = spawnSync('node', [path.join(raiz, 'scripts', 'testar.mjs'), 'node'], { cwd: raiz, encoding: 'utf8' });
  fs.rmSync(raiz, { recursive: true, force: true });
  assert.equal(ferramentas.status, 0, ferramentas.stdout + ferramentas.stderr);
  assert.match(ferramentas.stdout, /▶ node: node testes\/test_sync\.js/);
  assert.match(ferramentas.stdout, /testes ok: node/);
  assert.match(ferramentas.stdout, /^node: 5 arquivos, 4 em paralelo; ok$/m);
}

{
  const { modulosDe, passou, testesDe } = require('./unittest-em-paralelo.js');
  assert.deepEqual(modulosDe(['complemento/test_b.py', 'complemento/test_a.py']), ['test_a', 'test_b']);
  assert.ok(passou({ status: 0, saida: '' }));
  assert.ok(passou({ status: 5, saida: 'NO TESTS RAN\n' }), 'um módulo só de apoio sai com 5 no Python 3.12+');
  assert.ok(!passou({ status: 5, saida: 'outra coisa\n' }));
  assert.ok(!passou({ status: 1, saida: 'FAILED\n' }));
  assert.equal(testesDe('....\nRan 4 tests in 0.1s\n\nOK\n'), 4);
  assert.equal(testesDe('Ran 1 test in 0.0s\n'), 1);
  assert.equal(trabalhadoresDoGrupo({ paralelo: 2 }, {}), 2);
  assert.equal(trabalhadoresDoGrupo({ paralelo: 2 }, { PM_PARALELO: '1' }), 1, 'PM_PARALELO=1 volta à série');
  assert.equal(trabalhadoresDoGrupo({}, { PM_PARALELO: '3' }), 3);
  assert.equal(trabalhadoresDoGrupo({}, {}), 1);
  assert.equal(trabalhadoresDoGrupo({ paralelo: 2 }, { PM_PARALELO: 'muitos' }), 1);
}

{
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-paralelo-'));
  const falso = path.join(pasta, 'python');
  fs.writeFileSync(falso, `#!/bin/sh
ambiente="$GITHUB_EVENT_NAME|$REGRAS_PR|$REGRAS_BASE|$PM_FICA"
if [ "$1 $2" != "-m unittest" ] || [ "$3" = discover ]; then echo "$@" >> "${pasta}/serie"; echo "$ambiente" >> "${pasta}/ambiente-em-serie"; exit 0; fi
modulo="$3"
echo "$ambiente" >> "${pasta}/ambiente-em-paralelo"
echo "$PYTHONPATH" > "${pasta}/pythonpath"
touch "${pasta}/vivo.$modulo"
[ "$(ls "${pasta}" | grep -c '^vivo\\.')" -ge 2 ] && touch "${pasta}/concorrente"
sleep 0.1
rm "${pasta}/vivo.$modulo"
if [ "$modulo" = "$MODULO_VERMELHO" ]; then echo "FAIL: $modulo" >&2; echo "Ran 1 test in 0.0s" >&2; exit 1; fi
echo "Ran 2 tests in 0.0s" >&2
`, { mode: 0o755 });
  const rodarComplemento = (env, ...extras) => spawnSync('node', [path.join(RAIZ, 'scripts', 'testar.mjs'), 'complemento', ...extras], { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, GITHUB_EVENT_NAME: 'pull_request', REGRAS_PR: '1', REGRAS_BASE: 'HEAD', PM_FICA: 'sim', PYTHON: falso, ...env } });

  const verde = rodarComplemento({});
  assert.equal(verde.status, 0, verde.stdout + verde.stderr);
  assert.match(verde.stdout, /\(2 em paralelo\)/);
  assert.match(verde.stdout, /✓ test_servidor \(/);
  assert.match(verde.stdout, /\d+ testes em [\d.]+ s, 2 em paralelo; ok/);
  assert.ok(fs.existsSync(path.join(pasta, 'concorrente')), 'dois módulos rodaram ao mesmo tempo');
  assert.ok(!fs.existsSync(path.join(pasta, 'serie')), 'sem discover');
  assert.match(fs.readFileSync(path.join(pasta, 'pythonpath'), 'utf8'), /complemento/, 'o módulo se acha pela pasta do complemento, como no discover');

  const vermelho = rodarComplemento({ MODULO_VERMELHO: 'test_servidor' });
  assert.equal(vermelho.status, 1, 'um módulo vermelho reprova o grupo');
  assert.match(vermelho.stdout, /✗ test_servidor \(/);
  assert.match(vermelho.stdout, /falharam: test_servidor/);
  assert.match(vermelho.stderr, /FAIL: test_servidor/, 'a saída do módulo vermelho aparece');
  assert.match(vermelho.stdout, /error: falharam: complemento/);

  fs.rmSync(path.join(pasta, 'concorrente'), { force: true });
  const emSerie = rodarComplemento({ PM_PARALELO: '1' });
  assert.equal(emSerie.status, 0, emSerie.stdout + emSerie.stderr);
  assert.ok(fs.existsSync(path.join(pasta, 'serie')), 'PM_PARALELO=1 usa o unittest discover');
  fs.rmSync(path.join(pasta, 'serie'));
  const comArgumentos = rodarComplemento({}, '--', '-k', 'algo');
  assert.equal(comArgumentos.status, 0, comArgumentos.stdout + comArgumentos.stderr);
  assert.match(fs.readFileSync(path.join(pasta, 'serie'), 'utf8'), /discover .*-k algo/, 'argumentos depois de -- usam o discover em série');
  for (const arquivo of ['ambiente-em-paralelo', 'ambiente-em-serie']) {
    const vistos = [...new Set(fs.readFileSync(path.join(pasta, arquivo), 'utf8').trim().split('\n'))];
    assert.deepEqual(vistos, ['|||sim'], `${arquivo}: o teste não vê GITHUB_EVENT_NAME, REGRAS_PR nem REGRAS_BASE, e o resto do ambiente segue`);
  }
  fs.rmSync(pasta, { recursive: true, force: true });
}

{
  const { rodarArquivosEmParalelo } = require('./arquivos-em-paralelo.js');
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-arquivos-'));
  const marca = nome => JSON.stringify(path.join(pasta, nome));
  const esperarOOutro = (eu, outro) => `const fs = require('fs'); fs.writeFileSync(${marca(eu)}, ''); const fim = Date.now() + 5000;
while (!fs.existsSync(${marca(outro)})) { if (Date.now() > fim) process.exit(3); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20); }\n`;
  const verde = path.join(pasta, 'test_verde.js');
  const vermelho = path.join(pasta, 'test_vermelho.js');
  fs.writeFileSync(verde, `${esperarOOutro('vivo.verde', 'vivo.vermelho')}console.log('o verde passou');\n`);
  fs.writeFileSync(vermelho, `${esperarOOutro('vivo.vermelho', 'vivo.verde')}console.error('o vermelho quebrou'); process.exit(1);\n`);
  let escrito = '';
  const vermelhos = await rodarArquivosEmParalelo({
    nome: 'grupo', trabalhadores: 2, escrever: pedaco => { escrito += pedaco; },
    comandos: [verde, vermelho].map(arquivo => ({ comando: 'node', argumentos: [arquivo], cwd: pasta })),
  });
  fs.rmSync(pasta, { recursive: true, force: true });
  assert.deepEqual(vermelhos, [vermelho], 'os dois rodaram ao mesmo tempo (um esperou o outro) e só o vermelho reprova');
  assert.ok(escrito.includes(`▶ grupo: node ${verde}\no verde passou\n`), escrito);
  assert.ok(escrito.includes(`▶ grupo: node ${vermelho}\no vermelho quebrou\n`), 'a saída do vermelho aparece, com o stderr');
  assert.ok(escrito.includes(`grupo: 2 arquivos, 2 em paralelo; falharam: ${vermelho}`), escrito);
}

console.log('testar em paralelo tests passed');
