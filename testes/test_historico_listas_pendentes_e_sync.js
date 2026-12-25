'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FONTE = fs.readFileSync(path.join(__dirname, '..', 'lib', 'historico.js'), 'utf8');
const plano = valor => JSON.parse(JSON.stringify(valor));
const igual = (obtido, esperado, mensagem) => assert.deepStrictEqual(plano(obtido), esperado, mensagem);
const demora = (ms = 1) => new Promise(ok => setTimeout(ok, ms));

function carregar() {
  const trancas = {};
  const mundo = { pedidas: [] };
  const contexto = vm.createContext({
    navigator: {
      locks: {
        request(nome, fazer) {
          mundo.pedidas.push(nome);
          const vez = (trancas[nome] || Promise.resolve()).then(fazer);
          trancas[nome] = vez.catch(() => {});
          return vez;
        },
      },
    },
  });
  contexto.globalThis = contexto;
  vm.runInContext(FONTE, contexto);
  Object.assign(mundo, contexto.PerpetualMiner, { contexto });
  return mundo;
}

function areaLenta(dados = {}) {
  const log = [];
  const demoras = { set: 1, remove: 1 };
  const passo = async (nome, chaves, ms, fazer) => {
    log.push(`> ${nome} ${chaves}`);
    await demora(ms);
    const valor = fazer();
    log.push(`< ${nome} ${chaves}`);
    return valor;
  };
  return {
    dados, log, demoras,
    get: pedido => passo('get', '', 1, () => {
      if (pedido === null) return plano(dados);
      const padroes = typeof pedido === 'string' ? { [pedido]: undefined } : pedido;
      return plano(Object.fromEntries(Object.entries(padroes).map(([chave, padrao]) => [chave, chave in dados ? dados[chave] : padrao])));
    }),
    set: valores => passo('set', Object.keys(valores), demoras.set, () => { Object.assign(dados, plano(valores)); }),
    remove: chaves => passo('remove', chaves, demoras.remove, () => { for (const chave of chaves) delete dados[chave]; }),
  };
}

const escritas = area => area.log.filter(linha => /^< (set|remove)/.test(linha));

async function osIdsDoHistoricoNaoSeRepetem() {
  const { Historico } = carregar();
  const futuro = Date.now() + 1_000_000;
  const area = areaLenta({ frases: [{ id: futuro }, { id: 'sem-número' }] });
  const historico = Historico.criar({ armazenamento: area });
  const primeira = await historico.acrescentar({ texto: 'a' });
  const segunda = await historico.acrescentar({ texto: 'b' });
  assert.ok(primeira.id > futuro, 'maior que o maior que já existe, mesmo no futuro');
  assert.ok(segunda.id > primeira.id);
}

async function operacaoQueNaoMudaNadaNaoGrava() {
  const { Historico } = carregar();
  const area = areaLenta({ frases: [{ id: 1, texto: 'a' }] });
  const historico = Historico.criar({ armazenamento: area });
  assert.strictEqual(await historico.editar(9, { texto: 'b' }), null);
  assert.strictEqual(await historico.apagar([9]), 0);
  assert.strictEqual(await historico.esquecerExportadas(), 0);
  assert.strictEqual(await historico.acrescentarSe({ texto: 'a' }, f => f.texto === 'a'), null);
  igual(escritas(area), [], 'gravar à toa acorda quem observa o storage');
}

async function cadaOperacaoSoSoltaATrancaDepoisDeGravar() {
  const mundo = carregar();
  const { Historico } = mundo;
  assert.strictEqual(Historico.TRANCA, 'pm-historico');
  const area = areaLenta();
  area.demoras.set = 20;
  const historico = Historico.criar({ armazenamento: area });
  const primeira = historico.acrescentar({ texto: 'a' });
  const segunda = historico.acrescentar({ texto: 'b' });
  await primeira;
  igual(area.dados.frases.map(f => f.texto).slice(-1), ['a'], 'a resposta só vem com a Frase gravada');
  await segunda;
  igual(area.dados.frases.map(f => f.texto), ['b', 'a']);
  assert.deepStrictEqual(mundo.pedidas, ['pm-historico', 'pm-historico']);
}

async function oHistoricoDeFabricaUsaOStorageDoChrome() {
  const { Historico, contexto } = carregar();
  const area = areaLenta();
  contexto.chrome = { storage: { local: area } };
  await Historico.acrescentar({ texto: 'a' });
  igual(area.dados.frases.map(f => f.texto), ['a']);
}

function listas(dados, { nuvem = null, avisos = [] } = {}) {
  const mundo = carregar();
  const local = areaLenta(dados);
  const reforco = area => area;
  const pendentes = mundo.ListasPendentes.criar({ local, reforco, nuvem, agora: () => 1000, aviso: (m, e) => avisos.push([m, e.message]) });
  return { ...mundo, local, pendentes, avisos };
}

async function asListasPendentesNaoPerdemIds() {
  const { pendentes, local, pedidas } = listas({});
  local.demoras.set = 20;
  await Promise.all([pendentes.marcarParaDeletar(['1']), pendentes.marcarParaDeletar(['2', '1'])]);
  igual(local.dados.pm_deleted_ids, ['1', '2']);
  await pendentes.limparParaDeletar(['1']);
  igual(local.dados.pm_deleted_ids, ['2']);
  await pendentes.marcarTombstone(['3']);
  igual(local.dados.pm_tombstone_pendente, ['3']);
  assert.ok(pedidas.every(nome => nome === 'pm-listas-pendentes'), 'as listas têm tranca própria, fora da do Histórico');
}

async function umaListaQueNaoPodeSerLidaNaoERegravada() {
  const { pendentes, local } = listas({ pm_deleted_ids: ['1'] });
  local.get = async () => { throw new Error('storage fora'); };
  await pendentes.marcarParaDeletar(['2']);
  igual(escritas(local), []);
}

async function asListasDeOutraContaSaoDescartadas() {
  const nuvem = { uid: 'novo' };
  const velhas = () => ({ pm_listas_pendentes_uid: 'velho', pm_deleted_ids: ['1'], pm_tombstone_pendente: ['1'] });

  const { pendentes, local } = listas(velhas(), { nuvem });
  local.demoras.set = 20;
  await pendentes.marcarParaDeletar(['2']);
  igual([local.dados.pm_deleted_ids, local.dados.pm_tombstone_pendente, local.dados.pm_listas_pendentes_uid], [['2'], [], 'novo']);

  const regravar = listas(velhas(), { nuvem: { uid: 'novo', gravarTombstones: () => assert.fail('o tombstone da outra conta não sobe') } });
  regravar.local.demoras.set = 20;
  assert.strictEqual((await regravar.pendentes.regravarTombstones()).size, 0);
}

async function oTombstonePendenteERegravado() {
  const subidos = [];
  let recusa = null;
  const nuvem = { uid: 'u', gravarTombstones: async (lista, quando) => { if (recusa) throw new Error(recusa); subidos.push([plano(lista), quando]); } };
  const dados = { pm_listas_pendentes_uid: 'u', pm_tombstone_pendente: ['7'] };
  const { pendentes, local, avisos } = listas(dados, { nuvem });

  recusa = 'sem rede';
  igual([...await pendentes.regravarTombstones()], ['7'], 'o que não subiu é devolvido');
  igual(local.dados.pm_tombstone_pendente, ['7']);
  igual(avisos, [['regravar o tombstone pendente falhou', 'sem rede']]);

  recusa = null;
  local.demoras.set = 20;
  assert.strictEqual((await pendentes.regravarTombstones()).size, 0);
  igual(subidos, [[['7'], 1000]]);
  igual(local.dados.pm_tombstone_pendente, []);

  assert.strictEqual((await pendentes.regravarTombstones()).size, 0);
  assert.strictEqual(subidos.length, 1, 'lista vazia não vai à nuvem');
}

const TRINTA_DIAS = 30 * 24 * 60 * 60 * 1000;

function doSync(itens, agora = 2 * TRINTA_DIAS) {
  const { ListasPendentes } = carregar();
  assert.strictEqual(ListasPendentes.TTL_DO_TOMBSTONE, TRINTA_DIAS);
  const sync = areaLenta(itens);
  sync.demoras.set = 20;
  sync.demoras.remove = 20;
  return { sync, agora, ...ListasPendentes.tombstonesDoSync({ sync, agora: () => agora }) };
}

async function oTombstoneDoSyncVenceEmTrintaDias() {
  const agora = 2 * TRINTA_DIAS;
  const { ler, sync } = doSync({ pm_del_1: agora - TRINTA_DIAS, pm_del_2: agora - TRINTA_DIAS + 1, outra: 1 });
  igual([...await ler()], ['2']);
  igual(Object.keys(sync.dados), ['pm_del_2', 'outra'], 'o vencido já saiu quando a leitura volta');
}

async function oSyncNuncaPassaDoLimiteDoChrome() {
  for (const [novos, primeiro] of [[12, 'set'], [13, 'remove']]) {
    const velhos = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`pm_del_${i + 1}`, i + 1]));
    const { marcar, sync } = doSync(velhos);
    await marcar(Array.from({ length: novos }, (_, i) => String(10_000 + i)));
    const passos = sync.log.filter(linha => !linha.includes('get'));
    const ordem = primeiro === 'set' ? ['set', 'remove'] : ['remove', 'set'];
    assert.deepStrictEqual(passos.map(linha => linha.split(' ').slice(0, 2).join(' ')),
      ordem.flatMap(nome => [`> ${nome}`, `< ${nome}`]), `${novos} novos: um passo de cada vez, ${primeiro} primeiro`);
    assert.strictEqual(Object.keys(sync.dados).length, 500);
  }
}

// Promessa que nunca resolve encerra o Node com código 0: sem isto o teste passaria calado.
let terminou = false;
process.on('exit', () => {
  if (terminou) return;
  console.error('o teste parou no meio: uma promessa nunca resolveu');
  process.exitCode = 1;
});

(async () => {
  for (const caso of [
    osIdsDoHistoricoNaoSeRepetem, operacaoQueNaoMudaNadaNaoGrava, cadaOperacaoSoSoltaATrancaDepoisDeGravar,
    oHistoricoDeFabricaUsaOStorageDoChrome, asListasPendentesNaoPerdemIds, umaListaQueNaoPodeSerLidaNaoERegravada,
    asListasDeOutraContaSaoDescartadas,
    oTombstonePendenteERegravado, oTombstoneDoSyncVenceEmTrintaDias, oSyncNuncaPassaDoLimiteDoChrome,
  ]) await caso();
  terminou = true;
  console.log('test_historico_listas_pendentes_e_sync: ok');
})().catch(falha => {
  console.error(falha);
  process.exit(1);
});
