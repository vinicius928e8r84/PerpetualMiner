'use strict';

const assert = require('assert');
const { corpoDaIssue } = require('./publicacao-decisao.js');
const { conferir } = require('./publicacao-em-dia.js');
const { impressaoDoTexto, ambienteDe, item, BASE, repositorio } = require('./apoio-publicacao-em-dia.js');

function repositorioComRegras() {
  const repo = repositorio();
  repo.commitar(BASE, 400, 'base, com a regra a');
  repo.commitar({ 'docs/seguranca/firestore.rules': 'regra b\n' }, 300, 'regra b');
  repo.commitar({ 'docs/seguranca/firestore.rules': 'regra c\n' }, 50, 'regra c');
  repo.commitar({ 'docs/nota.md': 'x' }, 10, 'outra coisa');
  return repo;
}

const noFirebase = (repo, regrasNoAr) => conferir(ambienteDe(repo, { regrasNoAr })).then(resultado => ({ resultado, regras: item(resultado, 'Firestore') }));

async function iguaisAMainEstaoEmDia() {
  const repo = repositorioComRegras();
  const { regras } = await noFirebase(repo, impressaoDoTexto('regra c\n'));
  assert.strictEqual(regras.estado, 'em-dia');
  assert.match(regras.detalhe, new RegExp(impressaoDoTexto('regra c\n').slice(0, 7)));
  assert.strictEqual((await noFirebase(repo, impressaoDoTexto('regra c   \r\n\r\n'))).regras.estado, 'em-dia', 'quebra de linha e espaço no fim não são regra diferente');
}

async function umaRegraAntigaContaDoPrimeiroCommitQueFalta() {
  const repo = repositorioComRegras();
  const { regras } = await noFirebase(repo, impressaoDoTexto('regra a\n'));
  assert(regras.atrasado, 'duas mudanças de regra que o Firebase não tem');
  assert(Math.abs(regras.horas - 300) < 0.1, `o relógio é do commit mais antigo que faltou (a regra b, há 300 h): ${regras.horas}`);
  assert.match(regras.detalhe, /2 mudança\(s\)/);
  const metade = (await noFirebase(repo, impressaoDoTexto('regra b\n'))).regras;
  assert(Math.abs(metade.horas - 50) < 0.1, 'com a b no ar só a c falta, e o relógio dela é de 50 h');
}

async function commitDeBranchLateralNaoContaComoMudancaDaMain() {
  const repo = repositorio();
  repo.commitar(BASE, 400, 'base, com a regra a');
  repo.git('checkout', '-q', '-b', 'lado');
  repo.commitar({ 'docs/seguranca/firestore.rules': 'regra lado\n' }, 300, 'regra do lado');
  repo.git('checkout', '-q', 'main');
  repo.git('merge', '-q', '--no-ff', '-m', 'junta o lado', 'lado');
  const { regras } = await noFirebase(repo, impressaoDoTexto('regra a\n'));
  assert.match(regras.detalhe, /1 mudança\(s\)/, 'a main mudou a regra uma vez, no merge; o commit do branch lateral não é uma segunda mudança');
}

async function regraQueNaoEDeNenhumCommitContaDaUltimaMudanca() {
  const repo = repositorioComRegras();
  const mexidaNoConsole = (await noFirebase(repo, impressaoDoTexto('allow read, write: if true;\n'))).regras;
  assert(mexidaNoConsole.atrasado && Math.abs(mexidaNoConsole.horas - 50) < 0.1, 'uma regra no ar que a main nunca teve vale como atrás desde a última mudança do arquivo');
  assert.match(mexidaNoConsole.detalhe, /não são as de nenhum commit da main/);
  const nenhuma = (await noFirebase(repo, 'nenhuma')).regras;
  assert(nenhuma.atrasado);
  assert.match(nenhuma.detalhe, /nenhuma publicada/);
}

async function semLerAsRegrasNaoDeuParaConferir() {
  const repo = repositorioComRegras();
  const { regras, resultado } = await noFirebase(repo, '');
  assert.strictEqual(regras.estado, 'desconhecido', 'o passo de leitura falhou: não é "em dia"');
  assert.match(regras.detalhe, /FIREBASE_SERVICE_ACCOUNT/);
  assert(!resultado.passou);
}

async function aIssueDizOComandoParaRefazer() {
  const repo = repositorioComRegras();
  const { resultado } = await noFirebase(repo, impressaoDoTexto('regra a\n'));
  const corpo = corpoDaIssue(resultado, 'https://x/runs/1');
  assert(corpo.includes('## Regras do Firestore: ATRASADO há 300 h'), corpo);
  assert(corpo.includes('`gh workflow run publicar-as-regras-do-firestore.yml --ref main --repo dono/repo`'));
}

(async () => {
  await iguaisAMainEstaoEmDia();
  await umaRegraAntigaContaDoPrimeiroCommitQueFalta();
  await commitDeBranchLateralNaoContaComoMudancaDaMain();
  await regraQueNaoEDeNenhumCommitContaDaUltimaMudanca();
  await semLerAsRegrasNaoDeuParaConferir();
  await aIssueDizOComandoParaRefazer();
  console.log('publicacao-em-dia (firestore): ok');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
