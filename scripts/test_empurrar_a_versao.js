'use strict';

const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { empurrar, jwtDoApp, tokenDeInstalacao, donoERepo, ambienteComToken, gitDe, Recusa } = require('./empurrar-a-versao');

const SCRIPT = path.join(__dirname, 'empurrar-a-versao.js');
const IDENTIDADE = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com' };
const AMBIENTE = { ...process.env, ...IDENTIDADE, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: os.devNull };
delete AMBIENTE.PM_APP_DA_VERSAO_ID;
delete AMBIENTE.PM_APP_DA_VERSAO_CHAVE;
const VERSAO = 'Conexão 0.4.99: versão dada no merge';
const AGORA = 1700000000;
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const PEM = privateKey.export({ type: 'pkcs1', format: 'pem' });

const lerJson = parte => JSON.parse(Buffer.from(parte, 'base64url').toString('utf8'));

const casos = [];
const caso = (nome, fn) => casos.push({ nome, fn });

function repositorios() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'empurrar-a-versao-'));
  const origem = path.join(pasta, 'origem.git');
  const local = path.join(pasta, 'local');
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd, env: AMBIENTE, encoding: 'utf8' }).trim();
  git(pasta, 'init', '-q', '--bare', '-b', 'main', origem);
  git(pasta, 'init', '-q', '-b', 'main', local);
  fs.writeFileSync(path.join(local, 'a.txt'), 'a\n');
  git(local, 'add', '-A');
  git(local, 'commit', '-q', '-m', 'base');
  git(local, 'remote', 'add', 'origin', origem);
  git(local, 'push', '-q', 'origin', 'main');
  git(local, 'fetch', '-q', 'origin');
  const commitar = assunto => {
    fs.appendFileSync(path.join(local, 'a.txt'), 'b\n');
    git(local, 'commit', '-q', '-am', assunto);
  };
  const rodar = (env = {}) => spawnSync('node', [SCRIPT], { cwd: local, env: { ...AMBIENTE, ...env }, encoding: 'utf8' });
  const limpar = () => fs.rmSync(pasta, { recursive: true, force: true });
  return { origem, local, git, commitar, rodar, limpar, mainDaOrigem: () => git(origem, 'rev-parse', 'main'), mainLocal: () => git(local, 'rev-parse', 'main') };
}

function comRepositorios(fn) {
  return async () => {
    const r = repositorios();
    try {
      await fn(r);
    } finally {
      r.limpar();
    }
  };
}

caso('o JWT do App é RS256, assinado pela chave e emitido pelo App ID, com 10 minutos no máximo', () => {
  const [cabecalho, corpo, assinatura] = jwtDoApp(123, PEM, AGORA).split('.');
  assert.deepStrictEqual(lerJson(cabecalho), { alg: 'RS256', typ: 'JWT' });
  assert.deepStrictEqual(lerJson(corpo), { iat: AGORA - 60, exp: AGORA + 540, iss: '123' });
  assert.ok(crypto.verify('RSA-SHA256', Buffer.from(`${cabecalho}.${corpo}`), publicKey, Buffer.from(assinatura, 'base64url')));
});

caso('o token de instalação vem da instalação do App no repositório, só com escrita em Contents e só nele', async () => {
  const pedidos = [];
  const pedir = async (metodo, caminho, jwt, corpo) => {
    pedidos.push({ metodo, caminho, jwt, corpo });
    return metodo === 'GET' ? { id: 42 } : { token: 'ghs_de_mentira' };
  };
  const token = await tokenDeInstalacao({ id: '7', pem: PEM, dono: 'dono', repo: 'PerpetualMiner', pedir, agora: AGORA });
  assert.strictEqual(token, 'ghs_de_mentira');
  assert.deepStrictEqual(pedidos.map(p => [p.metodo, p.caminho, p.corpo]), [
    ['GET', '/repos/dono/PerpetualMiner/installation', undefined],
    ['POST', '/app/installations/42/access_tokens', { repositories: ['PerpetualMiner'], permissions: { contents: 'write' } }],
  ]);
  assert.strictEqual(lerJson(pedidos[0].jwt.split('.')[1]).iss, '7');
});

caso('dono e repositório saem da origin por https ou ssh; outra origin é recusada', () => {
  assert.deepStrictEqual(donoERepo('https://github.com/dono/PerpetualMiner.git'), { dono: 'dono', repo: 'PerpetualMiner' });
  assert.deepStrictEqual(donoERepo('git@github.com:dono/PerpetualMiner'), { dono: 'dono', repo: 'PerpetualMiner' });
  assert.throws(() => donoERepo('/tmp/origem.git'), Recusa);
});

caso('o token vai ao git pelo ambiente, num cabeçalho que zera os anteriores, sem pisar na configuração que já existe', () => {
  const ambiente = ambienteComToken({ GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'x.y', GIT_CONFIG_VALUE_0: 'z' }, 'ghs_abc');
  assert.strictEqual(ambiente.GIT_CONFIG_COUNT, '3');
  assert.strictEqual(ambiente.GIT_CONFIG_KEY_0, 'x.y');
  assert.strictEqual(ambiente.GIT_CONFIG_KEY_1, 'http.https://github.com/.extraheader');
  assert.strictEqual(ambiente.GIT_CONFIG_VALUE_1, '');
  assert.strictEqual(ambiente.GIT_CONFIG_KEY_2, 'http.https://github.com/.extraheader');
  assert.strictEqual(ambiente.GIT_CONFIG_VALUE_2, `AUTHORIZATION: basic ${Buffer.from('x-access-token:ghs_abc').toString('base64')}`);
});

caso('sem o App, o commit de versão sai com o git push origin main', comRepositorios(r => {
  r.commitar(VERSAO);
  const rodado = r.rodar();
  assert.strictEqual(rodado.status, 0, rodado.stdout + rodado.stderr);
  assert.match(rodado.stdout, /git push origin main: Conexão 0\.4\.99/);
  assert.strictEqual(r.mainDaOrigem(), r.mainLocal());
}));

caso('sem commit à frente, não empurra nada e sai 0', comRepositorios(r => {
  const rodado = r.rodar();
  assert.strictEqual(rodado.status, 0, rodado.stdout + rodado.stderr);
  assert.match(rodado.stdout, /nada a empurrar/);
}));

caso('um commit que não é o de versão não sai', comRepositorios(r => {
  const antes = r.mainDaOrigem();
  r.commitar('outra coisa');
  const rodado = r.rodar();
  assert.strictEqual(rodado.status, 1);
  assert.match(rodado.stderr, /não empurrei: .*"outra coisa"/);
  assert.strictEqual(r.mainDaOrigem(), antes);
}));

caso('a versão em cima de outro commit não empurrado não sai', comRepositorios(r => {
  const antes = r.mainDaOrigem();
  r.commitar('outra coisa');
  r.commitar(VERSAO);
  const rodado = r.rodar();
  assert.strictEqual(rodado.status, 1);
  assert.match(rodado.stderr, /2 commits à frente/);
  assert.strictEqual(r.mainDaOrigem(), antes);
}));

caso('fora da main não empurra', comRepositorios(r => {
  r.git(r.local, 'switch', '-q', '-c', 'outra');
  r.commitar(VERSAO);
  const rodado = r.rodar();
  assert.strictEqual(rodado.status, 1);
  assert.match(rodado.stderr, /a versão sai da main/);
}));

caso('a origin/main à frente da main local pede git pull', comRepositorios(r => {
  r.commitar('veio de outro lugar');
  r.git(r.local, 'push', '-q', 'origin', 'main');
  r.git(r.local, 'reset', '-q', '--hard', 'HEAD~1');
  r.commitar(VERSAO);
  const rodado = r.rodar();
  assert.strictEqual(rodado.status, 1);
  assert.match(rodado.stderr, /rode git pull/);
}));

caso('só uma das duas variáveis do App é recusada antes de qualquer push', comRepositorios(r => {
  const antes = r.mainDaOrigem();
  r.commitar(VERSAO);
  const rodado = r.rodar({ PM_APP_DA_VERSAO_ID: '7' });
  assert.strictEqual(rodado.status, 1);
  assert.match(rodado.stderr, /falta PM_APP_DA_VERSAO_CHAVE/);
  assert.strictEqual(r.mainDaOrigem(), antes);
}));

caso('a chave que não se lê é recusada sem mostrar o caminho dela', comRepositorios(r => {
  r.commitar(VERSAO);
  const rodado = r.rodar({ PM_APP_DA_VERSAO_ID: '7', PM_APP_DA_VERSAO_CHAVE: path.join(r.local, 'nao-existe.pem') });
  assert.strictEqual(rodado.status, 1);
  assert.match(rodado.stderr, /não li a chave privada do App em PM_APP_DA_VERSAO_CHAVE: ENOENT/);
  assert.doesNotMatch(rodado.stderr, /nao-existe/);
}));

caso('com o App, o push vai ao GitHub com o token só no ambiente do git, e a origin/main é relida', comRepositorios(async r => {
  r.commitar(VERSAO);
  const real = gitDe(r.local);
  const chamadas = [];
  const git = (args, env) => {
    chamadas.push({ args, env });
    if (args[0] === 'remote') return 'git@github.com:dono/PerpetualMiner.git';
    if (args[0] === 'push') return '';
    return real(args, AMBIENTE);
  };
  const pedir = async metodo => (metodo === 'GET' ? { id: 42 } : { token: 'ghs_de_mentira' });
  const linha = await empurrar({ git, pedir, agora: AGORA, ambiente: { PM_APP_DA_VERSAO_ID: '7', PM_APP_DA_VERSAO_CHAVE: 'chave.pem' }, lerArquivo: () => PEM });
  assert.match(linha, /GitHub App da versão \(App ID 7\): Conexão 0\.4\.99/);
  const push = chamadas.find(c => c.args[0] === 'push');
  assert.deepStrictEqual(push.args, ['push', 'https://github.com/dono/PerpetualMiner.git', 'main:main']);
  assert.match(push.env.GIT_CONFIG_VALUE_1, /^AUTHORIZATION: basic /);
  assert.ok(chamadas.every(c => !c.args.join(' ').includes('ghs_de_mentira')));
  assert.deepStrictEqual(chamadas[chamadas.length - 1].args, ['fetch', '--quiet', 'origin', 'main']);
}));

caso('o erro do GitHub ao pedir o token não empurra nada', comRepositorios(async r => {
  r.commitar(VERSAO);
  const real = gitDe(r.local);
  const chamadas = [];
  const git = (args, env) => {
    chamadas.push(args[0]);
    if (args[0] === 'remote') return 'https://github.com/dono/PerpetualMiner.git';
    return real(args, AMBIENTE);
  };
  const pedir = async () => {
    throw new Recusa('o GitHub respondeu 404 a GET /repos/dono/PerpetualMiner/installation: Not Found');
  };
  await assert.rejects(
    empurrar({ git, pedir, agora: AGORA, ambiente: { PM_APP_DA_VERSAO_ID: '7', PM_APP_DA_VERSAO_CHAVE: 'chave.pem' }, lerArquivo: () => PEM }),
    /404/,
  );
  assert.ok(!chamadas.includes('push'));
}));

caso('--help mostra o uso e sai 0; outro argumento sai 2', () => {
  const ajuda = spawnSync('node', [SCRIPT, '--help'], { encoding: 'utf8' });
  assert.strictEqual(ajuda.status, 0);
  assert.match(ajuda.stdout, /PM_APP_DA_VERSAO_ID/);
  assert.strictEqual(spawnSync('node', [SCRIPT, 'main'], { encoding: 'utf8' }).status, 2);
});

(async () => {
  for (const { nome, fn } of casos) {
    await fn();
    console.log(`ok - ${nome}`);
  }
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
