'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');

const PASTA = '../divulgacao/funil/receptor';
const DIA = 24 * 60 * 60 * 1000;
const MEIO_DIA = Date.UTC(2030, 0, 10, 15);
const umBilhete = () => crypto.randomUUID();
const umPedido = (mudancas = {}) => ({ formato: 1, etapa: 'primeiro_cartao', origem: 'loja', bilhete: umBilhete(), ...mudancas });

async function umReceptor({ ligado = 'sim', chaveDoPainel = 'chave-de-mentira' } = {}) {
  const [{ Contagem }, { atender }, { ArmazenamentoNaMemoria }] = await Promise.all([
    import(`${PASTA}/contagem.mjs`), import(`${PASTA}/porta.mjs`), import(`${PASTA}/rodar-aqui.mjs`),
  ]);
  const relogio = { agora: MEIO_DIA };
  const armazenamento = new ArmazenamentoNaMemoria();
  const contagem = new Contagem(armazenamento, () => relogio.agora);
  const pedir = (caminho, opcoes) => atender(new Request(`https://funil.invalid${caminho}`, opcoes), { ligado, chaveDoPainel, contagem });
  const mandarBruto = (body, headers) => pedir('/contar', { method: 'POST', body, headers });
  const mandar = (corpo, headers) => mandarBruto(JSON.stringify(corpo), headers);
  const linhas = async () => (await contagem.totais()).linhas;
  return { relogio, armazenamento, contagem, pedir, mandar, mandarBruto, linhas };
}

async function conferirRecusa(pedido, erro) {
  const { mandar, armazenamento } = await umReceptor();
  const resposta = await mandar(pedido);
  assert.equal(resposta.status, 400);
  assert.deepEqual(await resposta.json(), { erro });
  assert.equal(armazenamento.mapa.size, 0, 'um pedido recusado não guarda nada');
}

test('soma por dia, etapa e origem', async () => {
  const { mandar, linhas, relogio } = await umReceptor();
  for (const etapa of ['visita', 'visita', 'instalacao', 'primeiro_cartao', 'pagamento']) assert.equal((await mandar(umPedido({ etapa }))).status, 201);
  await mandar(umPedido({ etapa: 'visita', origem: 'youtube' }));
  relogio.agora += DIA;
  await mandar(umPedido({ etapa: 'visita' }));
  assert.deepEqual(await linhas(), [
    { dia: '2030-01-10', etapa: 'instalacao', origem: 'loja', total: 1 },
    { dia: '2030-01-10', etapa: 'pagamento', origem: 'loja', total: 1 },
    { dia: '2030-01-10', etapa: 'primeiro_cartao', origem: 'loja', total: 1 },
    { dia: '2030-01-10', etapa: 'visita', origem: 'loja', total: 2 },
    { dia: '2030-01-10', etapa: 'visita', origem: 'youtube', total: 1 },
    { dia: '2030-01-11', etapa: 'visita', origem: 'loja', total: 1 },
  ]);
});

test('o dia vira à meia-noite de São Paulo', async () => {
  const { diaDe } = await import(`${PASTA}/contagem.mjs`);
  assert.equal(diaDe(Date.UTC(2030, 0, 11, 2, 59)), '2030-01-10');
  assert.equal(diaDe(Date.UTC(2030, 0, 11, 3, 0)), '2030-01-11');
});

test('o mesmo pedido repetido conta uma vez, também no dia seguinte', async () => {
  const { mandar, linhas, relogio } = await umReceptor();
  const pedido = umPedido();
  assert.equal((await mandar(pedido)).status, 201);
  const repetida = await mandar(pedido);
  assert.equal(repetida.status, 200);
  assert.deepEqual(await repetida.json(), { resultado: 'repetido' });
  relogio.agora += DIA;
  await mandar(pedido);
  assert.deepEqual((await linhas()).map(linha => linha.total), [1]);
});

test('o mesmo pedido chegando várias vezes ao mesmo tempo conta uma vez', async () => {
  const { mandar, linhas } = await umReceptor();
  const pedido = umPedido();
  const status = await Promise.all(Array.from({ length: 8 }, async () => (await mandar(pedido)).status));
  assert.deepEqual(status.sort(), [200, 200, 200, 200, 200, 200, 200, 201]);
  assert.deepEqual((await linhas()).map(linha => linha.total), [1]);
});

test('pedidos diferentes ao mesmo tempo contam todos', async () => {
  const { mandar, linhas } = await umReceptor();
  await Promise.all(Array.from({ length: 20 }, () => mandar(umPedido())));
  assert.deepEqual((await linhas()).map(linha => linha.total), [20]);
});

test('uma etapa desconhecida é recusada', () => conferirRecusa(umPedido({ etapa: 'abriu_o_painel' }), 'etapa'));
test('uma origem fora da lista é recusada', () => conferirRecusa(umPedido({ origem: 'https://exemplo.invalid/pagina' }), 'origem'));
test('um formato desconhecido é recusado', () => conferirRecusa(umPedido({ formato: 2 }), 'formato'));
test('um bilhete que não é sorteado é recusado', () => conferirRecusa(umPedido({ bilhete: 'nome-da-pessoa' }), 'bilhete'));

for (const campo of ['email', 'ip', 'frase', 'endereco', 'dia', 'instalacao']) {
  test(`um campo a mais (${campo}) é recusado`, () => conferirRecusa({ ...umPedido(), [campo]: 'x' }, 'campos'));
}

test('um campo a menos, um corpo que não é objeto e um corpo grande são recusados', async () => {
  const { mandar, mandarBruto, linhas } = await umReceptor();
  const { bilhete, ...semBilhete } = umPedido();
  assert.ok(bilhete);
  assert.equal((await mandar(semBilhete)).status, 400);
  for (const bruto of ['', 'oi', 'null', '[]', '"visita"', ' '.repeat(301)]) assert.equal((await mandarBruto(bruto)).status, 400, bruto.slice(0, 10));
  assert.deepEqual(await linhas(), []);
});

test('nada que identifique a pessoa fica guardado: nem IP, nem navegador, nem o bilhete', async () => {
  const { mandar, armazenamento } = await umReceptor();
  const pedido = umPedido();
  await mandar(pedido, { 'cf-connecting-ip': '192.0.2.7', 'user-agent': 'NavegadorDeMentira', referer: 'https://exemplo.invalid/video', cookie: 'quem=eu' });
  const guardado = JSON.stringify([...armazenamento.mapa]);
  for (const segredo of ['192.0.2.7', 'NavegadorDeMentira', 'exemplo.invalid', 'quem=eu', pedido.bilhete]) assert.ok(!guardado.includes(segredo), segredo);
  const [doBilhete] = [...armazenamento.mapa].filter(([chave]) => chave.startsWith('b:'));
  assert.equal(typeof doBilhete[1], 'number', 'o resumo do bilhete não leva etapa nem origem');
});

test('o resumo do bilhete some depois de sete dias e os totais ficam', async () => {
  const { mandar, contagem, armazenamento, linhas, relogio } = await umReceptor();
  await mandar(umPedido());
  const bilhetes = () => [...armazenamento.mapa.keys()].filter(chave => chave.startsWith('b:')).length;
  relogio.agora += 7 * DIA - 1;
  assert.equal(await contagem.esquecerBilhetes(), MEIO_DIA + 7 * DIA);
  assert.equal(bilhetes(), 1);
  relogio.agora += 1;
  assert.equal(await contagem.esquecerBilhetes(), null);
  assert.equal(bilhetes(), 0);
  assert.equal((await linhas()).length, 1);
});

test('passou do teto do dia, para de contar até o dia seguinte', async () => {
  const { TETO_POR_DIA } = await import(`${PASTA}/contagem.mjs`);
  const { mandar, armazenamento, linhas, relogio } = await umReceptor();
  await armazenamento.put({ 'd:2030-01-10': TETO_POR_DIA - 1 });
  assert.equal((await mandar(umPedido())).status, 201);
  assert.equal((await mandar(umPedido())).status, 429);
  relogio.agora += DIA;
  assert.equal((await mandar(umPedido())).status, 201);
  assert.equal((await linhas()).length, 2);
});

test('desligado, não conta nem mostra: só um "sim" liga', async () => {
  for (const ligado of [undefined, '', 'nao', 'true', true]) {
    const { mandar, pedir, armazenamento } = await umReceptor({ ligado: ligado ?? null });
    assert.equal((await mandar(umPedido())).status, 404);
    assert.equal((await pedir('/totais', { headers: { authorization: 'Bearer chave-de-mentira' } })).status, 404);
    assert.equal(armazenamento.mapa.size, 0);
  }
});

test('os totais só saem com a chave do painel', async () => {
  const { mandar, pedir } = await umReceptor();
  await mandar(umPedido());
  assert.equal((await pedir('/totais')).status, 404);
  assert.equal((await pedir('/totais', { headers: { authorization: 'Bearer outra' } })).status, 404);
  const resposta = await pedir('/totais', { headers: { authorization: 'Bearer chave-de-mentira' } });
  assert.deepEqual(await resposta.json(), { formato: 1, exemplo: false, linhas: [{ dia: '2030-01-10', etapa: 'primeiro_cartao', origem: 'loja', total: 1 }] });
  const semChave = await umReceptor({ chaveDoPainel: '' });
  assert.equal((await semChave.pedir('/totais', { headers: { authorization: 'Bearer ' } })).status, 404);
});

test('o Worker inteiro conta, agenda a limpeza dos bilhetes e nasce desligado', async () => {
  const { default: worker, ContagemDoFunil } = await import(`${PASTA}/index.mjs`);
  const { ArmazenamentoNaMemoria } = await import(`${PASTA}/rodar-aqui.mjs`);
  const storage = new ArmazenamentoNaMemoria();
  const objeto = new ContagemDoFunil({ storage });
  const CONTAGEM = { idFromName: nome => nome, get: () => ({ fetch: (url, opcoes) => objeto.fetch(new Request(url, opcoes)) }) };
  const mandar = env => worker.fetch(new Request('https://funil.invalid/contar', { method: 'POST', body: JSON.stringify(umPedido()) }), { CONTAGEM, ...env });
  assert.equal((await mandar({})).status, 404);
  assert.equal(storage.mapa.size, 0);
  assert.equal((await mandar({ FUNIL_LIGADO: 'sim' })).status, 201);
  assert.ok(storage.alarme > Date.now() + 6 * DIA);
});
