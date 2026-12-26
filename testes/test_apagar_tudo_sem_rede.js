'use strict';

const assert = require('assert');
const test = require('node:test');
const { doisComputadores, textos } = require('./dois_computadores_sem_rede.js');

const HORA = 60 * 60 * 1000;
const LIMITE_DE_ITENS_DO_CHROME_SYNC = 512;
const LIMITE_DO_ITEM_DO_CHROME_SYNC = 8192;
const LIMITE_DO_CHROME_LOCAL = 10 * 1024 * 1024;

const pedidoGravado = pc => pc.local.pm_apagar_tudo;
const emTodoLugar = (...nomes) => ({ naTela: nomes, nesteComputador: nomes, naNuvem: nomes });

async function passarPorOutraConta(pc) {
  for (const chave of Object.keys(pc.sync)) delete pc.sync[chave];
  for (const conta of ['u2', 'u1']) {
    pc.entrar(conta);
    await pc.abrir();
  }
}

test('Apagar tudo sem rede com uma Frase de id no futuro: a Frase minerada depois fica', async () => {
  const { A, B, passar, naNuvem, semRede } = doisComputadores({ desvioDoB: 3 * HORA });
  await B.minerar('do B adiantado');
  await A.abrir();
  await semRede(() => A.apagarTudo());
  passar(HORA);
  await A.minerar('minerada uma hora depois');
  await A.abrir();
  assert.deepStrictEqual({ ...A.ve(), naNuvem: naNuvem() }, emTodoLugar('minerada uma hora depois'));
});

test('Apagar tudo que ficou pendente não leva a Frase minerada depois no computador de relógio atrasado', async () => {
  const { A, B, passar, naNuvem, semRede } = doisComputadores({ desvioDoB: -3 * HORA });
  await A.minerar('antiga');
  await A.abrir();
  await semRede(() => A.apagarTudo());
  passar(HORA);
  await B.minerar('minerada uma hora depois');
  await A.abrir();
  await B.abrir();
  assert.deepStrictEqual({ ...B.ve(), naNuvem: naNuvem() }, emTodoLugar('minerada uma hora depois'));
});

test('a Frase do outro computador que já estava na Nuvem e este não conhecia fica', async () => {
  const { A, B, passar, naNuvem, semRede } = doisComputadores();
  await A.minerar('vista');
  await A.abrir();
  passar(HORA);
  await B.minerar('nunca vista no A');
  passar(HORA);
  await semRede(() => A.apagarTudo());
  await A.abrir();
  assert.deepStrictEqual({ naTela: textos(A.tela), naNuvem: naNuvem(), pedido: pedidoGravado(A) },
    { naTela: ['nunca vista no A'], naNuvem: ['nunca vista no A'], pedido: undefined });
});

test('com rede, o Apagar tudo leva também o que o outro computador já tinha posto na Nuvem', async () => {
  const { A, B, passar, naNuvem, google } = doisComputadores();
  await A.minerar('vista');
  await A.abrir();
  passar(HORA);
  const doB = await B.minerar('do B');
  passar(HORA);
  const { ok } = await A.apagarTudo();
  await B.abrir();
  assert.deepStrictEqual({ ok, noB: B.ve(), naNuvem: naNuvem() }, { ok: true, noB: { naTela: [], nesteComputador: [] }, naNuvem: [] });
  assert.ok(google.apagadasDe('u1').includes(String(doB.id)));
});

test('com rede e uma Frase de id no futuro na lista, a que o A minera enquanto a Nuvem responde fica', async () => {
  const { A, B, passar, naNuvem } = doisComputadores({ desvioDoB: 3 * HORA });
  await B.minerar('do B adiantado');
  await A.abrir();
  const { listarFrases } = A.nuvem;
  A.nuvem.listarFrases = async () => { passar(1000); await A.minerar('minerada enquanto espera'); return listarFrases(); };
  await A.apagarTudo();
  assert.deepStrictEqual(naNuvem(), ['minerada enquanto espera']);
});

test('a rede que cai no meio do Apagar tudo não deixa voltar a Frase que ele já tinha visto na Nuvem', async () => {
  const { A, B, passar, naNuvem, falhandoEm, google } = doisComputadores();
  await A.minerar('vista');
  await A.abrir();
  passar(HORA);
  const doB = await B.minerar('do B');
  passar(HORA);
  const { ok } = await falhandoEm(pedido => pedido.startsWith('PATCH'), () => A.apagarTudo());
  await A.abrir();
  assert.ok(google.apagadasDe('u1').includes(String(doB.id)), 'o outro computador precisa saber que ela foi apagada');
  await B.abrir();
  assert.deepStrictEqual({ ok, noB: B.ve(), naNuvem: naNuvem() }, { ok: false, noB: { naTela: [], nesteComputador: [] }, naNuvem: [] });
});

test('dois Apagar tudo sem rede somam as listas, mesmo passando por outra Conta antes da rede voltar', async () => {
  const { A, passar, naNuvem, semRede } = doisComputadores();
  await A.minerar('primeira');
  await A.abrir();
  await semRede(() => A.apagarTudo());
  passar(HORA);
  const segunda = await A.minerar('segunda');
  A.tela = [segunda];
  await semRede(() => A.apagarTudo());
  await passarPorOutraConta(A);
  assert.deepStrictEqual({ naTela: textos(A.tela), naNuvem: naNuvem(), pedido: pedidoGravado(A) }, { naTela: [], naNuvem: [], pedido: undefined });
});

function apagarTudoSemRedeNaVersaoAntiga(pc, frases) {
  const ids = frases.map(f => String(f.id));
  const ate = Math.max(...frases.map(f => f.id));
  Object.assign(pc.local, {
    frases: [], pm_deleted_ids: ids, pm_tombstone_pendente: ids, pm_listas_pendentes_uid: 'u1', pm_apagar_tudo: { uid: 'u1', ate },
  });
  Object.assign(pc.sync, Object.fromEntries(ids.map(id => [`pm_del_${id}`, ate])));
}

test('o pedido gravado pela versão antiga apaga as Frases que a pessoa apagou e poupa as mineradas depois', async () => {
  const { A, B, passar, naNuvem } = doisComputadores({ desvioDoB: -3 * HORA });
  const apagadas = [await A.minerar('apagada 1'), await A.minerar('apagada 2')];
  await A.abrir();
  apagarTudoSemRedeNaVersaoAntiga(A, apagadas);
  passar(HORA);
  await B.minerar('minerada depois');
  await A.abrir();
  await B.abrir();
  assert.deepStrictEqual({ ...B.ve(), naNuvem: naNuvem() }, emTodoLugar('minerada depois'));
  assert.strictEqual(pedidoGravado(A), undefined);
});

test('o pedido da versão antiga continua valendo depois de passar por outra Conta', async () => {
  const { A, naNuvem } = doisComputadores();
  const apagadas = [await A.minerar('apagada')];
  await A.abrir();
  apagarTudoSemRedeNaVersaoAntiga(A, apagadas);
  await passarPorOutraConta(A);
  assert.deepStrictEqual({ naTela: textos(A.tela), naNuvem: naNuvem(), pedido: pedidoGravado(A) }, { naTela: [], naNuvem: [], pedido: undefined });
});

test('o pedido da versão antiga cuja lista já é de outra Conta não apaga nada', async () => {
  const { A, B, naNuvem } = doisComputadores();
  const doB = await B.minerar('do B');
  Object.assign(A.local, { pm_apagar_tudo: { uid: 'u1', ate: doB.id }, pm_deleted_ids: [String(doB.id)], pm_listas_pendentes_uid: 'u2' });
  await A.abrir();
  assert.deepStrictEqual({ naTela: textos(A.tela), naNuvem: naNuvem(), pedido: pedidoGravado(A) },
    { naTela: ['do B'], naNuvem: ['do B'], pedido: undefined });
});

test('5.000 Frases: a lista cabe no que o Chrome guarda e todas saem da Nuvem quando a rede volta', async () => {
  const { A, B, google, passar, naNuvem, semRede } = doisComputadores({ desvioDoB: -3 * HORA });
  const primeira = await A.minerar('modelo');
  const cincoMil = Array.from({ length: 5000 }, (_, i) => ({ ...primeira, id: primeira.id - i, texto: `Frase ${i}` }));
  A.local.frases = cincoMil;
  google.gravarFrases('u1', cincoMil);
  await A.abrir();
  assert.strictEqual(A.tela.length, 5000);

  await semRede(() => A.apagarTudo());
  const { ids } = pedidoGravado(A);
  assert.deepStrictEqual(new Set(ids), new Set(cincoMil.map(f => String(f.id))));
  const bytes = valor => Buffer.byteLength(JSON.stringify(valor));
  console.log(`a lista de 5.000 Frases ocupa ${bytes(ids)} bytes; o chrome.storage.local inteiro, ${bytes(A.local)}`);
  assert.ok(bytes(A.local) < LIMITE_DO_CHROME_LOCAL);
  assert.ok(Object.keys(A.sync).length <= LIMITE_DE_ITENS_DO_CHROME_SYNC);
  assert.ok(Object.entries(A.sync).every(([chave, valor]) => bytes(chave) + bytes(valor) < LIMITE_DO_ITEM_DO_CHROME_SYNC));

  passar(HORA);
  await B.minerar('minerada depois');
  await A.abrir();
  assert.deepStrictEqual({ naTela: textos(A.tela), naNuvem: naNuvem(), pedido: pedidoGravado(A) },
    { naTela: ['minerada depois'], naNuvem: ['minerada depois'], pedido: undefined });
  assert.strictEqual(google.apagadasDe('u1').length, 5000);
});
