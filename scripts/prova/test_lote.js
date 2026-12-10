'use strict';

const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { abreJanela, comandoParaLer, executarOLote, lerArgumentos, prefixoDoRoteiro, publicarPorPr, tabela } = require('./lote.js');
const LOTE = path.join(__dirname, 'lote.js');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'teste-lote-'));
const origem = path.join(tmp, 'origem.git');
const semente = path.join(tmp, 'semente');
const raiz = path.join(tmp, 'raiz');
const IDENTIDADE = ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false'];
const git = (pasta, ...args) => execFileSync('git', ['-C', pasta, ...IDENTIDADE, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const ehAncestral = (ancestral, commit) => spawnSync('git', ['-C', raiz, 'merge-base', '--is-ancestor', ancestral, commit]).status === 0;

function commita(arquivos, mensagem) {
  for (const [nome, texto] of Object.entries(arquivos)) {
    fs.mkdirSync(path.dirname(path.join(semente, nome)), { recursive: true });
    fs.writeFileSync(path.join(semente, nome), texto);
  }
  git(semente, 'add', '-A');
  git(semente, 'commit', '-q', '-m', mensagem);
  return git(semente, 'rev-parse', 'HEAD');
}

const roteiro = corpo => `'use strict';\nconst fs = require('fs');\nfs.mkdirSync(process.argv[2], { recursive: true });\n${corpo}\n`;
const PASSA = roteiro("console.log('ok: a caixinha abre');\nconsole.log('ok: o relato chega com ' + (fs.existsSync('b.txt') ? 'b.txt' : 'sem b'));\nfs.writeFileSync(process.argv[2] + '/foto.txt', 'x');\nfs.writeFileSync(process.argv[2] + '/workers.txt', String(process.env.PM_WORKERS));");
const FALHA = roteiro("console.log('ok: começou');\nconsole.error('AssertionError [ERR_ASSERTION]: não aconteceu: o selo dizer 2');\nconsole.error('    at conduzir (x.js:1:1)');\nprocess.exit(1);");

function prDe(numero, arquivos) {
  git(semente, 'checkout', '-q', '-b', `pr-${numero}`, 'main');
  const head = commita(arquivos, `PR ${numero}`);
  git(semente, 'push', '-q', 'origin', `${head}:refs/pull/${numero}/head`);
  return head;
}

function montarOsRepositorios() {
  git(tmp, 'init', '-q', '--bare', '-b', 'main', origem);
  git(tmp, 'init', '-q', '-b', 'main', semente);
  commita({ 'app.txt': 'linha 1\n', 'scripts/prova/roteiros/LEIA.md': 'roteiros\n' }, 'base');
  git(semente, 'remote', 'add', 'origin', origem);
  git(semente, 'push', '-q', 'origin', 'main');
  const heads = {
    1: prDe(1, { 'app.txt': 'linha 1 da PR 1\n', 'scripts/prova/roteiros/11-conduzir.js': PASSA }),
    2: prDe(2, { 'b.txt': 'b\n', 'scripts/prova/roteiros/22-conduzir.js': FALHA, 'scripts/prova/roteiros/22.md': 'roteiro\n' }),
    3: prDe(3, { 'app.txt': 'linha 1 da PR 3\n', 'scripts/prova/roteiros/33-conduzir.js': PASSA }),
    4: prDe(4, { 'd.txt': 'sem roteiro\n' }),
  };
  git(tmp, 'clone', '-q', origem, raiz);
  git(raiz, 'config', 'user.name', 't');
  git(raiz, 'config', 'user.email', 't@example.com');
  return heads;
}

function registradorFalso() {
  const chamadas = [];
  const registrar = (args, cwd) => {
    const valor = nome => args[args.indexOf(nome) + 1];
    chamadas.push({ args, cwd, pr: Number(valor('--pr')), nota: fs.readFileSync(valor('--nota'), 'utf8') });
    return { status: valor('--cobertura') === 'total' ? 0 : 1, saida: `registrador: PR ${valor('--pr')}\n${args.includes('--publicar') ? 'Corpo gravado.' : ''}` };
  };
  return { chamadas, registrar };
}

const AMBIENTE = { ...process.env, PM_HEAVY_RUN: 'env', DISPLAY: ':99', PM_WORKERS: '' };
const CHEIA = () => ({ carga: 12.3, nucleos: 8 });

function oLoteJuntaOsHeadsETiraOQueConflita(heads) {
  const evidencias = path.join(tmp, 'evidencias');
  const { chamadas, registrar } = registradorFalso();
  const feito = executarOLote({ raiz, prs: [1, 2, 3, 4], assunto: 'teste', evidencias, publicar: false, env: AMBIENTE }, { registrar, carga: CHEIA });
  const { lote, resultados } = feito;
  assert.match(lote, /^[0-9a-f]{40}$/);
  assert.strictEqual(git(raiz, 'rev-parse', 'refs/heads/prova/lote-teste'), lote, 'o branch de lote aponta para o commit de lote');
  assert.strictEqual(git(raiz, 'rev-parse', `${lote}~3`), git(raiz, 'rev-parse', 'origin/main'), 'o lote parte da origin/main, um merge por PR que entrou');
  for (const numero of [1, 2, 4]) assert(ehAncestral(heads[numero], lote), `o lote contém o head exato da PR ${numero}`);
  assert(!ehAncestral(heads[3], lote), 'a PR 3 conflita com a 1 e fica de fora');
  assert.match(git(raiz, 'log', '--format=%B', '-1', `${lote}^`), new RegExp(`PR #2.*${heads[2]}`), 'o merge anota o head exato');

  const porPr = Object.fromEntries(resultados.map(r => [r.numero, r]));
  assert.deepStrictEqual(resultados.map(r => [r.numero, r.head]), [1, 2, 3, 4].map(n => [n, heads[n]]), 'cada PR com o seu head, na ordem pedida');
  assert.strictEqual(porPr[1].resultado, 'passou');
  assert.deepStrictEqual(porPr[1].oks, ['ok: a caixinha abre', 'ok: o relato chega com b.txt'], 'o roteiro da PR 1 roda no lote, que tem o b.txt da PR 2');
  assert(fs.existsSync(path.join(evidencias, 'pr-1', '11-conduzir', 'foto.txt')), 'as evidências de cada roteiro ficam na pasta da PR');
  assert.strictEqual(fs.readFileSync(path.join(evidencias, 'pr-1', '11-conduzir', 'workers.txt'), 'utf8'), '1', 'com a máquina cheia, o roteiro recebe PM_WORKERS=1');
  assert.match(fs.readFileSync(path.join(evidencias, 'pr-1', '11-conduzir.log'), 'utf8'), /^\$ env node scripts\/prova\/roteiros\/11-conduzir\.js /, 'o log mostra o comando do roteiro, com o limitador');
  assert.strictEqual(porPr[2].resultado, 'falhou');
  assert.match(porPr[2].motivo, /22-conduzir\.js saiu com 1: AssertionError \[ERR_ASSERTION\]: não aconteceu: o selo dizer 2/);
  assert.strictEqual(porPr[3].resultado, 'próximo lote');
  assert.match(porPr[3].motivo, /conflito/);
  assert.strictEqual(porPr[4].resultado, 'falhou');
  assert.match(porPr[4].motivo, /não traz roteiro .*scripts\/prova\/roteiros\/<n>-conduzir\.js/);

  assert.deepStrictEqual(chamadas.map(c => c.pr), [1, 2, 4], 'a PR fora do lote não é publicada');
  const argsDa = numero => chamadas.find(c => c.pr === numero).args;
  assert.deepStrictEqual(argsDa(1).slice(0, 7), ['prova', '--pr', '1', '--lote', lote, '--cobertura', 'total']);
  assert.deepStrictEqual(argsDa(2).slice(0, 7), ['prova', '--pr', '2', '--lote', lote, '--cobertura', 'parcial']);
  assert(!argsDa(1).includes('--publicar'), 'sem --publicar é ensaio');
  const nota1 = chamadas[0].nota;
  assert(nota1.includes(`Head desta PR no lote: \`${heads[1]}\``) && nota1.includes('ok: o relato chega com b.txt'), nota1);
  assert(!/bloquead|n[aã]o cobert/i.test(nota1), 'a nota do que passou não tem palavra que o check lê como lacuna');
  assert.match(nota1, /#3 .*conflit/, 'a nota diz quem ficou de fora');
  assert.match(nota1, /carga 12\.3 em 8 núcleos \(máquina cheia\), com `env` antes de cada roteiro, um roteiro por vez, `PM_WORKERS=1`/, 'a nota diz a carga, o limitador e os workers');
  assert.match(chamadas[1].nota, /não aconteceu: o selo dizer 2/);
  assert.match(chamadas[1].nota, /22\.md/, 'a nota aponta o roteiro escrito');

  const linhas = tabela(resultados).split('\n');
  assert.strictEqual(linhas[0], '| PR | head | resultado | motivo |');
  assert(linhas.includes(`| #1 | \`${heads[1]}\` | passou |  |`), linhas.join('\n'));
  assert(linhas.some(l => l.startsWith(`| #3 | \`${heads[3]}\` | próximo lote | conflito`)), linhas.join('\n'));
  const resultadoMd = fs.readFileSync(path.join(evidencias, 'resultado.md'), 'utf8');
  assert(resultadoMd.includes(linhas[1]) && resultadoMd.includes('máquina cheia'), 'a tabela e a carga ficam nas evidências');
  assert.strictEqual(feito.codigo, 1, 'sai com 1 quando alguma PR não passou');
  assert(!fs.existsSync(feito.pasta), 'a árvore do lote é removida no fim');
  return lote;
}

function publicarEmpurraOLoteEPulaOHeadQueMudou(heads) {
  const { chamadas, registrar } = registradorFalso();
  const feito = executarOLote({ raiz, prs: [1, 4], assunto: 'publicado', evidencias: path.join(tmp, 'ev2'), publicar: true, env: { ...AMBIENTE, PM_WORKERS: '3' } }, { registrar, carga: CHEIA });
  assert.strictEqual(fs.readFileSync(path.join(tmp, 'ev2', 'pr-1', '11-conduzir', 'workers.txt'), 'utf8'), '3', 'o PM_WORKERS de quem chama manda');
  assert.strictEqual(git(origem, 'rev-parse', 'refs/heads/prova/lote-publicado'), feito.lote, 'com --publicar o branch de lote vai para a origin');
  assert(chamadas.every(c => c.args.includes('--publicar')));
  assert.deepStrictEqual(feito.resultados.map(r => [r.numero, r.publicado]), [[1, true], [4, true]], 'as duas PRs do lote foram publicadas');

  const resultados = [{ numero: 1, head: heads[1], resultado: 'passou', oks: ['ok: x'], roteiros: [] }];
  const contexto = { raiz, lote: feito.lote, branch: 'prova/lote-publicado', base: feito.base, resultados, evidencias: path.join(tmp, 'ev3'), publicar: true, ambiente: 'Linux', env: { PM_WORKERS: '2' }, carga: 'carga 1 em 8 núcleos (com folga)' };
  const outro = registradorFalso();
  const publicados = publicarPorPr(contexto, { registrar: outro.registrar, headAgora: () => 'f'.repeat(40) });
  assert.deepStrictEqual(outro.chamadas, [], 'o head que mudou durante o lote não recebe a prova');
  assert.strictEqual(publicados[0].resultado, 'próximo lote');
  assert.match(publicados[0].motivo, /head mudou para ffffffff/);

  const gravouEOCheckReclamou = () => ({ status: 1, saida: 'Corpo gravado (a edição do corpo dispara o check).\n✗ O registro da PR não vale: o /code-review é de outro head' });
  assert.strictEqual(publicarPorPr(contexto, { registrar: gravouEOCheckReclamou, headAgora: () => heads[1] })[0].publicado, true, 'gravou: o que o check diz depois é de outra parte do registro');
  const recusou = () => ({ status: 1, saida: '✗ Nada foi publicado na PR 1: o check não aceitaria esta prova' });
  assert.strictEqual(publicarPorPr(contexto, { registrar: recusou, headAgora: () => heads[1] })[0].publicado, false, 'o registrador recusou');
}

function oBranchQueJaExisteNaoEhRefeito() {
  assert.throws(() => executarOLote({ raiz, prs: [1], assunto: 'teste', evidencias: path.join(tmp, 'ev4'), publicar: false, env: AMBIENTE }, registradorFalso()),
    /o branch prova\/lote-teste já existe/);
}

function aLinhaDeComando() {
  assert.deepStrictEqual(lerArgumentos(['--prs', '1003,1004', '--publicar']).prs, [1003, 1004]);
  assert.deepStrictEqual(lerArgumentos(['--prs', '#1003, 1004', '--assunto', 'x', '--evidencias', '/tmp/e']), { prs: [1003, 1004], assunto: 'x', evidencias: '/tmp/e', publicar: false });
  assert.match(lerArgumentos(['--prs', '1003']).assunto, /^\d{8}-\d{4}-1003$/, 'o assunto padrão é a hora e as PRs');
  for (const [args, erro] of [[[], /--prs/], [['--prs', 'abc'], /--prs/], [['--prs', '1,1'], /repetida/], [['--xis'], /desconhecida/]]) {
    assert.throws(() => lerArgumentos(args), erro, args.join(' '));
  }
  const uso = spawnSync('node', [LOTE], { encoding: 'utf8' });
  assert.strictEqual(uso.status, 2);
  assert.match(uso.stdout, /uso: node scripts\/prova\/lote\.js --prs/);
  assert.match(spawnSync('node', [LOTE, '--help'], { encoding: 'utf8' }).stdout, /registrar-na-pr\.js/);
}

function oNavegadorLeve() {
  assert.deepStrictEqual(prefixoDoRoteiro({}, true, false), ['nice', '-n', '10'], 'sem tela, o roteiro sem janela roda só com o nice: o Chromium novo sem janela carrega a extensão');
  assert.deepStrictEqual(prefixoDoRoteiro({}, true, true), ['nice', '-n', '10', 'xvfb-run', '-a', '-s', '-screen 0 1280x800x24'], 'sem tela, o roteiro que abre janela ganha a tela virtual');
  assert.deepStrictEqual(prefixoDoRoteiro({ DISPLAY: ':0' }, true, true), ['nice', '-n', '10'], 'com tela, só o nice');
  assert.deepStrictEqual(prefixoDoRoteiro({}, false, true), ['nice', '-n', '10'], 'sem xvfb-run na máquina');
  assert.deepStrictEqual(prefixoDoRoteiro({ PM_HEAVY_RUN: 'flock /tmp/x nice -n 10', DISPLAY: ':0' }, true, true), ['flock', '/tmp/x', 'nice', '-n', '10'], 'PM_HEAVY_RUN troca o limitador');
  const roteiroDe = texto => ({ nome: '11-conduzir.js', texto });
  assert.strictEqual(abreJanela(roteiroDe("chromium.launchPersistentContext(p, { channel: 'chromium', headless: !process.env.HEADED })"), {}), false, 'o roteiro sem janela');
  assert.strictEqual(abreJanela(roteiroDe("chromium.launchPersistentContext(p, { channel: 'chromium', headless: false })"), {}), true, 'headless: false abre janela');
  assert.strictEqual(abreJanela(roteiroDe("{ headless: !process.env.HEADED }"), { HEADED: '1' }), true, 'HEADED pede a janela');
  const ajudantes = {
    'b.js': "const { abrir } = require('./c');",
    'c.js': "spawn(chromium.executablePath(), ['--no-first-run', 'about:blank']);",
    'd.js': "spawn(chromium.executablePath(), ['--headless=new', 'about:blank']);",
    'e.js': "require('./e'); const x = 1;",
  };
  const lerDeMentira = nome => ajudantes[nome] ?? null;
  assert.strictEqual(abreJanela(roteiroDe("const { abrir } = require('./b');"), {}, lerDeMentira), true, 'o roteiro cujo ajudante (mesmo o ajudante do ajudante) abre o Chromium sem --headless ganha a tela virtual');
  assert.strictEqual(abreJanela(roteiroDe("const { abrir } = require('./d');"), {}, lerDeMentira), false, 'o ajudante que abre o Chromium com --headless não pede janela');
  assert.strictEqual(abreJanela(roteiroDe("require('./e'); require('./sumiu');"), {}, lerDeMentira), false, 'o ajudante que se importa ou que não existe não trava nem pede janela');
  const roteiros = path.join(__dirname, 'roteiros');
  const lerDosRoteiros = nome => (fs.existsSync(path.join(roteiros, nome)) ? fs.readFileSync(path.join(roteiros, nome), 'utf8') : null);
  const comJanela = fs.readdirSync(roteiros).filter(nome => nome.endsWith('-conduzir.js'))
    .filter(nome => abreJanela({ nome, texto: lerDosRoteiros(nome) }, {}, lerDosRoteiros));
  assert.deepStrictEqual(comJanela, ['981-conduzir.js', '983-conduzir.js', '987-conduzir.js'], 'dos roteiros de hoje, o 981, o 983 e o 987 (que abrem o Chromium pelo 981-bolha.js, sem --headless, o 987 pelo 987-bolha.js) ganham a tela virtual; os outros rodam sem janela');
  assert.strictEqual(comandoParaLer([path.join(os.homedir(), 'trava'), 'xvfb-run', '-s', '-screen 0 1280x800x24']), "~/trava xvfb-run -s '-screen 0 1280x800x24'", 'o comando na nota se copia e não mostra a pasta da pessoa');
}

try {
  const heads = montarOsRepositorios();
  oLoteJuntaOsHeadsETiraOQueConflita(heads);
  oBranchQueJaExisteNaoEhRefeito();
  publicarEmpurraOLoteEPulaOHeadQueMudou(heads);
  aLinhaDeComando();
  oNavegadorLeve();
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log('test_lote: ok');
