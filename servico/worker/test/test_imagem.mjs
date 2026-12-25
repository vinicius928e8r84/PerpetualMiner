import assert from 'node:assert/strict';
import test from 'node:test';
import { CUSTO_DA_IMAGEM } from '../src/fal.mjs';
import { cartao, comEspera, imagemPronta, NANOS_DO_USO, responder, semResposta, textoPronto, umPedido, umServico, USO } from './falsos.mjs';

const umaImagem = (numero = 1, extras = {}) => ({ cartao: cartao(numero), cena: 'A tired woman closes a drawer.', ...extras });
const pedirImagem = (servico, corpo = umaImagem(), opcoes = {}) => servico.pedir(corpo, { caminho: '/cartoes/imagem', ...opcoes });
const erroDe = saida => [saida.status, saida.corpo.erro];

async function comTexto(opcoes) {
  const servico = umServico(opcoes);
  await servico.pedir(umPedido());
  return servico;
}

test('a fal nunca recebe o pedido sem Store-IO 0 e sync_mode', async () => {
  const servico = await comTexto();
  const saida = await pedirImagem(servico);
  assert.deepEqual([saida.status, saida.corpo], [200, { imagem: 'data:image/jpeg;base64,AAAA' }]);
  const [{ url, cabecalhos, corpo }] = servico.fal.chamadas;
  assert.equal(url, 'https://fal.run/fal-ai/flux-2/klein/9b');
  assert.equal(cabecalhos['X-Fal-Store-IO'], '0');
  assert.equal(corpo.sync_mode, true);
  assert.equal(corpo.enable_safety_checker, true);
  assert.equal(corpo.num_images, 1);
  assert.equal(corpo.image_size, 'square');
});

test('a fal recebe so a cena, nunca a Frase, o Termo ou o Contexto', async () => {
  const servico = await comTexto();
  await pedirImagem(servico);
  const enviado = JSON.stringify(servico.fal.chamadas[0]);
  assert.ok(enviado.includes('A tired woman closes a drawer.'));
  for (const privado of [umPedido().frase, umPedido().termo, umPedido().contexto]) assert.ok(!enviado.includes(privado), privado);
});

test('o pedido leva o estilo de foto antes da cena', async () => {
  const servico = await comTexto();
  await pedirImagem(servico);
  const { prompt } = servico.fal.chamadas[0].corpo;
  assert.match(prompt, /^Candid photograph, natural light, close view, simple uncluttered background\. A tired woman closes a drawer\. The picture is completely wordless:/);
});

for (const campo of ['frase', 'termo', 'contexto', 'prompt', 'sync_mode']) {
  test(`o pedido de imagem com ${campo} e recusado sem chamar a fal`, async () => {
    const servico = await comTexto();
    assert.deepEqual(erroDe(await pedirImagem(servico, umaImagem(1, { [campo]: 'x' }))), [400, 'pedido_invalido']);
    assert.equal(servico.fal.chamadas.length, 0);
  });
}

test('sem o texto entregue nao sai imagem', async () => {
  const servico = umServico({ respostas: semResposta });
  assert.deepEqual(erroDe(await pedirImagem(servico)), [409, 'cartao_sem_texto']);
  await servico.pedir(umPedido());
  assert.deepEqual(erroDe(await pedirImagem(servico)), [409, 'cartao_sem_texto']);
  assert.equal(servico.fal.chamadas.length, 0);
});

test('o Cartao de outra pessoa nao serve para pedir imagem', async () => {
  const servico = await comTexto();
  assert.deepEqual(erroDe(await pedirImagem(servico, umaImagem(), { quem: 'bia' })), [409, 'cartao_sem_texto']);
});

test('a imagem soma o dinheiro, sem contar outro Cartao nem tentativa', async () => {
  const servico = await comTexto();
  await pedirImagem(servico);
  assert.deepEqual(servico.gastoPorDia(), [NANOS_DO_USO + CUSTO_DA_IMAGEM]);
  assert.deepEqual(servico.pessoas(), [{ cartoes: 1, tentativas: 1 }]);
});

test('o mesmo Cartao tem no maximo 3 pedidos de imagem, e a cena pode mudar entre eles', async () => {
  const servico = await comTexto();
  assert.equal((await pedirImagem(servico)).status, 200);
  assert.equal((await pedirImagem(servico, umaImagem(1, { cena: 'Another scene.' }))).status, 200);
  assert.equal((await pedirImagem(servico, umaImagem(1, { cena: 'A third scene.' }))).status, 200);
  assert.deepEqual(erroDe(await pedirImagem(servico)), [429, 'pedidos_do_cartao_acabaram']);
  assert.equal(servico.fal.chamadas.length, 3);
});

test('dois pedidos da mesma imagem ao mesmo tempo: so um chama a fal', async () => {
  const espera = comEspera(imagemPronta());
  const servico = await comTexto({ respostasDaFal: espera.responder });
  const pedidos = [pedirImagem(servico), pedirImagem(servico)];
  assert.equal((await Promise.race(pedidos)).status, 409);
  espera.soltar();
  assert.deepEqual((await Promise.all(pedidos)).map(saida => saida.status).sort(), [200, 409]);
  assert.equal(servico.fal.chamadas.length, 1);
});

const RUINS = {
  'com endereco publico em vez dos bytes': [imagemPronta('https://v3.fal.media/x.jpg'), 'imagem_nao_saiu', CUSTO_DA_IMAGEM],
  'marcada pelo filtro de seguranca': [imagemPronta('data:image/jpeg;base64,AAAA', true), 'imagem_nao_saiu', CUSTO_DA_IMAGEM],
  'sem imagem nenhuma': [responder({}), 'imagem_nao_saiu', CUSTO_DA_IMAGEM],
  'recusada antes de gerar': [responder({ detail: 'x' }, 422), 'imagem_nao_saiu', 0],
  'sem vaga': [responder({}, 429), 'fornecedor_fora', 0],
  'com erro 500, sem saber se cobrou': [responder({}, 500), 'fornecedor_fora', CUSTO_DA_IMAGEM],
  'sem resposta': [semResposta, 'fornecedor_fora', CUSTO_DA_IMAGEM],
};

for (const [caso, [resposta, erro, fica]] of Object.entries(RUINS)) {
  test(`imagem ${caso}: nao e entregue, e a conta fica certa`, async () => {
    const servico = await comTexto({ respostasDaFal: resposta });
    const saida = await pedirImagem(servico);
    assert.deepEqual([...erroDe(saida), saida.corpo.imagem], [503, erro, undefined]);
    assert.deepEqual(servico.gastoPorDia(), [NANOS_DO_USO + fica]);
  });
}

test('o teto em dolares da pessoa e o do servico valem para a imagem', async () => {
  const textoCaro = () => textoPronto('ok', { ...USO, output_tokens: 3000 });
  const daPessoa = await comTexto({ respostas: textoCaro(), env: { PLANOS: JSON.stringify({ teste: { cartoes: 5, tentativas: 15, pago: false, dolares: 0.003 } }) } });
  assert.deepEqual(erroDe(await pedirImagem(daPessoa)), [429, 'dia_da_pessoa_acabou']);
  const doServico = await comTexto({ respostas: textoCaro(), env: { TETO_DO_TESTE_EM_DOLARES: '0.003' } });
  assert.deepEqual(erroDe(await pedirImagem(doServico)), [503, 'servico_cheio']);
  assert.equal(daPessoa.fal.chamadas.length + doServico.fal.chamadas.length, 0);
});

test('sem a chave da fal so a imagem fica desligada', async () => {
  const servico = await comTexto({ env: { FAL_CHAVE: undefined } });
  assert.deepEqual(servico.gastoPorDia(), [NANOS_DO_USO]);
  assert.deepEqual(erroDe(await pedirImagem(servico)), [503, 'desligado']);
});
