'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { comandoDoGh, executarGh, executarGhSemLancar } = require('./gh.js');
const { HOST_QUE_NAO_EXISTE, ambienteDoGhFalso, escreverGhFalso } = require('./gh-de-teste.js');

function semPmGhOGhDoPathEOUnicoCaminho() {
  assert.deepStrictEqual(comandoDoGh(['api', 'x'], {}), ['gh', ['api', 'x']]);
  assert.deepStrictEqual(comandoDoGh(['api', 'x'], { PM_GH: '' }), ['gh', ['api', 'x']], 'PM_GH vazio é o mesmo que ausente');
}

function comPmGhOGhVemDoNodeEOsArgumentosSeguem() {
  assert.deepStrictEqual(comandoDoGh(['issue', 'list'], { PM_GH: '/falso/gh.js' }), [process.execPath, ['/falso/gh.js', 'issue', 'list']]);
}

function oAmbienteDoTesteNaoDeixaUmGhRealEscrever() {
  const env = ambienteDoGhFalso('/falso/gh.js', { PATH: '/bin', GH_TOKEN: 'segredo', GITHUB_TOKEN: 'outro', GH_HOST: 'github.com' });
  assert.deepStrictEqual([env.GH_TOKEN, env.GITHUB_TOKEN, env.GH_HOST, env.PM_GH, env.PATH], ['', '', HOST_QUE_NAO_EXISTE, '/falso/gh.js', '/bin']);
  assert(HOST_QUE_NAO_EXISTE.endsWith('.invalido'), 'o host não existe na internet');
}

function oGhFalsoQueFaltaReprovaEmVezDeCairNoGhReal() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-gh-do-ci-'));
  const antes = { ...process.env };
  try {
    const faltando = path.join(pasta, 'nao-existe.js');
    process.env.PM_GH = faltando;
    assert.throws(() => executarGh(['issue', 'list'], { encoding: 'utf8', stdio: 'pipe' }), /nao-existe|Command failed/);
    assert.notStrictEqual(executarGhSemLancar(['issue', 'list'], { encoding: 'utf8' }).status, 0);
    const falso = escreverGhFalso(pasta, "console.log(JSON.stringify(args));");
    process.env.PM_GH = falso;
    assert.strictEqual(executarGh(['a', 'b'], { encoding: 'utf8' }).trim(), '["a","b"]', 'com o gh falso existindo, só ele responde');
  } finally {
    for (const chave of Object.keys(process.env)) if (!(chave in antes)) delete process.env[chave];
    Object.assign(process.env, antes);
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}

semPmGhOGhDoPathEOUnicoCaminho();
comPmGhOGhVemDoNodeEOsArgumentosSeguem();
oAmbienteDoTesteNaoDeixaUmGhRealEscrever();
oGhFalsoQueFaltaReprovaEmVezDeCairNoGhReal();
console.log('gh do ci ok');
