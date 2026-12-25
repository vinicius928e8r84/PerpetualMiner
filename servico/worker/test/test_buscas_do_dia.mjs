import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { lerAsBuscas } from '../src/configuracao.mjs';
import { montarDependencias } from '../src/montar.mjs';
import { AMBIENTE, INSTRUCOES, responder, umPedido, umServico } from './falsos.mjs';

const TETO = 5;
const OPENVERSE = 'api.openverse.org';
const COMMONS = 'commons.wikimedia.org';
const FIM_DO_DIA_EM_UTC = Date.parse('2026-12-29T00:00:00Z');
const ACABARAM = { falha: 'buscas_do_dia_acabaram', volta: FIM_DO_DIA_EM_UTC, nanos: 0 };
const CONFIGURACAO = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');

const umaFotoDoOpenverse = {
  title: 'Empty drawer',
  creator: 'Autora Inventada',
  license: 'cc0',
  license_version: '1.0',
  license_url: 'https://creativecommons.org/publicdomain/zero/1.0/',
  foreign_landing_url: 'https://fotos.invalid/pagina/1',
  url: 'https://fotos.invalid/1.jpg',
  thumbnail: 'https://api.openverse.org/v1/images/11111111-2222-4333-8444-000000000001/thumb/',
};
const comFoto = responder({ results: [umaFotoDoOpenverse] });
const semFoto = responder({ results: [], query: { pages: [] } });

function umDia({ openverse = comFoto, env = {}, contador } = {}) {
  const servico = umServico();
  const hosts = [];
  const buscar = (url, opcoes) => {
    hosts.push(new URL(url).host);
    return (hosts.at(-1) === OPENVERSE ? openverse : semFoto)(url, opcoes);
  };
  const { buscaDeFoto } = montarDependencias({ ...AMBIENTE, ...env }, { instrucoes: INSTRUCOES, conferirCredencial: async () => null, contador: contador ?? servico.contador, buscar, prazoEmMs: 20 });
  const procurar = () => buscaDeFoto.procurar({ consulta: 'empty drawer', frase: umPedido().frase });
  const procurarVezes = async vezes => { for (let vez = 0; vez < vezes; vez += 1) await procurar(); };
  const noOpenverse = () => hosts.filter(host => host === OPENVERSE).length;
  const contadas = () => servico.armazenamento.kv.list({ prefix: 'buscas:' }).map(([, { buscas }]) => buscas);
  return { ...servico, buscaDeFoto, hosts, procurar, procurarVezes, noOpenverse, contadas };
}

test('cada consulta que sai para o Openverse conta, tenha ou nao foto', async () => {
  for (const openverse of [comFoto, semFoto, responder({}, 429), async () => { throw new TypeError('a rede caiu'); }]) {
    const dia = umDia({ openverse });
    await dia.procurarVezes(3);
    assert.deepEqual([dia.noOpenverse(), dia.contadas()], [3, [3]]);
  }
});

test('a consulta que nao sai para a rede nao conta', async () => {
  const dia = umDia();
  await dia.buscaDeFoto.procurar({ consulta: umPedido().frase, frase: umPedido().frase });
  assert.deepEqual([dia.hosts, dia.contadas()], [[], []]);
});

test('acabada a cota, o motivo diz quando volta e so o Commons, de graca, ainda e chamado', async () => {
  const dia = umDia();
  await dia.procurarVezes(TETO);
  assert.deepEqual(await dia.procurar(), ACABARAM);
  assert.deepEqual(await dia.procurar(), ACABARAM);
  assert.deepEqual(dia.hosts, [...Array(TETO).fill(OPENVERSE), COMMONS, COMMONS]);
  assert.deepEqual(dia.contadas(), [TETO]);
});

test('o dia vira a meia-noite em UTC, e nao em Brasilia', async () => {
  const dia = umDia();
  await dia.procurarVezes(TETO);
  dia.irPara(FIM_DO_DIA_EM_UTC - 1);
  assert.deepEqual(await dia.procurar(), ACABARAM);
  dia.irPara(FIM_DO_DIA_EM_UTC);
  assert.equal((await dia.procurar()).fotos.length, 1);
  assert.deepEqual(dia.contadas(), [TETO, 1]);
});

test('pedidos ao mesmo tempo nao passam do limite', async () => {
  const dia = umDia();
  await dia.procurarVezes(TETO - 1);
  const saidas = await Promise.all([dia.procurar(), dia.procurar(), dia.procurar()]);
  assert.equal(saidas.filter(({ fotos }) => fotos).length, 1);
  assert.deepEqual([dia.noOpenverse(), dia.contadas()], [TETO, [TETO]]);
});

test('cada sinal aparece uma vez por dia, e volta no dia seguinte', async () => {
  const dia = umDia();
  await dia.procurarVezes(TETO + 2);
  const doDia = data => [2, 4].map(buscas => ({ sinal: 'buscas_do_openverse', dia: data, buscas, teto: TETO }));
  assert.deepEqual(dia.sinais, doDia('2026-12-28'));
  dia.irPara(FIM_DO_DIA_EM_UTC);
  await dia.procurarVezes(TETO);
  assert.deepEqual(dia.sinais, [...doDia('2026-12-28'), ...doDia('2026-12-29')]);
});

test('o contador guarda so numeros: nem a palavra buscada, nem quem buscou', async () => {
  const dia = umDia();
  await dia.procurarVezes(2);
  const [[chave, valor], ...resto] = dia.armazenamento.kv.list();
  assert.deepEqual(resto, []);
  assert.match(chave, /^buscas:\d+$/);
  assert.deepEqual(Object.keys(valor).sort(), ['ate', 'buscas', 'sinais']);
});

test('sem o contador a busca nao sai para o Openverse', async () => {
  const dia = umDia({ contador: { contarABusca: async () => { throw new Error('o contador respondeu 500'); } } });
  await dia.procurar();
  assert.deepEqual(dia.hosts, [COMMONS]);
});

test('o wrangler.toml para em 8.000 por dia, com sinais em 4.000 e 5.600', async () => {
  const [, bruto] = /^BUSCAS_DO_OPENVERSE_POR_DIA = '(.+)'$/m.exec(CONFIGURACAO) ?? [];
  assert.deepEqual(lerAsBuscas(bruto), { teto: 8000, sinais: [4000, 5600] });
  const { contador, sinais } = umServico();
  let contadas = 0;
  while (!(await contador.contarABusca(lerAsBuscas(bruto))).recusa) contadas += 1;
  assert.equal(contadas, 8000);
  assert.deepEqual(sinais.map(({ buscas }) => buscas), [4000, 5600]);
});

for (const bruto of [undefined, '', '{}', '{"teto":0,"sinais":[]}', '{"teto":"8000","sinais":[]}', '{"teto":8000}', '{"teto":8000,"sinais":[0]}', 'null']) {
  test(`com o limite ${JSON.stringify(bruto)} a busca de foto fica desligada`, () => {
    assert.equal(umDia({ env: { BUSCAS_DO_OPENVERSE_POR_DIA: bruto } }).buscaDeFoto, null);
  });
}
