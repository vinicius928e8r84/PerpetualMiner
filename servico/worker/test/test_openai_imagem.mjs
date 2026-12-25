import assert from 'node:assert/strict';
import test from 'node:test';
import { criarAImagemDaOpenAI } from '../src/openai-imagem.mjs';
import { responder, semResposta, umPedido } from './falsos.mjs';

const CENA = 'A tired woman closes a drawer.';
const ESTILO = 'Candid photograph, natural light, close view, simple uncluttered background.';
const SEM_TEXTO = 'The picture is completely wordless: no text, no letters, no words, no numbers, no signs, no labels, no captions, no speech bubbles, no logos, no watermark. Every surface is blank and unmarked.';
const USO_DA_IMAGEM = { input_tokens: 60, input_tokens_details: { text_tokens: 50, image_tokens: 10 }, output_tokens: 200, total_tokens: 260 };
const NANOS_DA_IMAGEM = (50 * 5000) + (10 * 8000) + (200 * 30_000);
const PRONTA = { data: [{ b64_json: 'AAAA' }], usage: USO_DA_IMAGEM };

function umaImagemDaOpenAI(resposta = responder(PRONTA)) {
  const chamadas = [];
  const buscar = (url, opcoes) => {
    chamadas.push({ url, opcoes });
    return resposta(url, opcoes);
  };
  return { chamadas, ...criarAImagemDaOpenAI({ buscar, chave: 'chave-de-mentira', prazoEmMs: 20 }) };
}

test('o pedido inteiro leva o estilo de foto, a cena, os ajustes fixos com quality low e mais nada', async () => {
  const { frase, termo, contexto } = umPedido();
  const openai = umaImagemDaOpenAI();
  await openai.pedirAImagem(CENA, { frase, termo, contexto });
  assert.equal(openai.chamadas.length, 1);
  const [{ url, opcoes: { signal, body, ...resto } }] = openai.chamadas;
  assert.equal(url, 'https://api.openai.com/v1/images/generations');
  assert.ok(signal instanceof AbortSignal);
  assert.deepEqual(resto, { method: 'POST', headers: { Authorization: 'Bearer chave-de-mentira', 'Content-Type': 'application/json' } });
  assert.deepEqual(JSON.parse(body), {
    model: 'gpt-image-2.5-flare',
    prompt: `${ESTILO} ${CENA} ${SEM_TEXTO}`,
    n: 1,
    size: '1024x1024',
    quality: 'low',
    output_format: 'jpeg',
  });
});

test('a imagem pronta sai em bytes, com o custo do uso real', async () => {
  assert.deepEqual(await umaImagemDaOpenAI().pedirAImagem(CENA), { imagem: 'data:image/jpeg;base64,AAAA', nanos: NANOS_DA_IMAGEM });
});

const USOS_QUE_NAO_DAO_PARA_LER = {
  'sem uso': undefined,
  'com uso nulo': null,
  'sem os tokens de saida': { ...USO_DA_IMAGEM, output_tokens: undefined },
  'com a saida em texto': { ...USO_DA_IMAGEM, output_tokens: '200' },
  'com a saida negativa': { ...USO_DA_IMAGEM, output_tokens: -1 },
  'sem o detalhe da entrada': { ...USO_DA_IMAGEM, input_tokens_details: undefined },
  'com o detalhe da entrada pela metade': { ...USO_DA_IMAGEM, input_tokens_details: { text_tokens: 50 } },
};

for (const [caso, usage] of Object.entries(USOS_QUE_NAO_DAO_PARA_LER)) {
  test(`imagem pronta ${caso}: e entregue com um pedido so, e o custo desconhecido e null`, async () => {
    const openai = umaImagemDaOpenAI(responder({ ...PRONTA, usage }));
    assert.deepEqual(await openai.pedirAImagem(CENA), { imagem: 'data:image/jpeg;base64,AAAA', nanos: null });
    assert.equal(openai.chamadas.length, 1);
  });
}

const bloqueio = etapa => ({ error: { code: 'moderation_blocked', ...(etapa && { moderation_details: { moderation_stage: etapa } }) } });
const ERRO = { error: { code: 'x', message: 'x' } };
const ilegivel = status => async () => new Response('<html>', { status });

const FALHAS = {
  'pronta sem imagem': [responder({ data: [], usage: USO_DA_IMAGEM }), 'imagem_nao_saiu', NANOS_DA_IMAGEM],
  'pronta com a imagem vazia': [responder({ data: [{ b64_json: '' }], usage: USO_DA_IMAGEM }), 'imagem_nao_saiu', NANOS_DA_IMAGEM],
  'pronta com endereco publico em vez dos bytes': [responder({ data: [{ url: 'https://exemplo.invalid/x.jpg' }], usage: USO_DA_IMAGEM }), 'imagem_nao_saiu', NANOS_DA_IMAGEM],
  'pronta sem imagem e sem uso': [responder({}), 'imagem_nao_saiu', null],
  'pedido recusado (400)': [responder(ERRO, 400), 'imagem_nao_saiu', 0],
  'chave recusada (401)': [responder(ERRO, 401), 'imagem_nao_saiu', 0],
  'conta sem acesso (403)': [responder(ERRO, 403), 'imagem_nao_saiu', 0],
  'modelo que nao existe (404)': [responder(ERRO, 404), 'imagem_nao_saiu', 0],
  'sem vaga (429)': [responder(ERRO, 429), 'fornecedor_fora', 0],
  'cena bloqueada antes de gerar': [responder(bloqueio('input'), 400), 'imagem_nao_saiu', 0],
  'imagem bloqueada depois de gerar': [responder(bloqueio('output'), 400), 'imagem_nao_saiu', null],
  'bloqueio sem dizer a etapa': [responder(bloqueio(), 400), 'imagem_nao_saiu', null],
  'recusa sem dizer o erro': [responder({}, 400), 'fornecedor_fora', null],
  'erro 408': [responder(ERRO, 408), 'fornecedor_fora', null],
  'erro 500': [responder(ERRO, 500), 'fornecedor_fora', null],
  'recusa que nao da para ler': [ilegivel(400), 'fornecedor_fora', null],
  'resposta que nao da para ler': [ilegivel(200), 'fornecedor_fora', null],
  'rede caida': [async () => { throw new TypeError('fetch failed'); }, 'fornecedor_fora', null],
};

for (const [caso, [resposta, falha, nanos]] of Object.entries(FALHAS)) {
  test(`${caso}: ${falha}, custo ${nanos}, um pedido so`, async () => {
    const openai = umaImagemDaOpenAI(resposta);
    assert.deepEqual(await openai.pedirAImagem(CENA), { falha, nanos });
    assert.equal(openai.chamadas.length, 1);
  });
}

const cortadaNoMeio = async (url, { signal }) => new Response(new ReadableStream({
  start(controle) { signal.addEventListener('abort', () => controle.error(signal.reason)); },
}));

for (const [caso, resposta] of Object.entries({ 'antes da resposta': semResposta, 'no meio da resposta': cortadaNoMeio })) {
  test(`tempo esgotado ${caso}: o pedido e cortado no prazo, sem outro no lugar, e o custo e null`, { timeout: 2000 }, async () => {
    const openai = umaImagemDaOpenAI(resposta);
    assert.deepEqual(await openai.pedirAImagem(CENA), { falha: 'fornecedor_fora', nanos: null });
    assert.equal(openai.chamadas.length, 1);
    assert.equal(openai.chamadas[0].opcoes.signal.reason?.name, 'TimeoutError');
  });
}
