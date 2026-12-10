#!/usr/bin/env node
'use strict';

const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { cargaDaMaquina, descreverACarga, limitador, workersDaProva } = require('./carga');

const REGISTRAR = path.join(__dirname, '..', 'ci', 'registrar-na-pr.js');
const ROTEIRO = /^scripts\/prova\/roteiros\/[^/]+-conduzir\.js$/;
const PRAZO_DO_ROTEIRO = 20 * 60 * 1000;
const GRAVOU = /^Corpo gravado/m;
const TELA_VIRTUAL = ['xvfb-run', '-a', '-s', '-screen 0 1280x800x24'];

const AJUDA = `uso: node scripts/prova/lote.js --prs <n,n,...> [--publicar] [--assunto <nome>] [--evidencias <pasta>]

Prova real em lote (docs/prova-em-lote.md), numa rodada só:
  1. cria o branch prova/lote-<assunto> a partir da origin/main, numa árvore de trabalho à parte, e mescla
     (--no-ff, na ordem dada) o head exato de cada PR (refs/pull/<n>/head), anotando o SHA no merge;
     a PR que conflita fica de fora e sai como "próximo lote";
  2. no commit de lote, roda o roteiro de cada PR (os scripts/prova/roteiros/*-conduzir.js que a PR traz),
     um por vez, com PM_HEAVY_RUN (padrão: nice -n 10) e PM_WORKERS (padrão: 1 com a carga de 1 min acima
     dos núcleos, 2 com folga; scripts/prova/carga.js); o Chromium sem janela, e o xvfb-run só para o roteiro
     que abre janela (HEADED, ou headless: false ou spawn(chromium.executablePath()) sem --headless nele ou num
     require('./…') dele, como o 981-bolha.js do 981 e do 987) numa máquina sem tela;
  3. para cada PR do lote, chama scripts/ci/registrar-na-pr.js prova --lote <SHA>: --cobertura total
     (PROVADO 100% REAL) se todos os roteiros dela passaram, parcial (com o motivo na nota) se não.

  --prs        as PRs, na ordem em que entram no lote
  --publicar   empurra o branch de lote para a origin e publica a prova em cada PR; sem ela é um ensaio
  --assunto    o nome do branch de lote (padrão: a data, a hora e as PRs)
  --evidencias a pasta das evidências (padrão: uma pasta nova em ${os.tmpdir()}); a tabela fica em resultado.md

Sai com 0 quando todas as PRs passaram (e, com --publicar, foram publicadas), 1 quando não, 2 no erro de uso.`;

class ErroDeUso extends Error {}

const OPCOES_COM_VALOR = ['prs', 'assunto', 'evidencias'];

function lerNumeros(texto) {
  const prs = String(texto || '').split(',').map(pr => pr.trim().replace(/^#/, ''));
  if (!prs.every(pr => /^\d+$/.test(pr))) throw new ErroDeUso('--prs pede números separados por vírgula, por exemplo --prs 1003,1004');
  const numeros = prs.map(Number);
  const repetida = numeros.find((pr, i) => numeros.indexOf(pr) !== i);
  if (repetida) throw new ErroDeUso(`a PR ${repetida} está repetida em --prs`);
  return numeros;
}

function assuntoPadrao(prs) {
  const agora = new Date();
  const doisDigitos = numero => String(numero).padStart(2, '0');
  const dia = `${agora.getFullYear()}${doisDigitos(agora.getMonth() + 1)}${doisDigitos(agora.getDate())}`;
  return `${dia}-${doisDigitos(agora.getHours())}${doisDigitos(agora.getMinutes())}-${prs.join('-')}`;
}

const ehOpcaoComValor = argumento => argumento.startsWith('--') && OPCOES_COM_VALOR.includes(argumento.slice(2));

function lerArgumentos(argv) {
  const opcoes = { publicar: false };
  for (let i = 0; i < argv.length; i++) {
    const temValor = ehOpcaoComValor(argv[i]) && argv[i + 1] !== undefined;
    if (argv[i] === '--publicar') opcoes.publicar = true;
    else if (temValor) opcoes[argv[i].slice(2)] = argv[++i];
    else throw new ErroDeUso(`opção desconhecida ou sem valor: ${argv[i]}`);
  }
  opcoes.prs = lerNumeros(opcoes.prs);
  opcoes.assunto = opcoes.assunto || assuntoPadrao(opcoes.prs);
  return opcoes;
}

const git = (pasta, ...args) => execFileSync('git', ['-C', pasta, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const gitSaiuLimpo = (pasta, ...args) => spawnSync('git', ['-C', pasta, ...args], { stdio: 'ignore' }).status === 0;

function headDaPr(raiz, numero) {
  git(raiz, 'fetch', '-q', 'origin', `refs/pull/${numero}/head`);
  return git(raiz, 'rev-parse', 'FETCH_HEAD');
}

function headAgoraNoGitHub(raiz, numero) {
  return git(raiz, 'ls-remote', 'origin', `refs/pull/${numero}/head`).split(/\s+/)[0] || null;
}

function roteirosDaPr(raiz, base, head) {
  return git(raiz, 'diff', '--name-only', '--no-renames', `${base}...${head}`).split('\n').filter(arquivo => ROTEIRO.test(arquivo)).sort();
}

function mesclar(pasta, pr) {
  const mensagem = `Lote: PR #${pr.numero}, head ${pr.head}`;
  if (gitSaiuLimpo(pasta, 'merge', '--no-ff', '--no-edit', '-m', mensagem, pr.head)) return { ...pr, entrou: true };
  const emConflito = git(pasta, 'diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean);
  gitSaiuLimpo(pasta, 'merge', '--abort');
  return { ...pr, resultado: 'próximo lote', motivo: `conflito com o lote em ${emConflito.join(', ') || 'um arquivo'}: fica para o próximo lote` };
}

function montarOLote({ raiz, prs, branch, pasta }) {
  if (gitSaiuLimpo(raiz, 'rev-parse', '--verify', '--quiet', `refs/heads/${branch}`)) {
    throw new ErroDeUso(`o branch ${branch} já existe: escolha outro --assunto`);
  }
  git(raiz, 'fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main');
  const base = git(raiz, 'rev-parse', 'refs/remotes/origin/main');
  const comHead = prs.map(numero => ({ numero, head: headDaPr(raiz, numero) }));
  git(raiz, 'worktree', 'add', '-q', '-b', branch, pasta, base);
  const mesclados = comHead.map(pr => mesclar(pasta, pr));
  return { base, lote: git(pasta, 'rev-parse', 'HEAD'), mesclados };
}

const ABRE_O_CHROMIUM_PELO_EXECUTAVEL = /spawn\(\s*chromium\.executablePath\(\)/;

const pedeJanela = texto =>
  /headless:\s*false\b/.test(texto) || (ABRE_O_CHROMIUM_PELO_EXECUTAVEL.test(texto) && !/--headless\b/.test(texto));

const ajudantesDe = texto =>
  [...texto.matchAll(/require\(\s*'\.\/([^'/]+?)(?:\.js)?'\s*\)/g)].map(([, nome]) => `${nome}.js`);

function algumArquivoPedeJanela(nomes, ler, vistos) {
  return nomes.some(nome => {
    if (vistos.has(nome)) return false;
    vistos.add(nome);
    const texto = ler(nome);
    return texto != null && (pedeJanela(texto) || algumArquivoPedeJanela(ajudantesDe(texto), ler, vistos));
  });
}

const abreJanela = ({ nome, texto }, env, ler = () => null) =>
  Boolean(env.HEADED) || pedeJanela(texto) || algumArquivoPedeJanela(ajudantesDe(texto), ler, new Set([nome]));

const lerSeExistir = arquivo => (fs.existsSync(arquivo) ? fs.readFileSync(arquivo, 'utf8') : null);

const semTelaComXvfb = (env, temXvfb) => !env.DISPLAY && temXvfb;

function prefixoDoRoteiro(env, temXvfb, comJanela) {
  const telaVirtual = comJanela && semTelaComXvfb(env, temXvfb);
  return [...limitador(env), ...(telaVirtual ? TELA_VIRTUAL : [])];
}

const temXvfbRun = () => spawnSync('sh', ['-c', 'command -v xvfb-run'], { stdio: 'ignore' }).status === 0;

function linhaDoErro(saida, erro) {
  const linhas = erro.split('\n').map(linha => linha.trim()).filter(Boolean);
  const doErro = linhas.find(linha => /Error|não aconteceu|✗/.test(linha)) || linhas[linhas.length - 1];
  return (doErro || saida.trim().split('\n').pop() || 'sem saída').slice(0, 300);
}

function rodarUmRoteiro(roteiro, { pasta, evidencias, env, temXvfb }) {
  const nome = path.basename(roteiro, '.js');
  const destino = path.join(evidencias, nome);
  fs.mkdirSync(destino, { recursive: true });
  const pastaDoRoteiro = path.join(pasta, path.dirname(roteiro));
  const comJanela = abreJanela({ nome: path.basename(roteiro), texto: fs.readFileSync(path.join(pasta, roteiro), 'utf8') }, env, ajudante => lerSeExistir(path.join(pastaDoRoteiro, ajudante)));
  const prefixo = prefixoDoRoteiro(env, temXvfb, comJanela);
  const [comando, ...args] = [...prefixo, 'node', roteiro, destino];
  const feito = spawnSync(comando, args, { cwd: pasta, env, encoding: 'utf8', timeout: PRAZO_DO_ROTEIRO, maxBuffer: 64 * 1024 * 1024 });
  const saida = feito.stdout || '';
  const erro = feito.stderr || '';
  fs.writeFileSync(path.join(evidencias, `${nome}.log`), `$ ${[comando, ...args].join(' ')}\n${saida}${erro}`);
  const oks = saida.split('\n').filter(linha => linha.startsWith('ok:'));
  if (feito.status === 0) return { roteiro, passou: true, oks };
  const codigo = feito.error ? `um erro (${feito.error.code || feito.error.message})` : (feito.status ?? feito.signal);
  return { roteiro, passou: false, oks, motivo: `${roteiro} saiu com ${codigo}: ${linhaDoErro(saida, erro)}` };
}

function provarAPr(pr, contexto) {
  const roteiros = roteirosDaPr(contexto.pasta, contexto.base, pr.head);
  if (!roteiros.length) {
    return { ...pr, roteiros, oks: [], resultado: 'falhou', motivo: 'a PR não traz roteiro de prova real (scripts/prova/roteiros/<n>-conduzir.js): nada no lote prova o que ela promete' };
  }
  const evidencias = path.join(contexto.evidencias, `pr-${pr.numero}`);
  const feitos = roteiros.map(roteiro => rodarUmRoteiro(roteiro, { ...contexto, evidencias }));
  const falhas = feitos.filter(feito => !feito.passou);
  const oks = feitos.flatMap(feito => feito.oks);
  if (falhas.length) return { ...pr, roteiros, oks, resultado: 'falhou', motivo: falhas.map(falha => falha.motivo).join('; ') };
  return { ...pr, roteiros, oks, resultado: 'passou' };
}

const curto = sha => sha.slice(0, 8);

function cabecalhoDaNota(pr, { lote, branch, base, resultados }) {
  const entraram = resultados.filter(outro => outro.resultado !== 'próximo lote');
  const deFora = resultados.filter(outro => outro.resultado === 'próximo lote');
  return [
    `Prova real em lote no commit \`${lote}\` (branch \`${branch}\`): a \`main\` em \`${curto(base)}\` com ${entraram.map(outro => `#${outro.numero} (head \`${curto(outro.head)}\`)`).join(', ')}, mescladas nessa ordem.`,
    `Head desta PR no lote: \`${pr.head}\``,
    ...(deFora.length ? [`Fora do lote: ${deFora.map(outro => `#${outro.numero} (${outro.motivo})`).join('; ')}.`] : []),
  ];
}

const argumentoParaLer = argumento => {
  const semAPasta = argumento.split(os.homedir()).join('~');
  return /^[\w@%+=:,./~-]+$/.test(semAPasta) ? semAPasta : `'${semAPasta.replace(/'/g, "'\\''")}'`;
};

const comandoParaLer = partes => partes.map(argumentoParaLer).join(' ');

function ondeRodou({ ambiente, env, carga }) {
  return `- Onde: ${ambiente}, ${carga}, com \`${comandoParaLer(limitador(env))}\` antes de cada roteiro, um roteiro por vez, \`PM_WORKERS=${env.PM_WORKERS}\`; o navegador é o que o roteiro abre (o Chromium do Playwright com a extensão sem empacotar do commit de lote, num perfil novo, sem janela a não ser que o roteiro peça; o comando de cada roteiro está no log dele).`;
}

function osOutrosRoteiros(pr, resultados) {
  const outros = resultados.filter(outro => outro.numero !== pr.numero && outro.roteiros && outro.roteiros.length);
  if (!outros.length) return [];
  const comoFoi = outro => (outro.resultado === 'passou' ? 'saíram com 0' : 'falharam');
  return [`- No mesmo commit de lote, os roteiros de ${outros.map(outro => `#${outro.numero} (${outro.roteiros.map(r => `\`${path.basename(r)}\``).join(', ')}: ${comoFoi(outro)})`).join('; ')}.`];
}

function notaDaPr(pr, contexto) {
  const roteiros = pr.roteiros.map(roteiro => `\`${roteiro}\` (o que cada passo confere em \`${roteiro.replace(/-conduzir\.js$/, '.md')}\`)`).join(', ');
  const saida = pr.oks.length ? ['', '```text', ...pr.oks, '```'] : [];
  const corpo = pr.resultado === 'passou'
    ? [`- Roteiro: ${roteiros}, saída 0:`, ...saida]
    : [`- Motivo: ${pr.motivo}.`, ...(pr.roteiros.length ? [`- Roteiro: ${roteiros}; o que passou antes da falha:`, ...saida] : []),
      '- Próximo lote: com o conserto, a PR entra num lote novo (ou prova o head novo).'];
  return [...cabecalhoDaNota(pr, contexto), '', ondeRodou(contexto), ...osOutrosRoteiros(pr, contexto.resultados), ...corpo, ''].join('\n');
}

function registrarNaPr(args, cwd) {
  const feito = spawnSync('node', [REGISTRAR, ...args], { cwd, encoding: 'utf8' });
  return { status: feito.status, saida: `${feito.stdout || ''}${feito.stderr || ''}` };
}

function publicarUma(pr, contexto, { registrar, headAgora }) {
  if (pr.resultado === 'próximo lote') return pr;
  const agora = headAgora(pr.numero);
  if (agora !== pr.head) {
    return { ...pr, resultado: 'próximo lote', motivo: `${pr.resultado} no lote, mas o head mudou para ${curto(agora || 'nenhum')} durante o lote: nada publicado; fica para o próximo lote` };
  }
  const nota = path.join(contexto.evidencias, `pr-${pr.numero}`, 'nota.md');
  fs.mkdirSync(path.dirname(nota), { recursive: true });
  fs.writeFileSync(nota, notaDaPr(pr, contexto));
  const cobertura = pr.resultado === 'passou' ? 'total' : 'parcial';
  const args = ['prova', '--pr', String(pr.numero), '--lote', contexto.lote, '--cobertura', cobertura, '--nota', nota, ...(contexto.publicar ? ['--publicar'] : [])];
  const registro = registrar(args, contexto.raiz);
  fs.writeFileSync(path.join(path.dirname(nota), 'registrador.log'), registro.saida);
  return { ...pr, registro, publicado: contexto.publicar && GRAVOU.test(registro.saida) };
}

function publicarPorPr(contexto, dependencias = {}) {
  const usar = {
    registrar: dependencias.registrar || registrarNaPr,
    headAgora: dependencias.headAgora || (numero => headAgoraNoGitHub(contexto.raiz, numero)),
  };
  return contexto.resultados.map(pr => publicarUma(pr, contexto, usar));
}

const celula = texto => String(texto || '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

function tabela(resultados) {
  return ['| PR | head | resultado | motivo |', '| --- | --- | --- | --- |',
    ...resultados.map(pr => `| #${pr.numero} | \`${pr.head}\` | ${pr.resultado} | ${celula(pr.motivo)} |`)].join('\n');
}

function provarOLote(montado, contexto) {
  return montado.mesclados.map(pr => (pr.entrou ? provarAPr(pr, contexto) : pr));
}

function prepararAsDependencias(pasta) {
  const e2e = path.join(pasta, 'e2e');
  if (!fs.existsSync(path.join(e2e, 'package.json')) || fs.existsSync(path.join(e2e, 'node_modules'))) return;
  execFileSync('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: e2e, stdio: ['ignore', 'ignore', 'inherit'] });
}

function guardarOResultado(evidencias, resultado) {
  fs.writeFileSync(path.join(evidencias, 'resultado.md'), `Lote \`${resultado.lote}\` (branch \`${resultado.branch}\`), ${resultado.carga}\n\n${tabela(resultado.resultados)}\n`);
  fs.writeFileSync(path.join(evidencias, 'resultado.json'), `${JSON.stringify(resultado, null, 2)}\n`);
}

const tudoCerto = (resultados, publicar) => resultados.every(pr => pr.resultado === 'passou' && (!publicar || pr.publicado));

function provarEPublicar(opcoes, dependencias, contexto) {
  const montado = montarOLote(contexto);
  Object.assign(contexto, { base: montado.base, lote: montado.lote });
  prepararAsDependencias(contexto.pasta);
  contexto.resultados = provarOLote(montado, contexto);
  if (opcoes.publicar) git(opcoes.raiz, 'push', '-q', 'origin', `refs/heads/${contexto.branch}:refs/heads/${contexto.branch}`);
  return publicarPorPr(contexto, dependencias);
}

function executarOLote(opcoes, dependencias = {}) {
  const medida = (dependencias.carga || cargaDaMaquina)();
  const doAmbiente = opcoes.env || process.env;
  const env = { ...doAmbiente, PM_WORKERS: String(workersDaProva(doAmbiente, medida)) };
  const branch = `prova/lote-${opcoes.assunto}`;
  const evidencias = path.resolve(opcoes.evidencias || fs.mkdtempSync(path.join(os.tmpdir(), 'pm-lote-evidencias-')));
  fs.mkdirSync(evidencias, { recursive: true });
  const pasta = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pm-lote-')), 'repo');
  const contexto = {
    raiz: opcoes.raiz, prs: opcoes.prs, branch, pasta, evidencias, env, publicar: opcoes.publicar,
    temXvfb: temXvfbRun(), carga: descreverACarga(medida), ambiente: `${os.type()} ${os.release()}, ${env.DISPLAY ? `tela ${env.DISPLAY}` : 'sem tela'}`,
  };
  try {
    const resultados = provarEPublicar(opcoes, dependencias, contexto);
    const resultado = { lote: contexto.lote, base: contexto.base, branch, pasta, carga: contexto.carga, evidencias, resultados, codigo: tudoCerto(resultados, opcoes.publicar) ? 0 : 1 };
    guardarOResultado(evidencias, resultado);
    return resultado;
  } finally {
    if (fs.existsSync(pasta)) gitSaiuLimpo(opcoes.raiz, 'worktree', 'remove', '--force', pasta);
  }
}

function comOErroDeUso(fazer) {
  try {
    return fazer();
  } catch (erro) {
    if (!(erro instanceof ErroDeUso)) throw erro;
    console.log(`${erro.message}\n\n${AJUDA}`);
    return null;
  }
}

function main(argv) {
  if (argv.includes('--help') || argv.includes('-h')) { console.log(AJUDA); return 0; }
  const opcoes = comOErroDeUso(() => lerArgumentos(argv));
  const resultado = opcoes && comOErroDeUso(() => executarOLote({ ...opcoes, raiz: process.cwd() }));
  if (!resultado) return 2;
  for (const pr of resultado.resultados) if (pr.registro) console.log(`\n--- PR #${pr.numero}, o registrador:\n${pr.registro.saida.trim()}`);
  console.log(`\nLote ${resultado.lote} (branch ${resultado.branch}), ${resultado.carga}${opcoes.publicar ? '' : ' (ensaio: nada foi empurrado nem publicado; repita com --publicar)'}\n\n${tabela(resultado.resultados)}\n\nevidências em ${resultado.evidencias}`);
  return resultado.codigo;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));

module.exports = { abreJanela, comandoParaLer, executarOLote, lerArgumentos, prefixoDoRoteiro, publicarPorPr, tabela };
