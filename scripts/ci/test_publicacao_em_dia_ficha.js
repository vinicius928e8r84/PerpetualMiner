'use strict';

const assert = require('assert');
const { conferir } = require('./publicacao-em-dia.js');
const { ambienteDe, item, BASE, repositorio, FICHA_PUBLICA } = require('./apoio-publicacao-em-dia.js');

function repositorioComAFicha() {
  const repo = repositorio();
  repo.commitar({ ...BASE, 'docs/loja/descricao.txt': 'a', 'docs/loja/ficha.json': '{}', 'docs/loja/captura-1.png': 'a', 'manifest.json': '{"description": "Resumo da loja."}' }, 400, 'base');
  repo.commitar({ 'docs/nota.md': 'x' }, 10, 'outra coisa');
  return repo;
}

const daFicha = async (repo, fichaPublica) => item(await conferir(ambienteDe(repo, { fichaPublica })), 'Ficha');

async function igualAoRepositorioEstaEmDia() {
  const ficha = await daFicha(repositorioComAFicha(), FICHA_PUBLICA);
  assert.strictEqual(ficha.estado, 'em-dia');
  assert.match(ficha.detalhe, /página pública da loja mostra/);
}

async function cadaCampoDiferenteContaDoCommitQueOMudou() {
  const repo = repositorioComAFicha();
  repo.commitar({ 'docs/loja/descricao.txt': 'b' }, 100, 'descrição nova');
  repo.commitar({ 'docs/loja/captura-1.png': 'b' }, 30, 'captura nova');
  const descricao = await daFicha(repo, { ...FICHA_PUBLICA, descricao: 'a descrição velha' });
  assert(descricao.atrasado, 'a descrição pública é a velha há 100 h');
  assert.match(descricao.detalhe, /difere do repositório em: descrição/);
  assert(Math.abs(descricao.horas - 100) < 0.1, `o relógio é do commit da descrição: ${descricao.horas}`);
  const imagens = await daFicha(repo, { ...FICHA_PUBLICA, capturas: 1 });
  assert(Math.abs(imagens.horas - 30) < 0.1, `o relógio das imagens é do commit da captura: ${imagens.horas}`);
  const duas = await daFicha(repo, { ...FICHA_PUBLICA, descricao: 'velha', capturas: 1 });
  assert(Math.abs(duas.horas - 100) < 0.1, 'com dois campos diferentes vale o mais antigo');
  assert.match(duas.detalhe, /descrição, capturas de tela/);
}

async function umaDiferencaRecenteAindaNaoAtrasa() {
  const repo = repositorioComAFicha();
  repo.commitar({ 'docs/loja/ficha.json': '{"politica": "x"}' }, 2, 'política nova');
  const ficha = await daFicha(repo, { ...FICHA_PUBLICA, politica: 'https://velha.test/' });
  assert.strictEqual(ficha.estado, 'pendente');
  assert(!ficha.atrasado, '2 h de diferença está no prazo');
  for (const texto of [ficha.aFazer, ficha.refazer]) assert.match(texto, /git pull --ff-only && node --env-file=\S+ scripts\/ficha-da-loja\/sincronizar\.js/, 'o check diz o comando a rodar');
}

async function oResumoDizQueSoMudaComOPacote() {
  const repo = repositorioComAFicha();
  repo.commitar({ 'manifest.json': '{"description": "Resumo novo."}' }, 60, 'resumo novo');
  const ficha = await daFicha(repo, { ...FICHA_PUBLICA, resumo: 'Resumo velho.' });
  assert(ficha.atrasado);
  assert(Math.abs(ficha.horas - 60) < 0.1);
  assert.match(ficha.aFazer, /só muda quando uma versão nova da extensão é publicada/);
}

async function semAcharOCommitNaoInventaOAtraso() {
  const repo = repositorioComAFicha();
  const semOLog = { ...ambienteDe(repo, { fichaPublica: { ...FICHA_PUBLICA, descricao: 'velha' } }) };
  const ambiente = { ...semOLog, git: (...args) => (args[0] === 'log' && args.includes('docs/loja/descricao.txt') ? '' : repo.git(...args)) };
  const ficha = item(await conferir(ambiente), 'Ficha');
  assert.strictEqual(ficha.estado, 'desconhecido');
  assert.match(ficha.detalhe, /não achei na história da main quando isso mudou/);
}

async function semLerAPaginaNaoDeuParaConferir() {
  const repo = repositorioComAFicha();
  const resultado = await conferir(ambienteDe(repo, { fichaPublica: new Error('a loja respondeu 429 ao pedir a página pública') }));
  const ficha = item(resultado, 'Ficha');
  assert.strictEqual(ficha.estado, 'desconhecido', 'sem ler a página não é "em dia" nem atrasado');
  assert.match(ficha.detalhe, /não li a página pública da loja: a loja respondeu 429/);
  assert(!resultado.passou, 'o que não deu para conferir faz o check falhar, como os outros itens');
}

(async () => {
  await igualAoRepositorioEstaEmDia();
  await cadaCampoDiferenteContaDoCommitQueOMudou();
  await umaDiferencaRecenteAindaNaoAtrasa();
  await oResumoDizQueSoMudaComOPacote();
  await semAcharOCommitNaoInventaOAtraso();
  await semLerAPaginaNaoDeuParaConferir();
  console.log('ok test_publicacao_em_dia_ficha');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
