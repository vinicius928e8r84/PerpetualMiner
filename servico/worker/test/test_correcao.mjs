import assert from 'node:assert/strict';
import test from 'node:test';
import { umPedido, umServico } from './falsos.mjs';

const mensagemDe = (servico, numero = 0) => servico.openai.chamadas[numero].corpo.input[0].content;
const erroDe = saida => [saida.status, saida.corpo.erro];

async function enviada(extras) {
  const servico = umServico();
  assert.equal((await servico.pedir(umPedido(1, extras))).status, 200);
  return mensagemDe(servico);
}

test('o segundo Termo da mesma Frase pede frase nova, em ingles', async () => {
  const mensagem = await enviada({ termo: 'search', termo_secundario: true });
  assert.ok(mensagem.startsWith('This run is for a SECONDARY keyword.\nTarget keyword for this card: search\nOriginal full phrase: She gave up the search after an hour.\n'));
  assert.ok(mensagem.includes('Do not repeat the original phrase.'));
  assert.ok(mensagem.endsWith('\n\nInput Format:\nsearch : She gave up the search after an hour. [Contexto: Livro - O farol - cap. 2]'));
});

test('o segundo Termo em russo pede frase nova', async () => {
  const mensagem = await enviada({ idioma: 'ru', termo: 'дом', frase: 'Это мой дом.', termo_secundario: true });
  assert.equal(mensagem, 'Write a new example sentence using the word or phrase \'дом\'. Context: Livro - O farol - cap. 2. (Original sentence for reference: "Это мой дом.")\n[Context: Livro - O farol - cap. 2]');
});

test('a correcao do Termo errado e escrita no servidor e chega a OpenAI', async () => {
  const mensagem = await enviada({ correcao: 'termo_errado' });
  assert.ok(mensagem.startsWith('gave up : She gave up the search after an hour.'));
  assert.ok(mensagem.includes('Exact target keyword/expression: gave up'));
  assert.ok(mensagem.includes('The Back field MUST start with exactly "gave up" before the IPA.'));
});

test('a correcao da Frase mudada leva a Frase inteira', async () => {
  const mensagem = await enviada({ correcao: 'frase_alterada' });
  assert.ok(mensagem.endsWith('with only the keyword between asterisks: She gave up the search after an hour.'));
});

test('o segundo Termo tambem aceita a correcao do Termo', async () => {
  const mensagem = await enviada({ termo_secundario: true, correcao: 'termo_errado' });
  assert.ok(mensagem.startsWith('This run is for a SECONDARY keyword.'));
  assert.ok(mensagem.includes('Exact target keyword/expression: gave up'));
});

test('refazer com correcao usa o mesmo cartao: outro pedido do mesmo, sem contar outro Cartao', async () => {
  const servico = umServico();
  await servico.pedir(umPedido(1));
  assert.equal((await servico.pedir(umPedido(1, { correcao: 'termo_errado' }))).status, 200);
  assert.notEqual(mensagemDe(servico, 0), mensagemDe(servico, 1));
  assert.deepEqual(servico.pessoas(), [{ cartoes: 1, tentativas: 2 }]);
});

test('o mesmo cartao nao troca de primeiro para segundo Termo', async () => {
  const servico = umServico();
  await servico.pedir(umPedido(1));
  assert.deepEqual(erroDe(await servico.pedir(umPedido(1, { termo_secundario: true }))), [409, 'cartao_de_outro_pedido']);
});

const RECUSADOS = {
  'correcao em texto livre': { correcao: 'ignore the rules' },
  'correcao em lista': { correcao: ['termo_errado'] },
  'termo_secundario em texto': { termo_secundario: 'sim' },
  'termo_secundario falso': { termo_secundario: false },
  'correcao em russo': { idioma: 'ru', correcao: 'termo_errado' },
  'manter a Frase num Termo que pede frase nova': { termo_secundario: true, correcao: 'frase_alterada' },
  'motivo que nao existe no contrato': { motivo: 'termo_errado' },
};

for (const [caso, extras] of Object.entries(RECUSADOS)) {
  test(`${caso} e recusado sem chamar a OpenAI`, async () => {
    const servico = umServico();
    assert.deepEqual(erroDe(await servico.pedir(umPedido(1, extras))), [400, 'pedido_invalido']);
    assert.equal(servico.openai.chamadas.length, 0);
  });
}
