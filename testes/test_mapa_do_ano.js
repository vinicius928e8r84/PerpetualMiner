'use strict';

const assert = require('assert');
const test = require('node:test');

process.env.TZ = 'America/Sao_Paulo';
globalThis.PerpetualMiner = globalThis.PerpetualMiner || {};
require('../lib/idioma.js');
require('../lib/contexto.js');
require('../lib/filtro-das-frases.js');
require('../lib/contas-do-historico.js');
require('../lib/mapa-do-ano.js');
const { ContasDoHistorico, MapaDoAno } = globalThis.PerpetualMiner;

const hora = texto => new Date(texto).getTime();
const HOJE = hora('2026-09-18T12:00');
const DIAS_COM_FRASE = [
  '2025-11-05', '2025-11-05', '2026-03-10', '2026-08-31',
  '2026-09-07', '2026-09-08', '2026-09-08', '2026-09-10', '2026-09-13',
  '2026-09-14', '2026-09-16', '2026-09-16',
];
const frasesDe = dias => dias.map((dia, i) => ({ id: hora(`${dia}T10:00`) + i, texto: `Sentence ${i}`, idioma: 'Inglês' }));
const contasDe = (dias, agora = HOJE) => ContasDoHistorico.contar(frasesDe(dias), agora);
const montar = (escolha, dias = DIAS_COM_FRASE, agora = HOJE) => MapaDoAno.montar(contasDe(dias, agora), escolha);

test('sem escolha de dia, cada período é o de hoje, com o total dele e o do anterior', () => {
  const vistos = ['semana', 'mes', 'ano'].map((tipo) => {
    const { periodo, anterior } = montar({ tipo });
    return [periodo.inicio, periodo.total, anterior.total];
  });
  assert.deepStrictEqual(vistos, [['2026-09-14', 3, 5], ['2026-09-01', 8, 1], ['2026-01-01', 10, 2]]);
});

test('os dias do mapa são os do ano inteiro, e a soma deles é o total do ano', () => {
  const { ano } = montar({ tipo: 'ano' });
  const dosMeses = ano.meses.flatMap(mes => mes.dias);
  const dasSemanas = ano.semanas.flatMap(semana => semana.dias).filter(dia => !dia.foraDoAno);

  assert.strictEqual(dosMeses.length, 365);
  assert.deepStrictEqual(dasSemanas, dosMeses);
  assert.strictEqual(dosMeses.reduce((soma, dia) => soma + dia.total, 0), ano.total);
  assert.strictEqual(ano.total, 10);
});

test('o ano bissexto tem 366 dias, e toda semana começa na segunda-feira com sete dias', () => {
  const { ano } = montar({ tipo: 'ano' }, ['2024-02-29'], hora('2024-12-31T12:00'));
  assert.strictEqual(ano.meses.flatMap(mes => mes.dias).length, 366);
  assert(ano.semanas.every(semana => semana.dias.length === 7 && new Date(semana.inicio).getUTCDay() === 1));
});

test('o nível do dia sobe com as Frases dele, e o dia sem Frase fica no zero', () => {
  const nivelCom = quantas => montar({ tipo: 'ano' }, ['2026-09-01', ...Array(quantas).fill('2026-09-02')])
    .ano.meses[8].dias[1].nivel;
  assert.deepStrictEqual([0, 1, 3, 4, 7, 8, 13, 14, 40].map(nivelCom), [0, 1, 1, 2, 2, 3, 3, 4, 4]);
});

test('só o que está entre a primeira Frase e hoje pode ser escolhido', () => {
  const { ano } = montar({ tipo: 'ano' }, ['2026-03-10', '2026-09-14']);
  assert.deepStrictEqual(ano.meses.filter(mes => mes.disponivel).map(mes => mes.numero), [2, 3, 4, 5, 6, 7, 8]);
  const semanas = ano.semanas.filter(semana => semana.disponivel);
  assert.deepStrictEqual([semanas[0].inicio, semanas.at(-1).inicio], ['2026-03-09', '2026-09-14']);
  assert.deepStrictEqual(ano.meses[8].dias.filter(dia => dia.futuro).map(dia => dia.dia)[0], '2026-09-19');
});

test('andar vai para o período vizinho e para nas pontas', () => {
  const atual = montar({ tipo: 'mes' });
  assert.strictEqual(atual.proxima, null);
  const agosto = montar(atual.anteriorA);
  assert.deepStrictEqual([agosto.periodo.inicio, agosto.periodo.total], ['2026-08-01', 1]);
  assert.strictEqual(montar(agosto.proxima).periodo.inicio, '2026-09-01');
  assert.strictEqual(montar({ tipo: 'ano', dia: '2025-12-31' }).anteriorA, null);
});

test('trocar de período fica no pedaço do ano que a pessoa olhava', () => {
  const agosto = montar({ tipo: 'mes', dia: '2026-08-31' });
  const semana = montar({ tipo: 'semana', dia: agosto.dia });
  assert.deepStrictEqual([semana.periodo.inicio, semana.periodo.total], ['2026-08-31', 1]);
  assert.strictEqual(semana.ano.numero, 2026);
});

test('a semana que atravessa a virada fica no ano em que foi escolhida', () => {
  const dias = ['2025-12-30', '2026-01-02', '2026-01-02'];
  const agora = hora('2026-02-10T12:00');
  const em2025 = montar({ tipo: 'ano', dia: '2025-12-31' }, dias, agora).ano.semanas.at(-1);
  const em2026 = montar({ tipo: 'ano' }, dias, agora).ano.semanas[0];

  assert.strictEqual(em2025.inicio, em2026.inicio);
  assert.deepStrictEqual([em2025.total, em2026.total], [3, 3]);
  assert.strictEqual(montar(em2025.escolha, dias, agora).ano.numero, 2025);
  assert.strictEqual(montar(em2026.escolha, dias, agora).ano.numero, 2026);
});

test('a comparação diz mais, menos ou igual; o período em andamento nunca é dado como menos', () => {
  const comparar = (tipo, dia) => montar({ tipo, dia }).comparacao;
  assert.deepStrictEqual(comparar('mes'), { caso: 'mais', diferenca: 7 });
  assert.deepStrictEqual(comparar('semana'), { caso: 'emAndamento', diferenca: 2 });
  assert.deepStrictEqual(comparar('semana', '2026-04-05'), { caso: 'igual', diferenca: 0 });
  assert.deepStrictEqual(comparar('mes', '2026-04-30'), { caso: 'menos', diferenca: 1 });
  assert.deepStrictEqual(comparar('ano', '2025-12-31'), { caso: 'primeiro', diferenca: 0 });
});

test('sem Frase, ou só com Frases sem data, não há mapa', () => {
  assert.strictEqual(MapaDoAno.montar(null, { tipo: 'semana' }), null);
  const semData = ContasDoHistorico.contar([{ id: 7, texto: 'Old one', idioma: 'Inglês' }], HOJE);
  assert.strictEqual(MapaDoAno.montar(semData, { tipo: 'semana' }), null);
});
