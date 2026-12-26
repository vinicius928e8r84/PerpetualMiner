'use strict';

const assert = require('assert');
const test = require('node:test');

globalThis.PerpetualMiner = globalThis.PerpetualMiner || {};
require('../lib/idioma.js');
require('../lib/contexto.js');
require('../lib/filtro-das-frases.js');
require('../lib/mineracao-do-dia.js');
require('../lib/contas-do-historico.js');
const { cenario, salvarFoto } = require('./apoio-do-historico');
const { ContasDoHistorico, FiltroDasFrases, MineracaoDoDia } = globalThis.PerpetualMiner;
const { contar, frasesDoDia } = ContasDoHistorico;

const BRASILIA = 'America/Sao_Paulo';
const NOVA_YORK = 'America/New_York';

function trocarDeFuso(fuso) {
  const antes = process.env.TZ;
  process.env.TZ = fuso;
  return function voltar() {
    if (antes === undefined) delete process.env.TZ;
    else process.env.TZ = antes;
  };
}

function noFuso(fuso, fazer) {
  const voltar = trocarDeFuso(fuso);
  try {
    return fazer();
  } finally {
    voltar();
  }
}

const testeNoFuso = (nome, fuso, fazer) => test(nome, t => noFuso(fuso, () => fazer(t)));
const testeEmBrasilia = (nome, fazer) => testeNoFuso(nome, BRASILIA, fazer);

const hora = texto => new Date(texto).getTime();
const frase = (texto, campos = {}) => ({ id: hora(texto), texto: 'The cat sat', idioma: 'Inglês', ...campos });
const russa = (texto, campos = {}) => frase(texto, { texto: 'Кот сидит', idioma: 'Russo', ...campos });
const daNetflix = (texto, titulo, detalhe = '') => frase(texto, { contexto: { fonte: 'netflix', titulo, detalhe } });
const doYoutube = (texto, titulo, detalhe = '') => frase(texto, { contexto: { fonte: 'youtube', titulo, detalhe } });

const totais = serie => serie.map(({ inicio, total }) => [inicio, total]);
const naLista = (frases, idioma = 'all') =>
  FiltroDasFrases.filtrarFrases(frases, { fonte: 'all', idioma, esconderEnviadas: false, busca: '', ordem: 'novas' });

test('lista vazia: não há contas nem Frases do dia', () => {
  assert.strictEqual(contar([], hora('2026-03-10T12:00')), null);
  assert.deepStrictEqual(frasesDoDia([], hora('2026-03-10T12:00'), '2026-03-10'), []);
});

testeEmBrasilia('virada de ano: o último minuto de dezembro e o primeiro de janeiro ficam em dia, mês e ano diferentes, na mesma semana', () => {
  const frases = [frase('2025-12-31T23:59:59.999'), frase('2026-01-01T00:00')];
  const { periodos } = contar(frases, hora('2026-01-01T09:00'));

  assert.deepStrictEqual(totais(periodos.dia.serie), [['2025-12-31', 1], ['2026-01-01', 1]]);
  assert.deepStrictEqual(totais(periodos.mes.serie), [['2025-12-01', 1], ['2026-01-01', 1]]);
  assert.deepStrictEqual(totais(periodos.ano.serie), [['2025-01-01', 1], ['2026-01-01', 1]]);
  assert.deepStrictEqual(totais(periodos.semana.serie), [['2025-12-29', 2]]);
  assert.strictEqual(periodos.ano.anterior.fim, '2025-12-31');
  assert.strictEqual(periodos.ano.atual.fim, '2026-12-31');
});

testeEmBrasilia('virada de mês: fevereiro acaba no dia 28 e, no ano bissexto, no 29', () => {
  const comum = contar([frase('2026-02-28T23:59'), frase('2026-03-01T00:00')], hora('2026-03-01T12:00')).periodos.mes;
  const bissexto = contar([frase('2024-02-29T23:59'), frase('2024-03-01T00:00')], hora('2024-03-01T12:00')).periodos.mes;

  assert.deepStrictEqual([comum.anterior.total, comum.anterior.fim, comum.atual.total], [1, '2026-02-28', 1]);
  assert.deepStrictEqual([bissexto.anterior.total, bissexto.anterior.fim, bissexto.atual.total], [1, '2024-02-29', 1]);
});

testeEmBrasilia('a série passa por todos os meses e anos, sem pular nem repetir', () => {
  const { periodos } = contar([frase('2023-12-31T12:00')], hora('2025-01-31T12:00'));

  assert.deepStrictEqual(periodos.mes.serie.map(({ inicio }) => inicio.slice(0, 7)), [
    '2023-12', '2024-01', '2024-02', '2024-03', '2024-04', '2024-05', '2024-06', '2024-07',
    '2024-08', '2024-09', '2024-10', '2024-11', '2024-12', '2025-01',
  ]);
  assert.deepStrictEqual(totais(periodos.ano.serie), [['2023-01-01', 1], ['2024-01-01', 0], ['2025-01-01', 0]]);
  assert.strictEqual(periodos.dia.serie.length, 1 + 366 + 31);
});

testeEmBrasilia('virada de semana: o domingo fecha a semana e a segunda-feira abre a seguinte', () => {
  const frases = [frase('2026-03-02T00:00'), frase('2026-03-08T23:59'), frase('2026-03-09T00:00')];
  const { semana } = contar(frases, hora('2026-03-09T08:00')).periodos;

  assert.deepStrictEqual(semana.anterior, { inicio: '2026-03-02', fim: '2026-03-08', total: 2, porIdioma: { Inglês: 2 } });
  assert.deepStrictEqual(semana.atual, { inicio: '2026-03-09', fim: '2026-03-15', total: 1, porIdioma: { Inglês: 1 } });
});

test('fuso: a mesma hora cai no dia do computador da pessoa', () => {
  const frases = [{ id: Date.UTC(2026, 2, 10, 1), texto: 'Late night' }];
  const agora = Date.UTC(2026, 2, 10, 12);
  const diaEm = fuso => noFuso(fuso, () => contar(frases, agora).diaMaisForte.dia);

  assert.strictEqual(diaEm(BRASILIA), '2026-03-09');
  assert.strictEqual(diaEm('Asia/Tokyo'), '2026-03-10');
});

for (const [fuso, semanas] of [
  [BRASILIA, [['2026-03-02', 1], ['2026-03-09', 1]]],
  ['Asia/Tokyo', [['2026-03-09', 2]]],
  ['America/Los_Angeles', [['2026-03-02', 2]]],
]) {
  testeNoFuso(`a semana vira de domingo para segunda à meia-noite da pessoa, em ${fuso}`, fuso, () => {
    const domingoEmBrasilia = { id: Date.UTC(2026, 2, 9, 2, 59), texto: 'Sunday night' };
    const segundaEmBrasilia = { id: Date.UTC(2026, 2, 9, 3, 0), texto: 'Monday already' };
    const { semana } = contar([segundaEmBrasilia, domingoEmBrasilia], segundaEmBrasilia.id).periodos;
    assert.deepStrictEqual(totais(semana.serie), semanas);
  });
}

for (const [nome, fuso, vespera, dia, seguinte] of [
  ['o dia de 23 horas', NOVA_YORK, '2026-03-07', '2026-03-08', '2026-03-09'],
  ['o dia de 25 horas', NOVA_YORK, '2026-10-31', '2026-11-01', '2026-11-02'],
  ['o dia que começa à 1h, sem meia-noite', BRASILIA, '2018-11-03', '2018-11-04', '2018-11-05'],
  ['o dia cuja última hora se repete', BRASILIA, '2018-02-16', '2018-02-17', '2018-02-18'],
]) {
  testeNoFuso(`horário de verão, ${nome}: nenhum dia some, repete nem quebra a sequência`, fuso, () => {
    const frases = [frase(`${vespera}T23:59`), frase(`${dia}T01:00`), frase(`${dia}T23:59`), frase(`${seguinte}T00:00`)];
    const contas = contar(frases, hora(`${seguinte}T12:00`));

    assert.deepStrictEqual(totais(contas.periodos.dia.serie), [[vespera, 1], [dia, 2], [seguinte, 1]]);
    assert.deepStrictEqual(contas.maiorSequencia, { dias: 3, inicio: vespera, fim: seguinte });
  });
}

testeEmBrasilia('dois Idiomas: cada período traz o total e a parte de cada um', () => {
  const frases = [frase('2026-03-09T10:00'), russa('2026-03-09T11:00'), russa('2026-03-10T09:00')];
  const contas = contar(frases, hora('2026-03-10T12:00'));

  assert.deepStrictEqual(contas.porIdioma, { Inglês: 1, Russo: 2 });
  assert.deepStrictEqual(contas.periodos.dia.anterior.porIdioma, { Inglês: 1, Russo: 1 });
  assert.deepStrictEqual(contas.periodos.dia.atual.porIdioma, { Inglês: 0, Russo: 1 });
  for (const nome of ['semana', 'mes', 'ano']) {
    assert.deepStrictEqual(contas.periodos[nome].atual.porIdioma, { Inglês: 1, Russo: 2 }, nome);
    assert.strictEqual(contas.periodos[nome].atual.total, 3, nome);
  }
});

testeEmBrasilia('Frase sem idioma conta como Inglês, como no filtro da lista', () => {
  const frases = [frase('2026-03-10T10:00', { idioma: undefined }), frase('2026-03-10T10:01', { idioma: '' }), russa('2026-03-10T10:02')];
  const { porIdioma, periodos } = contar(frases, hora('2026-03-10T12:00'));

  assert.deepStrictEqual(porIdioma, { Inglês: 2, Russo: 1 });
  assert.deepStrictEqual(periodos.dia.atual.porIdioma, porIdioma);
  for (const [idioma, total] of Object.entries(porIdioma)) assert.strictEqual(total, naLista(frases, idioma).length, idioma);
});

testeEmBrasilia('Frase importada conta no dia em que entrou no Histórico, sem virar série nem canal', () => {
  const importada = frase('2026-03-10T10:00', { idioma: undefined, contexto: { fonte: 'importado', titulo: 'Lista antiga', detalhe: 'Parte 1' } });
  const contas = contar([importada], hora('2026-03-10T12:00'));

  assert.deepStrictEqual(contas.diaMaisForte, { dia: '2026-03-10', total: 1 });
  assert.deepStrictEqual([contas.series, contas.canais], [[], []]);
  assert.deepStrictEqual(contas.origem, { escolhidas: 1, automaticas: 0 });
});

testeEmBrasilia('id inválido: a Frase fica no total da lista e em semHora, fora de qualquer dia', () => {
  const invalidos = [undefined, null, '', 'abc', NaN, Infinity, 0, -5, 7, 1773154800, 1e20, hora('2026-03-11T00:00')];
  const boa = frase('2026-03-10T10:00');
  const frases = [boa, ...invalidos.map(id => ({ id, texto: 'No time' }))];
  const agora = hora('2026-03-10T12:00');
  const contas = contar(frases, agora);

  assert.strictEqual(contas.total, naLista(frases).length);
  assert.strictEqual(contas.semHora, invalidos.length);
  assert.strictEqual(contas.desde, boa.id);
  assert.deepStrictEqual(totais(contas.periodos.dia.serie), [['2026-03-10', 1]]);
  assert.deepStrictEqual(frasesDoDia(frases, agora, '2026-03-11'), []);
});

testeEmBrasilia('id escrito como texto vale como hora', () => {
  const contas = contar([{ id: String(hora('2026-03-10T10:00')), texto: 'From the cloud' }], hora('2026-03-10T12:00'));
  assert.strictEqual(contas.desde, hora('2026-03-10T10:00'));
  assert.strictEqual(contas.periodos.dia.atual.total, 1);
});

testeEmBrasilia('id pouco à frente do relógio, como na importação em massa, ainda conta hoje', () => {
  const contas = contar([frase('2026-03-10T12:00:00.500')], hora('2026-03-10T12:00'));
  assert.strictEqual(contas.periodos.dia.atual.total, 1);
});

async function minerarComORelogioEm(t, momentos) {
  t.mock.timers.enable({ apis: ['Date'] });
  const { sw, dados } = cenario([]);
  for (const momento of momentos) {
    t.mock.timers.setTime(momento);
    await salvarFoto(sw, 'The ferry left the harbour.');
  }
  return dados.frases;
}

test('uma Frase minerada com o relógio adiantado não tira as seguintes do dia em que foram mineradas', async t => {
  t.after(trocarDeFuso(BRASILIA));
  const comORelogioAdiantado = hora('2026-03-13T09:00');
  const comORelogioCerto = ['2026-03-10', '2026-03-11', '2026-03-12']
    .flatMap(dia => [10, 11, 12, 13, 14].map(h => hora(`${dia}T${h}:00`)));
  const frases = await minerarComORelogioEm(t, [comORelogioAdiantado, ...comORelogioCerto]);
  const noDia12 = contar(frases, hora('2026-03-12T20:00'));
  const noDia14 = contar(frases, hora('2026-03-14T20:00'));

  assert.deepStrictEqual([noDia12.total, noDia12.semHora], [16, 1]);
  assert.deepStrictEqual(totais(noDia12.periodos.dia.serie), [['2026-03-10', 5], ['2026-03-11', 5], ['2026-03-12', 5]]);
  assert.strictEqual(MineracaoDoDia.diaDe(new Date(noDia12.desde)), '2026-03-10');
  assert.strictEqual(noDia14.semHora, 0);
  assert.deepStrictEqual(totais(noDia14.periodos.dia.serie),
    [['2026-03-10', 5], ['2026-03-11', 5], ['2026-03-12', 5], ['2026-03-13', 1], ['2026-03-14', 0]]);
  assert.deepStrictEqual(frasesDoDia(frases, hora('2026-03-14T20:00'), '2026-03-11').map(({ data }) => data), Array(5).fill('11/03/2026'));
});

testeEmBrasilia('Frase com a data igual ao dia do id: a hora do id fica em desde', () => {
  const boa = frase('2026-03-10T10:00', { data: '10/03/2026' });
  assert.strictEqual(contar([boa], hora('2026-03-10T12:00')).desde, boa.id);
});

testeEmBrasilia('Frase com a data que não é um dia conta no dia do id', () => {
  const datas = [undefined, null, '', 'abc', '2026-03-08', '31/02/2026', '08/13/2026', '00/03/2026', 'em 08/03/2026'];
  const contas = contar(datas.map(data => frase('2026-03-10T10:00', { data })), hora('2026-03-10T12:00'));

  assert.strictEqual(contas.semHora, 0);
  assert.deepStrictEqual(totais(contas.periodos.dia.serie), [['2026-03-10', datas.length]]);
});

testeEmBrasilia('só Frases sem hora: o total existe e as contas de tempo são ausência', () => {
  const contas = contar([{ texto: 'a' }, { id: 0, texto: 'b' }], hora('2026-03-10T12:00'));

  assert.deepStrictEqual([contas.total, contas.semHora], [2, 2]);
  for (const nome of ['desde', 'periodos', 'diaMaisForte', 'maiorSequencia', 'diasComFrase']) assert.strictEqual(contas[nome], null, nome);
});

testeEmBrasilia('antes da primeira Frase não há período anterior; depois dela, o período sem Frase é zero de verdade', () => {
  const frases = [frase('2026-03-08T10:00')];
  const noDia = contar(frases, hora('2026-03-08T12:00')).periodos;
  const doisDiasDepois = contar(frases, hora('2026-03-10T12:00')).periodos;

  for (const nome of ['dia', 'semana', 'mes', 'ano']) assert.strictEqual(noDia[nome].anterior, null, nome);
  assert.deepStrictEqual([doisDiasDepois.dia.atual.total, doisDiasDepois.dia.anterior.total], [0, 0]);
  assert.deepStrictEqual([doisDiasDepois.semana.atual.total, doisDiasDepois.semana.anterior.total], [0, 1]);
  assert.strictEqual(doisDiasDepois.mes.anterior, null);
});

testeEmBrasilia('dia mais forte, maior sequência e dias com Frase, com a lista fora de ordem', () => {
  const dias = ['2026-03-09', '2026-03-01', '2026-03-03', '2026-03-02', '2026-03-07', '2026-03-07', '2026-03-07', '2026-03-08'];
  const contas = contar(dias.map(dia => frase(`${dia}T15:00`)), hora('2026-03-12T12:00'));

  assert.deepStrictEqual(contas.diaMaisForte, { dia: '2026-03-07', total: 3 });
  assert.strictEqual(contas.diasComFrase, 6);
  assert.deepStrictEqual(contas.maiorSequencia, { dias: 3, inicio: '2026-03-07', fim: '2026-03-09' }, 'no empate, a mais recente');
  assert.strictEqual(contas.desde, hora('2026-03-01T15:00'));
});

testeEmBrasilia('no empate do dia mais forte vale o mais recente, e a sequência longa e antiga ganha da curta e nova', () => {
  const dias = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-06', '2026-03-07'];
  const contas = contar(dias.map(dia => frase(`${dia}T15:00`)), hora('2026-03-12T12:00'));

  assert.deepStrictEqual(contas.diaMaisForte, { dia: '2026-03-07', total: 1 });
  assert.deepStrictEqual(contas.maiorSequencia, { dias: 3, inicio: '2026-03-01', fim: '2026-03-03' });
});

testeEmBrasilia('séries pelo título e canais pelo detalhe, só onde o contexto diz', () => {
  const frases = [
    daNetflix('2026-03-10T10:00', 'Mar Alto', 'S01E01'), daNetflix('2026-03-10T10:01', ' Mar Alto ', 'S01E02'),
    daNetflix('2026-03-10T10:02', 'Beco'), daNetflix('2026-03-10T10:03', 'Asa'), daNetflix('2026-03-10T10:04', ''),
    frase('2026-03-10T10:05', { contexto: { fonte: 'amazon', titulo: 'Mar Alto' } }),
    doYoutube('2026-03-10T10:06', 'Um vídeo', 'Canal Azul'), doYoutube('2026-03-10T10:07', 'Outro vídeo', 'Canal Azul'),
    doYoutube('2026-03-10T10:08', 'Vídeo sem canal'),
    frase('2026-03-10T10:09', { contexto: { fonte: 'web', titulo: 'Uma página', detalhe: 'x' } }),
    frase('2026-03-10T10:10', { streaming: 'netflix' }),
  ];
  const { series, canais } = contar(frases, hora('2026-03-10T12:00'));

  assert.deepStrictEqual(series, [
    { fonte: 'netflix', nome: 'Mar Alto', total: 2 }, { fonte: 'netflix', nome: 'Asa', total: 1 },
    { fonte: 'netflix', nome: 'Beco', total: 1 }, { fonte: 'primevideo', nome: 'Mar Alto', total: 1 },
  ]);
  assert.deepStrictEqual(canais, [{ fonte: 'youtube', nome: 'Canal Azul', total: 2 }]);
});

testeEmBrasilia('escolhidas contra automáticas', () => {
  const frases = [frase('2026-03-10T10:00'), frase('2026-03-10T10:01', { autoMiner: true }), frase('2026-03-10T10:02', { autoMiner: false })];
  assert.deepStrictEqual(contar(frases, hora('2026-03-10T12:00')).origem, { escolhidas: 2, automaticas: 1 });
});

testeEmBrasilia('as Frases de um dia são as da lista, na ordem dela, e as mesmas que a conta do dia', () => {
  const frases = [frase('2026-03-09T00:00'), russa('2026-03-09T23:59'), frase('2026-03-08T23:59'), frase('2026-03-10T00:00'), frase('2026-03-09T12:00')];
  const agora = hora('2026-03-10T12:00');
  const doDia = frasesDoDia(frases, agora, '2026-03-09');

  assert.deepStrictEqual(doDia, [frases[1], frases[4], frases[0]]);
  assert.strictEqual(doDia.length, contar(frases, agora).periodos.dia.anterior.total);
  assert.deepStrictEqual(frasesDoDia(frases, agora, '2026-03-07'), []);
});

function historicoGrande(quantas, agora) {
  return Array.from({ length: quantas }, (_, i) => ({
    id: agora - i * 97 * 60 * 1000,
    texto: `Line ${i}`,
    ...(i % 3 && { idioma: i % 3 === 1 ? 'Inglês' : 'Russo' }),
    contexto: i % 2 ? { fonte: 'netflix', titulo: `Série ${i % 40}`, detalhe: '' } : { fonte: 'youtube', titulo: `Vídeo ${i}`, detalhe: `Canal ${i % 30}` },
    autoMiner: i % 5 === 0,
  }));
}

testeEmBrasilia('12 mil Frases: todo período bate com a lista, e a conta sai em menos de um segundo', t => {
  const agora = hora('2026-03-10T12:00');
  const frases = historicoGrande(12000, agora);
  const antes = structuredClone(frases);
  const comeco = performance.now();
  const contas = contar(frases, agora);
  const durou = performance.now() - comeco;
  t.diagnostic(`contar 12000 Frases: ${durou.toFixed(1)} ms`);

  assert.ok(durou < 1000, `${durou} ms`);
  assert.deepStrictEqual(frases, antes, 'a lista recebida não muda');
  const visiveis = [['total', naLista(frases)], ...['Inglês', 'Russo'].map(idioma => [idioma, naLista(frases, idioma)])]
    .map(([nome, lista]) => [nome, lista.map(({ id }) => MineracaoDoDia.diaDe(new Date(id)))]);
  for (const [periodo, { serie }] of Object.entries(contas.periodos)) {
    if (periodo === 'dia') continue;
    for (const { inicio, fim, total, porIdioma } of serie) {
      const naTela = Object.fromEntries(visiveis.map(([nome, dias]) => [nome, dias.filter(dia => dia >= inicio && dia <= fim).length]));
      assert.deepStrictEqual({ total, ...porIdioma }, naTela, `${periodo} de ${inicio}`);
    }
  }
  for (const { inicio, total } of contas.periodos.dia.serie.slice(-60)) {
    assert.strictEqual(total, frasesDoDia(frases, agora, inicio).length, inicio);
  }
  assert.strictEqual(contas.periodos.dia.serie.reduce((soma, { total }) => soma + total, 0), frases.length);
});
