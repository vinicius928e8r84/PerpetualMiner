'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

require('../divulgacao/funil/extensao/primeiro-cartao.js');

const Funil = globalThis.PerpetualMiner.FunilDoPrimeiroCartao;
const RAIZ = path.join(__dirname, '..');
const DIA = 24 * 60 * 60 * 1000;
const CONTOU = 201;
const JA_TINHA_CONTADO = 200;

function umaAreaDoChrome(inicio) {
  const dados = { ...inicio };
  return { dados, get: async chave => (chave in dados ? { [chave]: structuredClone(dados[chave]) } : {}), set: async novos => { Object.assign(dados, structuredClone(novos)); } };
}

function umaTranca() {
  let fila = Promise.resolve();
  return { request: (nome, passo) => { const vez = fila.then(passo); fila = vez.catch(() => {}); return vez; } };
}

function umaInstalacao({ aceite = true, respostas = [], ligado = true, inicio = {} } = {}) {
  const storage = umaAreaDoChrome({ ...(aceite ? { [Funil.CHAVE_DO_ACEITE]: true } : {}), ...inicio });
  const relogio = { agora: Date.UTC(2030, 0, 10) };
  const pedidos = [];
  const buscar = async (endereco, opcoes) => {
    pedidos.push({ endereco, opcoes, corpo: JSON.parse(opcoes.body) });
    const status = respostas.shift() ?? CONTOU;
    if (status === 'sem_rede') throw new TypeError('sem rede');
    return new Response(null, { status });
  };
  const opcoes = { tranca: umaTranca(), buscar, agora: () => relogio.agora, endereco: 'https://funil.invalid/contar' };
  const funil = Funil.criar(storage, ligado === null ? opcoes : { ...opcoes, ligado });
  return { funil, storage, relogio, pedidos, situacao: () => storage.dados[Funil.CHAVE] };
}

async function umaInstalacaoNova(opcoes) {
  const instalacao = umaInstalacao(opcoes);
  await instalacao.funil.prepararNaInstalacao();
  return instalacao;
}

test('o primeiro Cartão conta uma vez por instalação, por mais Envios que venham', async () => {
  const { funil, pedidos, situacao } = await umaInstalacaoNova();
  assert.equal(await funil.contar({ cartoesCriados: 3, origem: 'youtube' }), 'encerrado');
  await funil.contar({ cartoesCriados: 1, origem: 'youtube' });
  await funil.tentarDeNovo();
  await funil.prepararNaInstalacao();
  await funil.contar({ cartoesCriados: 1 });
  assert.equal(pedidos.length, 1);
  assert.deepEqual(situacao(), { estado: 'encerrado' }, 'depois da entrega não sobra bilhete nem data');
});

test('dois lugares avisando ao mesmo tempo contam uma vez', async () => {
  const { funil, pedidos } = await umaInstalacaoNova();
  await Promise.all([1, 2, 3].map(cartoesCriados => funil.contar({ cartoesCriados })));
  assert.equal(pedidos.length, 1);
});

test('o pedido leva só formato, etapa, origem e bilhete, e o receptor o aceita', async () => {
  const { lerPedido } = await import('../divulgacao/funil/receptor/contrato.mjs');
  const { funil, pedidos } = await umaInstalacaoNova();
  await funil.contar({ cartoesCriados: 1, origem: 'loja', frase: 'I took it for granted', email: 'x' });
  const [{ corpo, opcoes }] = pedidos;
  assert.deepEqual(Object.keys(corpo).sort(), ['bilhete', 'etapa', 'formato', 'origem']);
  assert.deepEqual(lerPedido(opcoes.body), { etapa: 'primeiro_cartao', origem: 'loja', bilhete: corpo.bilhete });
  assert.equal(opcoes.credentials, 'omit');
  assert.equal(opcoes.referrerPolicy, 'no-referrer');
  assert.equal(opcoes.headers, undefined);
});

test('uma origem fora da lista vira desconhecida, sem sair do computador', async () => {
  for (const origem of [undefined, 'https://exemplo.invalid/video', 'Loja', null]) {
    const { funil, pedidos } = await umaInstalacaoNova();
    await funil.contar({ cartoesCriados: 1, origem });
    assert.equal(pedidos[0].corpo.origem, 'desconhecida');
  }
});

test('Envio sem Cartão novo não conta, e o Cartão seguinte ainda conta', async () => {
  const { funil, pedidos } = await umaInstalacaoNova();
  for (const cartoesCriados of [0, undefined, null, -1, NaN]) assert.equal(await funil.contar({ cartoesCriados }), 'esperando');
  await funil.contar();
  assert.equal(pedidos.length, 0);
  await funil.contar({ cartoesCriados: 1 });
  assert.equal(pedidos.length, 1);
});

test('quem instalou antes de ligar a medição nunca é contado', async () => {
  const { funil, pedidos, storage } = umaInstalacao();
  assert.equal(await funil.contar({ cartoesCriados: 5 }), null);
  assert.equal(await funil.tentarDeNovo(), null);
  assert.equal(pedidos.length, 0);
  assert.deepEqual(storage.dados, { [Funil.CHAVE_DO_ACEITE]: true });
});

test('sem aceite nada sai, e aceitar depois não conta um primeiro Cartão que já passou', async () => {
  const { funil, pedidos, storage } = await umaInstalacaoNova({ aceite: false });
  assert.equal(await funil.contar({ cartoesCriados: 1 }), 'sem_aceite');
  storage.dados[Funil.CHAVE_DO_ACEITE] = true;
  await funil.contar({ cartoesCriados: 1 });
  assert.equal(pedidos.length, 0);
});

test('só o valor true vale como aceite', async () => {
  for (const valor of ['true', 1, {}, 'sim']) {
    const { funil, pedidos } = await umaInstalacaoNova({ aceite: false, inicio: { [Funil.CHAVE_DO_ACEITE]: valor } });
    await funil.contar({ cartoesCriados: 1 });
    assert.equal(pedidos.length, 0);
  }
});

test('sem rede ou com o receptor fora do ar, tenta de novo com o mesmo bilhete', async () => {
  const { funil, pedidos, situacao } = await umaInstalacaoNova({ respostas: ['sem_rede', 503, JA_TINHA_CONTADO] });
  assert.equal(await funil.contar({ cartoesCriados: 1, origem: 'reddit' }), 'entregando');
  await funil.contar({ cartoesCriados: 1 });
  assert.equal(pedidos.length, 1, 'outro Envio não cria outra contagem');
  assert.equal(await funil.tentarDeNovo(), 'entregando');
  assert.equal(await funil.tentarDeNovo(), 'encerrado');
  assert.equal(new Set(pedidos.map(({ corpo }) => corpo.bilhete)).size, 1);
  assert.deepEqual(pedidos.map(({ corpo }) => corpo.origem), ['reddit', 'reddit', 'reddit']);
  assert.deepEqual(situacao(), { estado: 'encerrado' });
});

test('um pedido que o receptor recusa não é repetido', async () => {
  const { funil, pedidos } = await umaInstalacaoNova({ respostas: [400] });
  assert.equal(await funil.contar({ cartoesCriados: 1 }), 'encerrado');
  await funil.tentarDeNovo();
  assert.equal(pedidos.length, 1);
});

test('retirou o aceite com a entrega pendente: nada mais sai e o bilhete é apagado', async () => {
  const { funil, pedidos, storage, situacao } = await umaInstalacaoNova({ respostas: ['sem_rede'] });
  await funil.contar({ cartoesCriados: 1 });
  storage.dados[Funil.CHAVE_DO_ACEITE] = false;
  assert.equal(await funil.tentarDeNovo(), 'sem_aceite');
  assert.equal(pedidos.length, 1);
  assert.deepEqual(situacao(), { estado: 'encerrado' });
});

test('desiste da entrega antes de o receptor esquecer o bilhete, para nunca contar duas vezes', async () => {
  const { MEMORIA_DO_BILHETE_EM_MS } = await import('../divulgacao/funil/receptor/contagem.mjs');
  assert.ok(Funil.PRAZO_DE_ENTREGA_EM_MS < MEMORIA_DO_BILHETE_EM_MS);
  const { funil, pedidos, relogio, situacao } = await umaInstalacaoNova({ respostas: ['sem_rede'] });
  await funil.contar({ cartoesCriados: 1 });
  relogio.agora += 3 * DIA + 1;
  await funil.tentarDeNovo();
  assert.equal(pedidos.length, 1);
  assert.deepEqual(situacao(), { estado: 'encerrado' });
});

test('nasce desligada: sem ligar de propósito, não lê, não grava e não manda', async () => {
  assert.equal(Funil.LIGADO, false);
  const { funil, pedidos, storage } = umaInstalacao({ ligado: null, inicio: { [Funil.CHAVE]: { estado: 'esperando' } } });
  storage.get = storage.set = () => assert.fail('mexeu no armazenamento');
  for (const passo of [funil.prepararNaInstalacao, () => funil.contar({ cartoesCriados: 1 }), funil.tentarDeNovo]) assert.equal(await passo(), 'desligado');
  assert.equal(pedidos.length, 0);
});

test('a lista de origens é a mesma na extensão e no receptor', async () => {
  const { ORIGENS } = await import('../divulgacao/funil/receptor/contrato.mjs');
  assert.deepEqual(Funil.ORIGENS, ORIGENS);
});

test('ninguém importa a função ainda e nada da pasta entra no pacote da loja', () => {
  const { arquivosDoPacote } = require('../scripts/arquivos-do-pacote.js');
  const pacote = arquivosDoPacote(RAIZ);
  assert.ok(pacote.length > 50);
  assert.deepEqual(pacote.filter(arquivo => arquivo.startsWith('divulgacao/')), []);
  const deCodigo = pacote.filter(arquivo => /\.(js|html|json)$/.test(arquivo));
  assert.deepEqual(deCodigo.filter(arquivo => /primeiro-cartao\.js|FunilDoPrimeiroCartao|pm_funil/.test(fs.readFileSync(path.join(RAIZ, arquivo), 'utf8'))), []);
});
