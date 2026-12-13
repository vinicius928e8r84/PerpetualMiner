import assert from 'node:assert/strict';
import test from 'node:test';
import { AGORA, copiaDoPedido, umWorker } from './falsos.mjs';

const chavesGuardadas = memoria => [...memoria.mapa.keys()].map(chave => chave.split(':').slice(0, chave.startsWith('c:') ? 2 : 1).join(':'));

async function umRelatoESoOAlarme(t) {
  t.mock.timers.enable({ apis: ['Date'], now: AGORA });
  const worker = umWorker({ noDurableObject: true });
  assert.equal((await worker.enviar(copiaDoPedido())).status, 201);
  const dispararOAlarme = async () => {
    const quando = worker.memoria.alarme;
    assert.notEqual(quando, null, 'nenhum alarme agendado');
    worker.memoria.alarme = null;
    t.mock.timers.setTime(quando);
    await worker.durableObject.alarm();
    return new Date(quando).toISOString();
  };
  return { ...worker, dispararOAlarme };
}

test('sem relato novo, o alarme no fim da hora apaga o resumo do IP e deixa o que ainda vale', async t => {
  const { memoria, dispararOAlarme } = await umRelatoESoOAlarme(t);
  assert.ok(chavesGuardadas(memoria).includes('c:rede-hora'), 'o relato guardou o contador da rede');
  assert.equal(await dispararOAlarme(), '2026-12-02T16:00:00.000Z');
  assert.deepEqual(chavesGuardadas(memoria).sort(), ['c:instalacao-dia', 'i']);
});

test('sem relato novo, nenhum contador nem impressao passa do proprio prazo, e sem nada guardado nao sobra alarme', async t => {
  const { memoria, dispararOAlarme } = await umRelatoESoOAlarme(t);
  const apagadas = {};
  for (let disparo = 0; memoria.alarme !== null && disparo < 10; disparo += 1) {
    const antes = chavesGuardadas(memoria);
    const quando = await dispararOAlarme();
    apagadas[quando] = antes.filter(chave => !chavesGuardadas(memoria).includes(chave)).sort();
  }
  assert.deepEqual(apagadas, {
    '2026-12-02T16:00:00.000Z': ['c:instalacao-hora', 'c:rede-hora', 'c:total-hora'],
    '2026-12-03T00:00:00.000Z': ['c:instalacao-dia'],
    '2026-12-03T15:00:00.000Z': ['i'],
  });
  assert.equal(memoria.mapa.size, 0);
  assert.equal(memoria.alarme, null, 'sem nada guardado, nenhum alarme novo');
});

test('o contador das repeticoes (por instalacao, rede e total) tambem some no fim da hora, sem outro relato', async t => {
  const { memoria, enviar, dispararOAlarme } = await umRelatoESoOAlarme(t);
  assert.equal((await enviar(copiaDoPedido())).status, 200);
  const dasRepeticoes = () => chavesGuardadas(memoria).filter(chave => chave.startsWith('c:repeticao-')).sort();
  assert.deepEqual(dasRepeticoes(), ['c:repeticao-instalacao-hora', 'c:repeticao-rede-hora', 'c:repeticao-total-hora']);
  assert.equal(await dispararOAlarme(), '2026-12-02T16:00:00.000Z');
  assert.deepEqual(dasRepeticoes(), []);
});
