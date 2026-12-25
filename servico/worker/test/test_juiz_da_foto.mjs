import assert from 'node:assert/strict';
import test from 'node:test';
import { criarOJuizDaFoto, custoMaximoDoJuizo } from '../src/juiz-da-foto.mjs';
import { responder, semResposta, umPedido } from './falsos.mjs';

const OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions';
const USO = { prompt_tokens: 1284, completion_tokens: 9, cost: 0.000162526 };
const CUSTO_COBRADO = 162_526;

const umaFoto = (numero = 0, extras = {}) => ({
  miniatura: `https://api.openverse.org/v1/images/11111111-2222-4333-8444-${String(numero).padStart(12, '0')}/thumb/`,
  original: `https://fotos.invalid/${numero}.jpg`,
  pagina: `https://fotos.invalid/pagina/${numero}`,
  titulo: `Foto ${numero}`,
  autor: `Autora Inventada ${numero}`,
  licenca: 'CC BY 2.0',
  paginaDaLicenca: 'https://creativecommons.org/licenses/by/2.0/',
  ...extras,
});

const osBytes = (bytes = [255, 216, 255], tipo = 'image/jpeg', status = 200) => async () => new Response(new Uint8Array(bytes), { status, headers: { 'content-type': tipo } });
const queda = async () => { throw new TypeError('a rede caiu'); };
const comEscolha = (escolha, usage = USO) => responder({ choices: [{ message: { content: JSON.stringify({ escolha }) } }], usage });
const comTexto = (content, usage = USO) => responder({ choices: [{ message: { content } }], usage });
const oPedido = (fotos = [umaFoto(0), umaFoto(1)], extras = {}) => ({ ...umPedido(), fotos, ...extras });

function umJuiz({ resposta = comEscolha('1'), fotos = {} } = {}) {
  const julgamentos = [];
  const baixadas = [];
  const buscar = (url, opcoes) => {
    if (url !== OPENROUTER) {
      baixadas.push({ url, opcoes });
      return (fotos[url] ?? osBytes())(url, opcoes);
    }
    julgamentos.push({ prazo: opcoes.signal, cabecalhos: opcoes.headers, corpo: JSON.parse(opcoes.body) });
    return resposta(url, opcoes);
  };
  return { ...criarOJuizDaFoto({ buscar, chave: 'openrouter-de-mentira', prazoEmMs: 20 }), julgamentos, baixadas };
}

test('a foto escolhida volta com autor e licenca, e o custo e o cobrado, em nanodolares', async () => {
  const juiz = umJuiz();
  assert.deepEqual(await juiz.escolher(oPedido()), { foto: umaFoto(1), nanos: CUSTO_COBRADO });
  assert.equal(juiz.julgamentos.length, 1);
});

test('nenhuma foto serve e uma resposta, com o custo dela', async () => {
  assert.deepEqual(await umJuiz({ resposta: comEscolha('nenhuma') }).escolher(oPedido()), { foto: null, nanos: CUSTO_COBRADO });
});

test('o pedido vai fixado na Alibaba, sem guardar dado, sem raciocinio e com a resposta tipada', async () => {
  const juiz = umJuiz();
  await juiz.escolher(oPedido());
  const [{ prazo, cabecalhos, corpo }] = juiz.julgamentos;
  assert.ok(prazo instanceof AbortSignal, 'o pedido ao juiz tem prazo');
  assert.equal(cabecalhos.Authorization, 'Bearer openrouter-de-mentira');
  assert.equal(corpo.model, 'qwen/qwen3.8-flash');
  assert.deepEqual(corpo.provider, { only: ['alibaba'], allow_fallbacks: false, data_collection: 'deny', require_parameters: true });
  assert.deepEqual([corpo.temperature, corpo.max_tokens, corpo.reasoning, corpo.usage], [0, 400, { effort: 'none' }, { include: true }]);
  assert.deepEqual(corpo.response_format.json_schema.schema.properties.escolha.enum, ['0', '1', 'nenhuma']);
  assert.equal(corpo.response_format.json_schema.strict, true);
});

test('o juiz recebe os bytes da miniatura, o Termo e a Frase, e nunca o Contexto nem o autor', async () => {
  const juiz = umJuiz();
  await juiz.escolher(oPedido());
  const [, { content }] = juiz.julgamentos[0].corpo.messages;
  assert.deepEqual(content.filter(parte => parte.type === 'image_url').map(parte => parte.image_url.url), ['data:image/jpeg;base64,/9j/', 'data:image/jpeg;base64,/9j/']);
  const escrito = JSON.stringify(content);
  for (const vai of [umPedido().termo, umPedido().frase, 'Foto 0', 'Foto 1']) assert.ok(escrito.includes(vai), vai);
  for (const naoVai of [umPedido().contexto, 'Autora Inventada', 'fotos.invalid']) assert.ok(!escrito.includes(naoVai), naoVai);
});

test('a miniatura maior que um pedaco chega inteira', async () => {
  const bytes = Array.from({ length: 20_001 }, (_, posicao) => posicao % 256);
  const juiz = umJuiz({ fotos: { [umaFoto(0).miniatura]: osBytes(bytes, 'image/webp; charset=x') } });
  await juiz.escolher(oPedido());
  assert.equal(juiz.julgamentos[0].corpo.messages[1].content[2].image_url.url, `data:image/webp;base64,${Buffer.from(bytes).toString('base64')}`);
});

const SEM_SABER_SE_COBROU = {
  'erro 500, mesmo dizendo o erro': responder({ error: { code: 500 } }, 500),
  'erro 502': responder({ error: { code: 502 } }, 502),
  'erro 408': responder({ error: { code: 408 } }, 408),
  '429 sem dizer o erro': responder({}, 429),
  'corpo que nao e JSON': async () => new Response('<html>'),
  'corpo que para no meio': async (_, { signal }) => new Response(new ReadableStream({ start: fluxo => signal.addEventListener('abort', () => fluxo.error(signal.reason)) })),
  'a rede caida': queda,
  'o tempo esgotado': semResposta,
};

for (const [caso, resposta] of Object.entries(SEM_SABER_SE_COBROU)) {
  test(`OpenRouter com ${caso}: o custo e null, nunca zero`, async () => {
    assert.deepEqual(await umJuiz({ resposta }).escolher(oPedido()), { falha: 'fornecedor_fora', nanos: null });
  });
}

for (const [status, falha] of [[400, 'juizo_nao_saiu'], [401, 'juizo_nao_saiu'], [402, 'fornecedor_fora'], [403, 'juizo_nao_saiu'], [404, 'juizo_nao_saiu'], [429, 'fornecedor_fora']]) {
  test(`OpenRouter recusa com ${status} antes de gerar: ${falha}, custo zero`, async () => {
    assert.deepEqual(await umJuiz({ resposta: responder({ error: { code: status } }, status) }).escolher(oPedido()), { falha, nanos: 0 });
  });
}

for (const [status, falha] of [[400, 'juizo_nao_saiu'], [429, 'fornecedor_fora']]) {
  test(`OpenRouter recusa com ${status} e diz quanto cobrou: o custo conta`, async () => {
    assert.deepEqual(await umJuiz({ resposta: responder({ error: { code: status }, usage: USO }, status) }).escolher(oPedido()), { falha, nanos: CUSTO_COBRADO });
  });
}

for (const usage of [undefined, null, {}, { cost: null }, { cost: 0 }, { cost: -1 }, { cost: 'x' }, { cost: true }, { cost: '0.5' }, { cost: [0.5] }, { prompt_tokens: 1284, completion_tokens: 9 }]) {
  test(`escolha entregue com o uso ${JSON.stringify(usage)}: o custo e null, nunca zero`, async () => {
    assert.deepEqual(await umJuiz({ resposta: comEscolha('0', usage ?? null) }).escolher(oPedido()), { foto: umaFoto(0), nanos: null });
  });
}

const RESPOSTAS_QUE_NAO_SERVEM = {
  'texto cortado': comTexto('{"escolha": "'),
  'JSON sem escolha': comTexto('{}'),
  'JSON vazio de sentido': comTexto('null'),
  'um numero que nao e de nenhuma foto': comEscolha('2'),
  'texto vazio': comTexto(''),
  'nenhuma alternativa': responder({ choices: [], usage: USO }),
};

for (const [caso, resposta] of Object.entries(RESPOSTAS_QUE_NAO_SERVEM)) {
  test(`OpenRouter responde com ${caso}: nao escolhe foto, e o custo cobrado conta`, async () => {
    assert.deepEqual(await umJuiz({ resposta }).escolher(oPedido()), { falha: 'juizo_nao_saiu', nanos: CUSTO_COBRADO });
  });
}

test('erro dentro de uma resposta 200, sem uso: custo null', async () => {
  assert.deepEqual(await umJuiz({ resposta: responder({ error: { code: 502 } }) }).escolher(oPedido()), { falha: 'juizo_nao_saiu', nanos: null });
});

const FOTOS_QUE_NAO_CHEGAM = {
  'nao existe': osBytes([1], 'image/jpeg', 404),
  'manda para outro endereco': osBytes([1], 'image/jpeg', 302),
  'chega vazia': osBytes([]),
  'nao e foto': osBytes([1], 'text/html'),
  'passa de 1 MB': osBytes(new Uint8Array(1_000_001)),
  'cai': queda,
  'nao responde ate o prazo': semResposta,
};

for (const [caso, foto] of Object.entries(FOTOS_QUE_NAO_CHEGAM)) {
  test(`a miniatura que ${caso} sai da lista, e o numero aponta para a foto certa`, async () => {
    const juiz = umJuiz({ resposta: comEscolha('0'), fotos: { [umaFoto(0).miniatura]: foto } });
    assert.deepEqual(await juiz.escolher(oPedido()), { foto: umaFoto(1), nanos: CUSTO_COBRADO });
  });
}

test('sem nenhuma foto para ver, o OpenRouter nao e chamado e o custo e zero', async () => {
  const juiz = umJuiz({ fotos: { [umaFoto(0).miniatura]: queda } });
  assert.deepEqual(await juiz.escolher(oPedido([umaFoto(0)])), { falha: 'fornecedor_fora', nanos: 0 });
  assert.deepEqual(await juiz.escolher(oPedido([])), { falha: 'fornecedor_fora', nanos: 0 });
  assert.equal(juiz.julgamentos.length, 0);
});

test('so miniaturas conhecidas sao baixadas, sem seguir desvio, e no maximo 24', async () => {
  const fotos = [umaFoto(99, { miniatura: 'https://fotos.invalid/x.jpg' }), ...Array.from({ length: 30 }, (_, numero) => umaFoto(numero))];
  const juiz = umJuiz();
  await juiz.escolher(oPedido(fotos));
  assert.deepEqual(juiz.baixadas.map(({ url }) => url), fotos.slice(1, 25).map(foto => foto.miniatura));
  assert.ok(juiz.baixadas.every(({ opcoes }) => opcoes.redirect === 'manual'));
});

const FOTOS_SEM_LICENCA_QUE_SERVE = {
  'de licenca nao comercial': { licenca: 'CC BY-NC 2.0', paginaDaLicenca: 'https://creativecommons.org/licenses/by-nc/2.0/' },
  'sem licenca': { licenca: undefined, paginaDaLicenca: undefined },
  'sem autor': { autor: '' },
};

for (const [caso, extras] of Object.entries(FOTOS_SEM_LICENCA_QUE_SERVE)) {
  test(`a foto ${caso} nao e baixada nem julgada`, async () => {
    const juiz = umJuiz({ resposta: comEscolha('0') });
    assert.deepEqual(await juiz.escolher(oPedido([umaFoto(0, extras), umaFoto(1)])), { foto: umaFoto(1), nanos: CUSTO_COBRADO });
    assert.deepEqual(juiz.baixadas.map(({ url }) => url), [umaFoto(1).miniatura]);
  });
}

test('a reserva cobre o pior caso: cada byte escrito, cada foto no maximo e a saida inteira', async () => {
  const pedido = oPedido(Array.from({ length: 24 }, (_, numero) => umaFoto(numero, { titulo: 'д'.repeat(500) })));
  const juiz = umJuiz();
  await juiz.escolher(pedido);
  const { messages } = juiz.julgamentos[0].corpo;
  const escrito = [messages[0].content, ...messages[1].content.filter(parte => parte.type === 'text').map(parte => parte.text)].join('');
  const piso = ((Buffer.byteLength(escrito) + (24 * 2562)) * 200) + (400 * 470);
  const reserva = custoMaximoDoJuizo(pedido);
  assert.ok(reserva >= piso, `${reserva} >= ${piso}`);
  assert.ok(reserva < 25_000_000, `${reserva}`);
  assert.ok(custoMaximoDoJuizo(oPedido()) < reserva);
});
