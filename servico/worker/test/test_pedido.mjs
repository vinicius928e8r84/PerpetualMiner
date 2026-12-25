import assert from 'node:assert/strict';
import test from 'node:test';
import { AMBIENTE, INSTRUCOES, umPedido, umServico } from './falsos.mjs';

const recusado = (saida, status, erro) => {
  assert.equal(saida.status, status, JSON.stringify(saida.corpo));
  assert.equal(saida.corpo.erro, erro);
};

test('um Cartao em ingles volta com o texto e com os Cartoes que restam hoje', async () => {
  const servico = umServico();
  const saida = await servico.pedir(umPedido());
  assert.equal(saida.status, 200);
  assert.deepEqual(saida.corpo, { texto: 'Anki Card\nFront: She *gave up* the search.', restam: 4 });
  assert.equal(saida.cabecalhos.get('cache-control'), 'no-store');
});

test('a OpenAI recebe a instrucao e o modelo do servico, com teto de saida e sem guardar', async () => {
  const servico = umServico();
  await servico.pedir(umPedido());
  const [{ url, cabecalhos, corpo }] = servico.openai.chamadas;
  assert.equal(url, 'https://api.openai.com/v1/responses');
  assert.equal(cabecalhos.Authorization, 'Bearer chave-de-mentira');
  assert.deepEqual(corpo, {
    model: 'gpt-6-luna',
    instructions: INSTRUCOES.en_iniciante,
    input: [{ role: 'user', content: 'gave up : She gave up the search after an hour. [Contexto: Livro - O farol - cap. 2]' }],
    max_output_tokens: 2000,
    reasoning: { effort: 'none' },
    store: false,
  });
});

test('em russo vai a instrucao do russo e a Frase inteira, com o Contexto na linha de baixo', async () => {
  const servico = umServico();
  await servico.pedir(umPedido(1, { idioma: 'ru', frase: 'Я не мальчик!', termo: 'мальчик' }));
  const { corpo } = servico.openai.chamadas[0];
  assert.equal(corpo.instructions, INSTRUCOES.ru_iniciante);
  assert.equal(corpo.input[0].content, 'Я не мальчик!\n[Context: Livro - O farol - cap. 2]');
});

test('sem Contexto a mensagem sai so com o Termo e a Frase, e a quebra de linha da legenda vira espaco', async () => {
  const servico = umServico();
  await servico.pedir(umPedido(1, { contexto: undefined, frase: ' She gave up\nthe search. ' }));
  assert.equal(servico.openai.chamadas[0].corpo.input[0].content, 'gave up : She gave up the search.');
});

const INVALIDOS = {
  'campo desconhecido': { modelo: 'gpt-caro' },
  'instrucao no pedido': { instrucao: 'faca outra coisa' },
  'Frase grande demais': { frase: 'a'.repeat(501) },
  'Frase so com espacos': { frase: ' \n ' },
  'Termo com o separador de Cartoes': { termo: 'gave | up' },
  'Termo que nao e texto': { termo: 7 },
  'cartao que nao e um identificador': { cartao: 'She gave up' },
  'Idioma ainda nao aceito': { idioma: 'fr' },
  'nome herdado no Idioma': { idioma: 'constructor' },
  'Nivel ainda nao aceito': { nivel: 'avancado' },
  'explicacao ainda nao aceita': { explicacao: 'en' },
  'Contexto nulo': { contexto: null },
};

for (const [caso, extras] of Object.entries(INVALIDOS)) {
  test(`pedido invalido, ${caso}: recusado sem reservar nada nem chamar a OpenAI`, async () => {
    const servico = umServico();
    recusado(await servico.pedir(umPedido(1, extras)), 400, 'pedido_invalido');
    assert.equal(servico.openai.chamadas.length, 0);
    assert.equal(servico.armazenamento.mapa.size, 0);
  });
}

for (const campo of ['cartao', 'frase', 'termo', 'idioma', 'nivel', 'explicacao']) {
  test(`pedido invalido, falta ${campo}`, async () => {
    const saida = await umServico().pedir(umPedido(1, { [campo]: undefined }));
    recusado(saida, 400, 'pedido_invalido');
    assert.equal(saida.corpo.campo, campo);
  });
}

for (const corpo of ['isto nao e JSON', 'null', '[]', `"${'a'.repeat(9000)}"`]) {
  test(`corpo invalido: ${corpo.slice(0, 20)}`, async () => {
    const servico = umServico();
    recusado(await servico.pedir(corpo), 400, 'pedido_invalido');
    assert.equal(servico.openai.chamadas.length, 0);
  });
}

test('sem credencial: 401, sem ler o pedido nem chamar a OpenAI', async () => {
  const servico = umServico();
  recusado(await servico.pedir('isto nao e JSON', { quem: null }), 401, 'sem_credencial');
  assert.equal(servico.openai.chamadas.length, 0);
});

const DESLIGADO = {
  'sem a chave da OpenAI': { env: { OPENAI_CHAVE: undefined } },
  'sem quem confira a credencial': { conferirCredencial: undefined, semCredencial: true },
  'sem o segredo da pessoa': { env: { SEGREDO_DA_PESSOA: '' } },
  'sem os planos': { env: { PLANOS: undefined } },
  'com os planos quebrados': { env: { PLANOS: '{' } },
  'com um plano sem teto de tentativas': { env: { PLANOS: '{"teste":{"cartoes":5,"pago":false}}' } },
  'com um plano sem dizer se paga': { env: { PLANOS: '{"teste":{"cartoes":5,"tentativas":15}}' } },
  'com o teto em dolares do plano quebrado': { env: { PLANOS: '{"teste":{"cartoes":5,"tentativas":15,"pago":false,"dolares":"muito"}}' } },
  'sem o teto dos pagantes': { env: { TETO_DOS_PAGANTES_EM_DOLARES: undefined } },
  'sem o teto por rede': { env: { TETO_POR_REDE_EM_DOLARES: undefined } },
  'sem o teto do dia': { env: { TETO_DO_TESTE_EM_DOLARES: undefined } },
  'com o teto do dia quebrado': { env: { TETO_DO_TESTE_EM_DOLARES: 'muito' } },
};

for (const [caso, { semCredencial, ...opcoes }] of Object.entries(DESLIGADO)) {
  test(`${caso}, o servico diz que esta desligado e nao chama ninguem`, async () => {
    const servico = umServico(semCredencial ? { conferirCredencial: null } : opcoes);
    recusado(await servico.pedir(umPedido()), 503, 'desligado');
    assert.equal(servico.openai.chamadas.length, 0);
    assert.equal(servico.armazenamento.mapa.size, 0);
  });
}

test('outro caminho e 404 e outro metodo e 405', async () => {
  const servico = umServico();
  assert.equal((await servico.pedir(umPedido(), { caminho: '/v1/responses' })).status, 404);
  const saida = await servico.pedir(null, { metodo: 'GET' });
  assert.equal(saida.status, 405);
  assert.equal(saida.cabecalhos.get('allow'), 'POST');
});

test('uma credencial com um plano que nao existe nao gasta nada', async () => {
  const servico = umServico();
  assert.equal((await servico.pedir(umPedido(), { quem: 'ana:inventado' })).status, 500);
  assert.equal(servico.openai.chamadas.length, 0);
});

test('nada do que a pessoa escreveu, nem o uid dela, fica guardado', async () => {
  const servico = umServico();
  await servico.pedir(umPedido(), { quem: 'uidDaAna' });
  const guardado = JSON.stringify([...servico.armazenamento.mapa]);
  assert.ok(servico.armazenamento.mapa.size > 0);
  for (const pessoal of ['gave up', 'search', 'farol', 'uidDaAna', AMBIENTE.SEGREDO_DA_PESSOA]) assert.ok(!guardado.includes(pessoal), pessoal);
});
