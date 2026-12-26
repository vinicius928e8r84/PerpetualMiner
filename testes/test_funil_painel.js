'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const PAGINA = fs.readFileSync(path.join(__dirname, '../divulgacao/funil/painel.html'), 'utf8');
const [, CODIGO] = PAGINA.match(/<script id="contas">([\s\S]*?)<\/script>/);
new Function(CODIGO)();
const Contas = globalThis.ContasDoFunil;

const umaLinha = (mudancas = {}) => ({ dia: '2030-01-10', etapa: 'visita', origem: 'loja', total: 5, ...mudancas });
const totais = (visita, instalacao, primeiro_cartao, pagamento) => ({ visita, instalacao, primeiro_cartao, pagamento });
const passo = achado => achado && `${achado.de}>${achado.para}`;

test('separa a maior perda em número da passagem mais difícil', () => {
  const { maiorPerda, maisDificil, passagens } = Contas.resumir(totais(1000, 200, 100, 5));
  assert.equal(passo(maiorPerda), 'visita>instalacao');
  assert.equal(maiorPerda.perda, 800);
  assert.equal(passo(maisDificil), 'primeiro_cartao>pagamento');
  assert.deepEqual(passagens.map(({ taxa }) => taxa), [0.2, 0.5, 0.05]);
});

test('etapa sem número não vira perda total', () => {
  const { maiorPerda, passagens } = Contas.resumir(totais(100, 40, null, null));
  assert.equal(passo(maiorPerda), 'visita>instalacao');
  assert.deepEqual(passagens.map(({ comparavel }) => comparavel), [true, false, false]);
});

test('zero que a pessoa digitou é perda de todos', () => {
  assert.equal(Contas.resumir(totais(100, 90, 0, null)).maiorPerda.perda, 90);
});

test('etapa maior que a anterior é avisada e fica fora da maior perda', () => {
  const { passagens, maiorPerda } = Contas.resumir(totais(10, 40, 30, null));
  assert.equal(passagens[0].naoCombina, true);
  assert.equal(passo(maiorPerda), 'instalacao>primeiro_cartao');
});

test('sem perda ou sem número, não aponta lugar nenhum', () => {
  assert.equal(Contas.resumir(totais(0, 0, 0, 0)).maiorPerda, null);
  assert.equal(Contas.resumir(totais(7, 7, 7, 7)).maiorPerda, null);
});

test('avisa quando são poucos para tirar conclusão', () => {
  assert.deepEqual(Contas.resumir(totais(30, 29, 3, 1)).passagens.map(({ poucos }) => poucos), [false, true, true]);
});

test('o período conta a partir do último dia do arquivo', () => {
  const linhas = ['2030-01-01', '2030-01-04', '2030-01-10'].map(dia => umaLinha({ dia }));
  assert.equal(Contas.noPeriodo(linhas, 7).length, 2);
  assert.equal(Contas.noPeriodo(linhas, 0).length, 3);
  assert.deepEqual(Contas.noPeriodo([], 7), []);
});

test('lê o número como a pessoa escreve e recusa o resto', () => {
  assert.deepEqual(['', ' 120 ', '1.120', '1 120', '0'].map(Contas.lerNumero), [null, 120, 1120, 1120, 0]);
  for (const ruim of ['abc', '-3', '1,5', '1.5', '12.34']) assert.ok(Number.isNaN(Contas.lerNumero(ruim)), ruim);
});

test('abre o que o receptor devolve de verdade', async () => {
  const [{ Contagem }, { ArmazenamentoNaMemoria }, { lerPedido }] = await Promise.all([
    import('../divulgacao/funil/receptor/contagem.mjs'), import('../divulgacao/funil/receptor/rodar-aqui.mjs'), import('../divulgacao/funil/receptor/contrato.mjs'),
  ]);
  const contagem = new Contagem(new ArmazenamentoNaMemoria());
  await contagem.contar(lerPedido(JSON.stringify({ formato: 1, etapa: 'primeiro_cartao', origem: 'loja', bilhete: crypto.randomUUID() })));
  const dados = Contas.lerArquivo(JSON.stringify(await contagem.totais()));
  assert.equal(dados.exemplo, false);
  assert.equal(Contas.totaisDe(dados.linhas).primeiro_cartao, 1);
});

test('um arquivo estranho é recusado inteiro', () => {
  const arquivo = linhas => JSON.stringify({ formato: 1, exemplo: false, linhas });
  assert.ok(Contas.lerArquivo(arquivo([umaLinha()])));
  for (const ruim of [{ etapa: 'abriu' }, { origem: 'x' }, { total: -1 }, { total: '5' }, { dia: 'ontem' }, { email: 'x' }]) assert.equal(Contas.lerArquivo(arquivo([umaLinha(ruim)])), null);
  for (const texto of ['', 'oi', 'null', '{}', '[]']) assert.equal(Contas.lerArquivo(texto), null);
});

test('o exemplo se declara exemplo e usa as listas do contrato', async () => {
  const { ETAPAS, ORIGENS } = await import('../divulgacao/funil/receptor/contrato.mjs');
  const exemplo = Contas.exemplo();
  assert.equal(exemplo.exemplo, true);
  assert.ok(Contas.lerArquivo(JSON.stringify(exemplo)));
  assert.deepEqual([Contas.ETAPAS, Contas.ORIGENS], [[...ETAPAS], [...ORIGENS]]);
  assert.match(PAGINA, /EXEMPLO\. Nenhum destes números é real\./);
});

test('a página não busca nada na rede', () => {
  assert.match(PAGINA, /default-src 'none'/);
  assert.doesNotMatch(PAGINA, /https?:|<link|<img|\bsrc=|fetch\(/);
});
