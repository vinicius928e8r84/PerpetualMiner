'use strict';

const assert = require('assert');
const test = require('node:test');
const { doisComputadores, noMesmoInstante, INICIO } = require('./dois_computadores_no_mesmo_instante.js');
const { novaFrase } = require('./computador_de_relogio_errado.js');

const AS_DUAS = ['do A', 'do B'];
const semNuvem = { comNuvem: false };

test('11 dois computadores que mineram no mesmo milésimo ficam com as duas Frases', async () => {
  const { A, B, naNuvem, nasTelas } = doisComputadores();
  await noMesmoInstante(() => Promise.all([A.minerar('do A'), B.minerar('do B')]));
  assert.deepStrictEqual(naNuvem(), AS_DUAS);
  assert.deepStrictEqual(await nasTelas(), [AS_DUAS, AS_DUAS]);
  const ids = [A, B].map(pc => pc.dados.frases.find(f => AS_DUAS.includes(f.texto)).id);
  assert.ok(ids.every(Number.isSafeInteger) && ids.includes(INICIO), `ids ${ids}`);
});

test('várias Frases mineradas no Painel no mesmo milésimo que as do outro computador ficam todas', async () => {
  const { A, B, naNuvem, nasTelas } = doisComputadores();
  await noMesmoInstante(async () => {
    for (const texto of ['A1', 'A2', 'A3']) await A.minerar(texto);
    const mineradas = [];
    for (const texto of ['B1', 'B2', 'B3', 'B4']) mineradas.push(await B.minerar(texto, semNuvem));
    assert.strictEqual(await B.sincronizacao().subirFrases(mineradas), null);
  });
  const todas = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'B4'];
  assert.deepStrictEqual(naNuvem(), todas);
  assert.deepStrictEqual(await nasTelas(), [todas, todas]);
});

test('tentar subir de novo as Frases que já tinham chegado não as duplica, nem a editada depois', async () => {
  const { A, naNuvem } = doisComputadores();
  await noMesmoInstante(async () => {
    const mineradas = [await A.minerar('uma', semNuvem), await A.minerar('duas', semNuvem)];
    await A.sincronizacao().subirFrases(mineradas);
    await A.historico.editar(mineradas[0].id, { texto: 'uma editada' });
    assert.strictEqual(await A.sincronizacao().subirFrases(mineradas), null);
  });
  assert.strictEqual(naNuvem().length, 2);
  assert.strictEqual(A.dados.frases.length, 2);
});

test('a gravação que chega depois da edição não a desfaz nem cria outra Frase', async () => {
  const { A, nuvem, naNuvem } = doisComputadores();
  const { gravarFrase } = nuvem;
  nuvem.gravarFrase = async (frase, ...resto) => {
    const [editada] = await A.historico.editarVarias([[frase.id, { texto: 'depois' }]]);
    await gravarFrase(editada);
    return gravarFrase(frase, ...resto);
  };
  await noMesmoInstante(() => A.minerar('antes'));
  assert.deepStrictEqual(naNuvem(), ['depois']);
  assert.deepStrictEqual(A.dados.frases.map(f => [f.id, f.texto]), [[INICIO, 'depois']]);
});

test('a Frase apagada antes de a Nuvem recusar o id não volta', async () => {
  const { A, nuvem, naNuvem } = doisComputadores();
  await nuvem.gravarFrase(novaFrase(INICIO, 'do outro'));
  const { gravarFrase } = nuvem;
  nuvem.gravarFrase = async (...pedido) => {
    await A.historico.apagar([pedido[0].id]);
    return gravarFrase(...pedido);
  };
  await noMesmoInstante(() => A.minerar('apagada'));
  assert.deepStrictEqual([A.dados.frases, naNuvem()], [[], ['do outro']]);
});

async function minerarSemRede(pc, nuvem, texto, { chega = false } = {}) {
  const { gravarFrase } = nuvem;
  nuvem.gravarFrase = async (...pedido) => {
    if (chega) await gravarFrase(...pedido);
    throw new TypeError('Failed to fetch');
  };
  await noMesmoInstante(() => pc.minerar(texto));
  nuvem.gravarFrase = gravarFrase;
}

test('sem rede, a Frase fica no computador com o id do relógio e sobe quando o Painel abre', async () => {
  const { A, nuvem, naNuvem } = doisComputadores();
  await minerarSemRede(A, nuvem, 'sem rede');
  assert.deepStrictEqual([A.dados.frases.map(f => f.id), naNuvem()], [[INICIO], []]);
  await A.naTela();
  assert.deepStrictEqual(naNuvem(), ['sem rede']);
});

test('mineradas sem rede no mesmo milésimo, as duas Frases ficam depois que cada Painel abre', async () => {
  const { A, B, nuvem, nasTelas } = doisComputadores();
  await minerarSemRede(A, nuvem, 'do A');
  await minerarSemRede(B, nuvem, 'do B');
  await nasTelas();
  assert.deepStrictEqual(await nasTelas(), [AS_DUAS, AS_DUAS]);
});

test('a edição que chega à Nuvem antes de ser gravada no computador não cria outra Frase', async () => {
  const { A, nuvem, naNuvem } = doisComputadores();
  const gravada = await noMesmoInstante(() => A.minerar('antes'));
  await nuvem.gravarFrase({ ...gravada, texto: 'depois' });
  assert.strictEqual((await A.naTela()).length, 1);
  assert.deepStrictEqual([naNuvem(), A.dados.frases.map(f => f.id)], [['depois'], [INICIO]]);
});

test('tentar de novo leva à Nuvem a edição feita depois de a resposta se perder', async () => {
  const { A, naNuvem } = doisComputadores();
  const mineradas = await noMesmoInstante(async () => [await A.minerar('antes')]);
  const [editada] = await A.historico.editarVarias([[mineradas[0].id, { texto: 'depois' }]]);
  assert.strictEqual(await A.sincronizacao().subirFrases([editada]), null);
  assert.deepStrictEqual(naNuvem(), ['depois']);
});

test('a Frase do outro computador que sobe enquanto o Painel abre não tira a daqui da tela', async () => {
  const { A, nuvem, naNuvem } = doisComputadores();
  await minerarSemRede(A, nuvem, 'do A');
  const { listarFrases } = nuvem;
  nuvem.listarFrases = async () => {
    const lidas = await listarFrases();
    await nuvem.gravarFrase({ ...novaFrase(INICIO, 'do B'), nascimento: 7 });
    return lidas;
  };
  assert.ok((await A.naTela()).some(f => f.texto === 'do A'));
  assert.deepStrictEqual(naNuvem(), AS_DUAS);
});

test('a Frase antiga, editada no outro computador, não troca de id', async () => {
  const antiga = novaFrase(INICIO, 'texto de antes');
  const { A, nuvem, naNuvem } = doisComputadores({ deA: [antiga] });
  await nuvem.gravarFrase({ ...antiga, texto: 'editada no outro' });
  assert.deepStrictEqual(await A.naTela().then(frases => frases.length), 1);
  assert.deepStrictEqual([A.dados.frases, naNuvem()], [[antiga], ['editada no outro']]);
});

test('a Frase nova não ocupa o id da que veio de um computador com a versão antiga', async () => {
  const { A, nuvem, naNuvem } = doisComputadores();
  await nuvem.gravarFrase(novaFrase(INICIO, 'do B'));
  await noMesmoInstante(() => A.minerar('do A'));
  assert.deepStrictEqual(naNuvem(), AS_DUAS);
});

test('a Frase que subiu sem a resposta chegar, e foi editada aqui, continua uma só', async () => {
  const { A, nuvem } = doisComputadores();
  await minerarSemRede(A, nuvem, 'antes', { chega: true });
  await A.historico.editar(INICIO, { texto: 'depois' });
  assert.strictEqual((await A.naTela()).length, 1);
  assert.deepStrictEqual(A.dados.frases.map(f => f.id), [INICIO]);
});

test('quem já tem Frases as mantém como estão, e só a nova troca de id', async () => {
  const antigas = [
    { ...novaFrase(INICIO - 5000, 'enviada'), status: 'exported', keywords: ['barely@2'] },
    { ...novaFrase(1500000000000, 'bem antiga'), contexto: { fonte: 'livro', titulo: 'Livro', detalhe: '' } },
  ];
  const { A, B, nuvem, nasTelas } = doisComputadores({ deA: antigas, deB: antigas });
  await nuvem.gravarFrases(antigas);
  await noMesmoInstante(() => Promise.all([A.minerar('do A'), B.minerar('do B')]));
  const todas = ['bem antiga', 'do A', 'do B', 'enviada'];
  assert.deepStrictEqual(await nasTelas(), [todas, todas]);
  for (const pc of [A, B]) assert.deepStrictEqual(pc.dados.frases.slice(-2), antigas);
  const daNuvem = new Map((await nuvem.listarFrases()).map(f => [f.id, f]));
  for (const antiga of antigas) assert.deepStrictEqual(daNuvem.get(antiga.id), antiga);
});
