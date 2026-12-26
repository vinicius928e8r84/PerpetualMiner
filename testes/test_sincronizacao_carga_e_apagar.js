'use strict';

const assert = require('assert');
const { igual, montar, feitas, daNuvem, escritas, rodarCasos } = require('./apoio-da-sincronizacao.js');

async function nadaAFazerNaoEscreveNada() {
  const frase = { id: 1, status: 'exported' };
  const mundo = montar({ naNuvem: [frase], local: { frases: [frase] } });
  const carga = await mundo.sinc.carregar();
  await carga.concluida;
  igual(carga.frases, [frase]);
  assert.strictEqual(carga.falhaNasOrfas, null);
  assert.strictEqual(carga.desteComputador, 1);
  igual(escritas(mundo.log), []);
  igual(daNuvem(mundo.log), []);
}

async function cadaLadoRecebeAMarcaQueFaltaEACargaEsperaGravar() {
  const mundo = montar({
    naNuvem: [{ id: 1, status: 'exported' }, { id: 2 }, { id: 3 }],
    local: { frases: [{ id: 1 }, { id: 2, status: 'exported' }] },
  });
  mundo.demoras['local.set frases'] = 30;
  const carga = await mundo.sinc.carregar();
  assert.strictEqual(mundo.local.frases[0].status, 'exported', 'a marca já está gravada quando a carga volta');
  igual(carga.frases.map(f => [f.id, f.status]), [[1, 'exported'], [2, 'exported'], [3, null]]);
  await carga.concluida;
  igual(daNuvem(mundo.log), ['nuvem.gravarFrases 2']);

  const falhou = montar({ naNuvem: [{ id: 2 }], local: { frases: [{ id: 2, status: 'exported' }] } });
  falhou.falhas['nuvem.gravarFrases 2'] = 'sem rede';
  await (await falhou.sinc.carregar()).concluida;
  igual(falhou.avisos, [['retry da marca Enviada falhou', 'sem rede']]);
}

async function asOrfasSobemEAsFalhasSaoContadas() {
  const mundo = montar({ naNuvem: [{ id: 1 }], local: { frases: [{ id: 1 }, { id: 2 }, { id: 3 }] } });
  const carga = await mundo.sinc.carregar();
  igual(daNuvem(mundo.log).sort(), ['nuvem.gravarFrase 2', 'nuvem.gravarFrase 3']);
  assert.strictEqual(carga.falhaNasOrfas, null);

  const falhou = montar({ local: { frases: [{ id: 2 }, { id: 3 }] } });
  falhou.falhas['nuvem.gravarFrase 3'] = 'recusada';
  const resultado = await falhou.sinc.carregar();
  igual([resultado.falhaNasOrfas.quantas, resultado.falhaNasOrfas.causas.map(c => c.message)], [1, ['recusada']]);
}

async function aMarcaAposentadaSaiDaNuvem() {
  const mundo = montar({ naNuvem: [{ id: 1, exportadaTxt: true }, { id: 2 }], local: {} });
  const carga = await mundo.sinc.carregar();
  await carga.concluida;
  igual(daNuvem(mundo.log), ['nuvem.gravarFrase 1']);
  igual(carga.frases, [{ id: 1 }, { id: 2 }]);
  igual(mundo.avisos, []);

  const falhou = montar({ naNuvem: [{ id: 1, exportadaTxt: true }] });
  falhou.falhas['nuvem.gravarFrase 1'] = 'negada';
  await (await falhou.sinc.carregar()).concluida;
  igual(falhou.avisos, [['retirar a marca antiga da nuvem falhou', 'negada']]);
}

async function oTombstoneDaNuvemValeTrintaDias() {
  const agora = 1_000_000_000_000;
  const trintaDias = 30 * 24 * 60 * 60 * 1000;
  const mundo = montar({
    agora, naNuvem: [{ id: 1 }, { id: 2 }], tombstones: [['1', agora - trintaDias], ['2', agora - trintaDias + 1]],
  });
  const carga = await mundo.sinc.carregar();
  igual(carga.frases, [{ id: 1 }]);
  igual([...carga.tombstones], ['2']);
}

async function asApagadasSomemEAApagaSeRepete() {
  for (const [onde, aviso] of [['daqui', 'retry delete pendente falhou'], ['de outro computador', 'retry delete entre computadores falhou']]) {
    const armazenado = onde === 'daqui'
      ? { local: { pm_deleted_ids: ['1'] } }
      : { sync: { pm_del_1: 1_000_000_000_000 } };
    const mundo = montar({ naNuvem: [{ id: 1 }, { id: 2 }], ...armazenado });
    mundo.demoras['nuvem.apagarFrases 1'] = 30;
    const carga = await mundo.sinc.carregar();
    igual(carga.frases, [{ id: 2 }], onde);
    await carga.concluida;
    assert.ok(feitas(mundo.log).includes('nuvem.apagarFrases 1'), `a carga só conclui depois da apaga ${onde}`);

    const falhou = montar({ naNuvem: [{ id: 1 }], ...(onde === 'daqui' ? { local: { pm_deleted_ids: ['1'] } } : { sync: { pm_del_1: 1_000_000_000_000 } }) });
    falhou.falhas['nuvem.apagarFrases 1'] = 'sem rede';
    await (await falhou.sinc.carregar()).concluida;
    igual(falhou.avisos, [[aviso, 'sem rede']]);
  }
}

async function oTombstoneQueAindaNaoSubiuContinuaNoSync() {
  const agora = 1_000_000_000_000;
  const mundo = montar({
    agora, naNuvem: [{ id: 1 }, { id: 2 }], sync: { pm_del_1: agora, pm_del_2: agora }, local: { pm_tombstone_pendente: ['1'] },
  });
  mundo.falhas['nuvem.gravarTombstones 1'] = 'sem rede';
  await (await mundo.sinc.carregar()).concluida;
  igual(Object.keys(mundo.sync), ['pm_del_1']);
}

async function aApagadaEmOutroLugarSaiDoHistorico() {
  const mundo = montar({ sync: { pm_del_1: 1_000_000_000_000 }, naNuvem: [{ id: 2 }], local: { frases: [{ id: 1 }, { id: 2 }] } });
  mundo.demoras['local.set frases'] = 30;
  const carga = await mundo.sinc.carregar();
  igual(mundo.local.frases, [{ id: 2 }], 'a apagada já saiu quando a carga volta');
  assert.strictEqual(carga.desteComputador, 1);
}

async function oQueATelaJaMostrava() {
  const mundo = montar({
    naNuvem: [{ id: 1, v: 'nuvem' }, { id: 5, v: 'sem local' }],
    local: { frases: [{ id: 1 }, { id: 2 }, { id: 3 }] },
    sync: {},
  });
  mundo.falhas['nuvem.gravarFrase 2'] = 'x';
  const naTela = [{ id: 1, v: 'tela' }, { id: 4, v: 'só na tela' }, { id: 6, v: 'nova' }];
  mundo.local.frases.push({ id: 6 });
  const carga = await mundo.sinc.carregar({ atuais: () => naTela });
  igual(carga.frases.map(f => f.id).sort(), [1, 2, 3, 5, 6], 'sem repetir e sem o que não está no Histórico');
}

async function oQueMudaNoHistoricoDuranteACarga() {
  const agora = 1_000_000_000_000;
  const mundo = montar({ agora, sync: { pm_del_7: agora }, local: { frases: [{ id: 2 }, { id: 3 }] } });
  mundo.duranteASubida.push(() => { mundo.local.frases = [{ id: 20 }, { id: 7 }, { id: 3 }]; });
  const carga = await mundo.sinc.carregar({ atuais: () => [{ id: 2 }, { id: 7 }, { id: 20 }, { id: 21 }] });
  igual(carga.frases, [{ id: 3 }, { id: 20 }], 'some a apagada, entra a nova, a apagada em outro lugar não volta');
}

async function apagarSegueAOrdemQueSobreviveAUmaQueda() {
  const mundo = montar();
  mundo.demoras['sync.set pm_del_9'] = 30;
  assert.strictEqual(await mundo.sinc.apagar([9]), null);
  const passos = escritas(mundo.log);
  igual(passos.slice(0, 3), ['sync.set pm_del_9', 'local.set pm_deleted_ids', 'local.set pm_tombstone_pendente']);
  igual(passos.slice(3, 5).sort(), ['nuvem.apagarFrases 9', 'nuvem.gravarTombstones 9']);
  igual(passos.slice(5), ['local.set pm_tombstone_pendente', 'local.set pm_deleted_ids']);
  const posicao = linha => mundo.log.indexOf(linha);
  assert.ok(posicao('< sync.set pm_del_9') < posicao('> local.set pm_deleted_ids'), 'o sync é o primeiro a saber');
  assert.ok(posicao('< local.set pm_tombstone_pendente') < posicao('> nuvem.apagarFrases 9'), 'a nuvem só é chamada com tudo anotado');
  igual([mundo.local.pm_deleted_ids, mundo.local.pm_tombstone_pendente], [[], []]);
  assert.deepStrictEqual(mundo.avisos, []);

  const antes = mundo.log.length;
  assert.strictEqual(await mundo.sinc.apagar([]), null);
  assert.strictEqual(mundo.log.length, antes, 'apagar nada não toca em nada');
}

async function oQueFalhaAoApagarFicaPendente() {
  const semApagar = montar();
  semApagar.falhas['nuvem.apagarFrases 9'] = 'sem rede';
  semApagar.demoras['local.set pm_tombstone_pendente'] = 30;
  assert.strictEqual((await semApagar.sinc.apagar([9])).message, 'sem rede');
  igual(semApagar.local.pm_tombstone_pendente, [], 'o tombstone que subiu já saiu da lista');
  igual(semApagar.local.pm_deleted_ids, ['9']);
  igual(semApagar.avisos, [['delete falhou, ficará pendente', 'sem rede']]);

  const semTombstone = montar();
  semTombstone.falhas['nuvem.gravarTombstones 9'] = 'recusado';
  assert.strictEqual(await semTombstone.sinc.apagar([9]), null);
  igual(semTombstone.local.pm_tombstone_pendente, ['9']);
  igual(semTombstone.avisos, [['tombstone write falhou', 'recusado']]);
}

async function apagarTudoSegueAOrdem() {
  const mundo = montar({ naNuvem: [{ id: 1 }, { id: 3 }, { id: 8 }] });
  igual(await mundo.sinc.apagarTudo([1, 2], 3), { ok: true });
  igual(escritas(mundo.log), [
    'sync.set pm_del_2,pm_del_1', 'local.set pm_deleted_ids', 'local.set pm_tombstone_pendente', 'local.set pm_apagar_tudo',
    'sync.set pm_del_3,pm_del_2,pm_del_1', 'local.set pm_deleted_ids', 'nuvem.gravarTombstones 1,2,3', 'local.set pm_tombstone_pendente',
    'nuvem.apagarFrases 1,2,3', 'local.set pm_deleted_ids', 'local.remove pm_apagar_tudo',
  ].map(linha => linha.replace(/sync\.set (.*)/, (_, chaves) => `sync.set ${Object.keys(Object.fromEntries(chaves.split(',').map(c => [c, 0])))}`)));
  const inicios = mundo.log.map((linha, i) => [linha, i]).filter(([linha]) => linha.startsWith('> ') && !/\.get|listar|ler|sync\.remove/.test(linha));
  for (const [linha, i] of inicios) assert.strictEqual(mundo.log[i + 1], `< ${linha.slice(2)}`, 'um passo de cada vez');
  assert.strictEqual(mundo.local.pm_apagar_tudo, undefined);
}

async function oApagarTudoPendenteSemNadaParaApagar() {
  const mundo = montar({ local: { pm_apagar_tudo: { uid: 'u1', ate: 5 } }, naNuvem: [{ id: 9 }] });
  await (await mundo.sinc.carregar()).concluida;
  igual(daNuvem(mundo.log), []);
  assert.strictEqual(mundo.local.pm_apagar_tudo, undefined);

  const deOutro = montar({ local: { pm_apagar_tudo: { uid: 'u2', ate: 50 } }, naNuvem: [{ id: 9 }] });
  igual((await deOutro.sinc.carregar()).frases, [{ id: 9 }]);

  const pendente = montar({ local: { pm_apagar_tudo: { uid: 'u1', ate: 9 } }, naNuvem: [{ id: 9 }, { id: 10 }] });
  igual((await pendente.sinc.carregar()).frases, [{ id: 10 }]);
  igual(daNuvem(pendente.log), ['nuvem.gravarTombstones 9', 'nuvem.apagarFrases 9'], 'apaga uma vez só');
}

async function semNuvemNadaSobe() {
  const mundo = montar();
  const semNuvem = mundo.criar(null);
  assert.strictEqual(await semNuvem.subirFrases([{ id: 1 }]), null);
  igual(await semNuvem.apagarTudo([1]), { ok: true });
  assert.strictEqual(await mundo.sinc.subirFrases([]), null);
  igual(daNuvem(mundo.log), []);
}

rodarCasos('test_sincronizacao_carga_e_apagar', [
  nadaAFazerNaoEscreveNada,
  cadaLadoRecebeAMarcaQueFaltaEACargaEsperaGravar,
  asOrfasSobemEAsFalhasSaoContadas,
  aMarcaAposentadaSaiDaNuvem,
  oTombstoneDaNuvemValeTrintaDias,
  asApagadasSomemEAApagaSeRepete,
  oTombstoneQueAindaNaoSubiuContinuaNoSync,
  aApagadaEmOutroLugarSaiDoHistorico,
  oQueATelaJaMostrava,
  oQueMudaNoHistoricoDuranteACarga,
  apagarSegueAOrdemQueSobreviveAUmaQueda,
  oQueFalhaAoApagarFicaPendente,
  apagarTudoSegueAOrdem,
  oApagarTudoPendenteSemNadaParaApagar,
  semNuvemNadaSobe,
]);
