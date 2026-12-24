'use strict';

const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { PREFIXO, nomeDaTag, avaliar, esperados, conferir, modoDoAmbiente } = require('./commit-verde.js');
const { ambienteDoGhFalso, escreverGhFalso } = require('./gh-de-teste.js');

const script = path.join(__dirname, 'commit-verde.js');
const SHA = 'ca90cd2f0ad60b36a70847435f919f5951f97177';

assert.strictEqual(nomeDaTag(SHA, new Date('2026-11-17T05:30:00Z')), 'verde/2026-11-17-ca90cd2');

const nomes = ['Testes rápidos', 'e2e (1/8)'];
let ultimoId = 0;
const inicioDoRun = minuto => new Date(Date.UTC(2026, 10, 17) + minuto * 60000).toISOString();
const run = (name, status, conclusion, app = 'github-actions') => ({ id: ++ultimoId, app, name, status, conclusion, started_at: inicioDoRun(ultimoId) });
const passou = name => run(name, 'completed', 'success');
assert.strictEqual(avaliar(nomes.map(passou), { esperados: nomes }).estado, 'verde');
assert.strictEqual(avaliar([passou(nomes[0]), run(nomes[1], 'completed', 'skipped')], { esperados: nomes }).estado, 'verde', 'e2e pulado no push da main conta como passou');
assert.strictEqual(avaliar([passou(nomes[0]), run(nomes[1], 'completed', 'failure')], { esperados: nomes }).estado, 'vermelho');
assert.strictEqual(avaliar([passou(nomes[0]), run(nomes[1], 'completed', 'cancelled')], { esperados: nomes }).estado, 'vermelho', 'o teto de tempo termina cancelled');
assert.strictEqual(avaliar([passou(nomes[0]), run(nomes[1], 'in_progress', null)], { esperados: nomes }).estado, 'pendente');
assert.strictEqual(avaliar([passou(nomes[0])], { esperados: nomes }).estado, 'pendente', 'um check esperado que não apareceu não é verde');
assert.strictEqual(avaliar([...nomes.map(passou), run('Vercel extra', 'completed', 'failure')], { esperados: nomes }).estado, 'vermelho', 'qualquer check vermelho do commit vale');
assert.strictEqual(
  avaliar([...nomes.map(passou), run('Marcar commit verde', 'in_progress', null)], { esperados: nomes, ignorar: ['Marcar commit verde'] }).estado,
  'verde',
  'o próprio job de marcar não conta',
);

const DA_NOTURNA = 'Noturna e2e (5/10)';
const daNoturna = (...execucoes) => execucoes.map(([status, conclusion, app]) => run(DA_NOTURNA, status, conclusion, app));
const [PASSOU, FALHOU, RODANDO, NA_FILA, PULADO, NEUTRO] = [['completed', 'success'], ['completed', 'failure'], ['in_progress', null], ['queued', null], ['completed', 'skipped'], ['completed', 'neutral']];
for (const [caso, execucoes, estado] of [
  ['o vermelho antigo não barra depois de um run novo e verde', [FALHOU, PASSOU, PASSOU, FALHOU, PASSOU], 'verde'],
  ['o vermelho mais recente barra, mesmo com verdes antes', [PASSOU, PASSOU, FALHOU], 'vermelho'],
  ['o run novo em andamento deixa pendente depois de um verde', [PASSOU, RODANDO], 'pendente'],
  ['o run novo em andamento deixa pendente depois de um vermelho', [FALHOU, RODANDO], 'pendente'],
  ['o run novo na fila deixa pendente', [FALHOU, NA_FILA], 'pendente'],
  ['um run pulado não apaga o vermelho', [FALHOU, PULADO], 'vermelho'],
  ['um run pulado não apaga o que ainda roda', [RODANDO, PULADO], 'pendente'],
  ['um run neutro não apaga o vermelho', [FALHOU, NEUTRO], 'vermelho'],
  ['um run antigo ainda em andamento deixa pendente, mesmo com um verde mais novo', [RODANDO, PASSOU], 'pendente'],
  ['um run antigo ainda em andamento não esconde o vermelho mais novo', [RODANDO, FALHOU], 'vermelho'],
  ['o verde de outro app com o mesmo nome não apaga o vermelho', [FALHOU, [...PASSOU, 'vercel']], 'vermelho'],
]) {
  const doCheck = daNoturna(...execucoes);
  for (const [ordem, lista] of [['do antigo ao novo', doCheck], ['do novo ao antigo', [...doCheck].reverse()]]) {
    assert.strictEqual(avaliar([...nomes.map(passou), ...lista], { esperados: nomes }).estado, estado, `${caso} (${ordem})`);
  }
}
for (const [caso, execucoes, estado] of [
  ['a cópia de um verde antigo, com id maior e início menor, não apaga o vermelho', [[FALHOU, 10, 50], [PASSOU, 20, 5]], 'vermelho'],
  ['com o mesmo início, vale o id maior', [[FALHOU, 10, 5], [PASSOU, 20, 5]], 'verde'],
  ['o run na fila, ainda sem início, é o mais novo', [[NA_FILA, 10, null], [FALHOU, 20, 5]], 'pendente'],
]) {
  const doCheck = execucoes.map(([[status, conclusion], id, minuto]) => ({ ...run(DA_NOTURNA, status, conclusion), id, started_at: minuto === null ? null : inicioDoRun(minuto) }));
  for (const lista of [doCheck, [...doCheck].reverse()]) {
    assert.strictEqual(avaliar([...nomes.map(passou), ...lista], { esperados: nomes }).estado, estado, caso);
  }
}
assert.strictEqual(
  avaliar([...nomes.map(passou), ...daNoturna(FALHOU, FALHOU)], { esperados: nomes }).motivo,
  `check vermelho: ${DA_NOTURNA}`,
  'o motivo diz cada check uma vez',
);

assert(!esperados().includes('Registro da PR'), 'o Registro da PR só existe em PR');
assert(esperados().includes('Testes rápidos') && esperados().includes('Regras de revisão'));

assert.strictEqual(modoDoAmbiente({}), 'exigir', 'sem a variável, a regra recusa');
assert.strictEqual(modoDoAmbiente({ PM_COMMIT_VERDE: 'avisar' }), 'avisar');
assert.strictEqual(modoDoAmbiente({ PM_COMMIT_VERDE: 'ignorar' }), 'ignorar');
assert.strictEqual(modoDoAmbiente({ PM_COMMIT_VERDE: 'qualquer coisa' }), 'exigir', 'um valor que ninguém conhece não afrouxa a regra');

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-verde-'));
const repo = path.join(pasta, 'repo');
fs.mkdirSync(repo);
const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' });
git('init', '-q');
fs.writeFileSync(path.join(repo, 'a.txt'), 'um');
git('add', '.');
git('commit', '-q', '-m', 'um');

{
  const r = conferir({ raiz: repo, modo: 'avisar' });
  assert.strictEqual(r.ok, true, 'o aviso não trava');
  assert(/sem registro de verde/.test(r.mensagem) && /git fetch origin --tags/.test(r.mensagem), r.mensagem);
  const recusa = conferir({ raiz: repo, modo: 'exigir' });
  assert.strictEqual(recusa.ok, false, 'a regra recusa SHA sem tag');
  assert.strictEqual(conferir({ raiz: repo, modo: 'ignorar' }).mensagem, '');
}

git('tag', 'v1');
assert.strictEqual(conferir({ raiz: repo, modo: 'exigir' }).ok, false, 'uma tag que não é verde/ não registra nada');

git('tag', `${PREFIXO}2026-11-17-abcdef0`);
{
  const r = conferir({ raiz: repo, modo: 'exigir' });
  assert.strictEqual(r.ok, true, r.mensagem);
  assert(r.mensagem.includes(`${PREFIXO}2026-11-17-abcdef0`));
}

fs.writeFileSync(path.join(repo, 'a.txt'), 'dois');
{
  const r = conferir({ raiz: repo, modo: 'exigir' });
  assert.strictEqual(r.ok, false, 'árvore com mudança não é o SHA marcado');
  assert(/mudanças que não estão nele/.test(r.mensagem), r.mensagem);
}
git('checkout', '-q', 'a.txt');

fs.writeFileSync(path.join(repo, 'novo.txt'), 'não rastreado');
{
  const r = conferir({ raiz: repo, modo: 'exigir' });
  assert.strictEqual(r.ok, false, 'arquivo não rastreado também entra no pacote, então não é o SHA marcado');
  assert(/mudanças que não estão nele/.test(r.mensagem), r.mensagem);
}
fs.rmSync(path.join(repo, 'novo.txt'));
fs.writeFileSync(path.join(repo, '.gitignore'), 'dist/\n');
git('add', '.gitignore');
git('commit', '-q', '-m', 'ignora dist');
git('tag', `${PREFIXO}2026-11-17-abcdef1`);
fs.mkdirSync(path.join(repo, 'dist'));
fs.writeFileSync(path.join(repo, 'dist', 'pacote.zip'), 'saída do empacotador');
assert.strictEqual(conferir({ raiz: repo, modo: 'exigir' }).ok, true, 'o que o .gitignore deixa de fora não sujaria o pacote');
fs.rmSync(path.join(repo, 'dist'), { recursive: true });

git('commit', '-q', '--allow-empty', '-m', 'dois');
assert.strictEqual(conferir({ raiz: repo, modo: 'exigir' }).ok, false, 'o commit seguinte não herda a marca');

{
  const semVariavel = { ...process.env };
  delete semVariavel.PM_COMMIT_VERDE;
  const r = spawnSync('node', [script, 'conferir', '--raiz', repo], { encoding: 'utf8', env: semVariavel });
  assert.strictEqual(r.status, 1, 'a linha de comando sai com 1 quando recusa, sem variável nenhuma');
  assert(/sem registro de verde/.test(r.stderr));
  const aviso = spawnSync('node', [script, 'conferir', '--raiz', repo], { encoding: 'utf8', env: { ...process.env, PM_COMMIT_VERDE: 'avisar' } });
  assert.strictEqual(aviso.status, 0, 'avisar é escolha explícita de quem chama');
  assert(/sem registro de verde/.test(aviso.stderr));
  const exigido = spawnSync('node', [script, 'conferir', '--raiz', repo], { encoding: 'utf8', env: { ...process.env, PM_COMMIT_VERDE: 'exigir' } });
  assert.strictEqual(exigido.status, 1, 'PM_COMMIT_VERDE=exigir recusa');
  const ignorado = spawnSync('node', [script, 'conferir', '--raiz', repo], { encoding: 'utf8', env: { ...process.env, PM_COMMIT_VERDE: 'ignorar' } });
  assert.strictEqual(ignorado.status, 0, 'PM_COMMIT_VERDE=ignorar pula a conferência');
}

{
  const fora = fs.mkdtempSync(path.join(pasta, 'fora-'));
  const r = conferir({ raiz: fora, modo: 'exigir' });
  assert.strictEqual(r.ok, false, 'sem git não dá para provar o SHA');
  assert.strictEqual(conferir({ raiz: fora, modo: 'avisar' }).ok, true);
}

const chamadas = path.join(pasta, 'chamadas.jsonl');
const ghFalso = escreverGhFalso(pasta, `fs.appendFileSync(${JSON.stringify(chamadas)}, JSON.stringify(args) + '\\n');
const alvo = args.find(a => a.startsWith('repos/')) || '';
if (alvo.includes('/compare/')) { console.log(process.env.GH_COMPARE || 'behind'); process.exit(0); }
if (alvo.includes('/check-runs')) {
  const campos = args[args.indexOf('--jq') + 1].match(/\\{(.*)\\}/)[1].split(',').map(campo => campo.split(':')[0].trim());
  const todos = JSON.parse(process.env.GH_CHECKS);
  const daPagina = args.includes('--paginate') ? todos : todos.slice(0, Number(/per_page=(\\d+)/.exec(alvo)[1]));
  for (const run of daPagina) console.log(JSON.stringify(Object.fromEntries(campos.map(campo => [campo, run[campo]]))));
  process.exit(0);
}
if (alvo.endsWith('/git/refs')) {
  if (process.env.GH_TAG_EXISTE) { console.error('gh: Reference already exists (HTTP 422)'); process.exit(1); }
  process.exit(0);
}
process.exit(1);`);

function marcar({ checks, compare, existe, argumentos = [] }) {
  fs.rmSync(chamadas, { force: true });
  const env = { ...ambienteDoGhFalso(ghFalso), GITHUB_REPOSITORY: 'dono/repo', GH_CHECKS: JSON.stringify(checks) };
  if (compare) env.GH_COMPARE = compare;
  if (existe) env.GH_TAG_EXISTE = '1';
  const r = spawnSync('node', [script, 'marcar', SHA, ...argumentos], { env, encoding: 'utf8' });
  const todas = fs.existsSync(chamadas) ? fs.readFileSync(chamadas, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
  return { status: r.status, saida: r.stdout + r.stderr, criacoes: todas.filter(a => a.includes('POST')) };
}
const tudoVerde = esperados().map(passou);

{
  const r = marcar({ checks: tudoVerde });
  assert.strictEqual(r.status, 0, r.saida);
  assert.strictEqual(r.criacoes.length, 1, 'uma tag');
  const args = r.criacoes[0];
  assert(args.some(a => /^ref=refs\/tags\/verde\/\d{4}-\d{2}-\d{2}-ca90cd2$/.test(a)), JSON.stringify(args));
  assert(args.includes(`sha=${SHA}`));
  assert(args.includes('repos/dono/repo/git/refs'));
}

{
  const r = marcar({ checks: [...tudoVerde.slice(1), run('e2e (3/8)', 'completed', 'failure')] });
  assert.strictEqual(r.status, 0, 'não marcar não reprova o workflow: ' + r.saida);
  assert.deepStrictEqual(r.criacoes, []);
  assert(/não foi marcado: check vermelho/.test(r.saida), r.saida);
}

{
  const r = marcar({ checks: [...daNoturna(FALHOU, PASSOU), ...tudoVerde] });
  assert.strictEqual(r.criacoes.length, 1, 'o commit que falhou numa Noturna e passou na seguinte ganha a tag: ' + r.saida);
  const doOutroApp = marcar({ checks: [...daNoturna(FALHOU, [...PASSOU, 'vercel']), ...tudoVerde] });
  assert.deepStrictEqual(doOutroApp.criacoes, [], 'o app do check chega à avaliação: ' + doOutroApp.saida);
  const [falha, copia] = daNoturna(FALHOU, PASSOU);
  const comCopia = marcar({ checks: [falha, { ...copia, started_at: inicioDoRun(0) }, ...tudoVerde] });
  assert.deepStrictEqual(comCopia.criacoes, [], 'o início do run chega à avaliação: ' + comCopia.saida);
  const comEmpate = marcar({ checks: [falha, { ...copia, started_at: falha.started_at }, ...tudoVerde] });
  assert.strictEqual(comEmpate.criacoes.length, 1, 'o id do run chega à avaliação e desempata: ' + comEmpate.saida);
}

{
  const primeiraPagina = [...tudoVerde, ...Array.from({ length: 100 }, (_, i) => passou(`Outro check ${i}`))];
  const r = marcar({ checks: [...primeiraPagina, ...daNoturna(FALHOU)] });
  assert.deepStrictEqual(r.criacoes, [], 'o vermelho depois da primeira página também barra: ' + r.saida);
}

{
  const r = marcar({ checks: [...tudoVerde.slice(1), run('Testes rápidos', 'in_progress', null)] });
  assert.strictEqual(r.status, 0, r.saida);
  assert.deepStrictEqual(r.criacoes, [], 'sem --esperar, o que ainda roda não é marcado');
  assert(/ainda rodando/.test(r.saida), r.saida);
}

{
  const r = marcar({ checks: tudoVerde, compare: 'diverged' });
  assert.strictEqual(r.status, 0, r.saida);
  assert.deepStrictEqual(r.criacoes, [], 'só commit da main é marcado');
  assert(/não está na main/.test(r.saida), r.saida);
}

{
  const r = marcar({ checks: tudoVerde, existe: true });
  assert.strictEqual(r.status, 0, 'marcar de novo o mesmo commit não quebra: ' + r.saida);
  assert(/existia/.test(r.saida), r.saida);
}

{
  const r = spawnSync('node', [script, 'marcar', 'abc'], { encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'dono/repo' } });
  assert.strictEqual(r.status, 2, 'SHA curto é recusado');
}

fs.rmSync(pasta, { recursive: true, force: true });
console.log('commit verde ok');
