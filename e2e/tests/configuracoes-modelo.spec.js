'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinalEm } = require('../estado-final');
const { INGLESAS, SACK, marcarEEnviar, enviosCriados } = require('../apoio-do-envio');

const card = page => page.locator('#cfg-ia');
const avancado = page => card(page).locator('details.ia-avancado');
const seletor = page => card(page).getByRole('combobox', { name: 'Modelo dos cartões' });
const aviso = page => card(page).getByRole('status').filter({ hasText: 'sai do ar em' });
const linhaVerde = page => card(page).getByText(/saiu do ar\. O Envio passou para o Automático\./);
const opcoes = page => seletor(page).locator('option').allTextContents();

const ESCOLHIDO = 'gpt-4.1-mini escolhido, sem data de saída';
const ESCOLHIDO_NO_PLANO = 'gpt-6-luna escolhido, sem data de saída';

const NA_CONEXAO = 'o modelo dos cartões na Conexão';
const guardado = fakes => () => fakes.anki.modelo.guardado();
const AUTOMATICO = { escolha: 'automatico', trocou: null };

async function abrirIA(page, extensao, { abrir = true } = {}) {
  await page.goto(extensao.url('painel.html#configuracoes/ia'));
  await expect(page.locator('.shell-ponto')).toHaveAttribute('data-estado', 'ligada');
  if (abrir) await avancado(page).locator('summary').click();
}

async function comAChave(extensao, fakes) {
  fakes.anki.guardarChaveNaConexao('9f3a');
  await extensao.gravarStorage({ pm_chave_openai: { ultimos4: '9f3a' } });
}

async function abrirIAComOModelo(page, extensao, fakes, cenario) {
  await comAChave(extensao, fakes);
  fakes.anki.modelo.definir(cenario);
  await abrirIA(page, extensao, { abrir: false });
}

async function abrirIAComOAvisoDaSaida(page, extensao, fakes, relogioParado) {
  await relogioParado({ em: new Date('2026-11-01T12:00:00') });
  await abrirIAComOModelo(page, extensao, fakes, 'gpt-4.1-mini sai em 20/11');
}

test('sem chave e sem login, o card não oferece escolher o modelo', async ({ page, extensao, fakes }) => {
  await abrirIA(page, extensao, { abrir: false });
  await expect(card(page).getByRole('region', { name: 'Chave da OpenAI' })).toBeVisible();
  await expect(avancado(page)).toHaveCount(0);

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), AUTOMATICO);
});

test('com a chave e no Automático, o card não oferece escolher o modelo: a pessoa comum não vê o Avançado', async ({ page, extensao, fakes }) => {
  await comAChave(extensao, fakes);
  await abrirIA(page, extensao, { abrir: false });
  await expect(card(page).getByRole('region', { name: 'Chave da OpenAI' })).toBeVisible();
  await expect(avancado(page)).toHaveCount(0);
  await expect(seletor(page)).toHaveCount(0);
  await expect(card(page)).not.toContainText('Modelo dos cartões');

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), AUTOMATICO);
});

test('quem já tinha escolhido um modelo com a chave vê o Avançado fechado, só com modelos de texto que veem foto, e diz que a chave paga', async ({ page, extensao, fakes }) => {
  await abrirIAComOModelo(page, extensao, fakes, ESCOLHIDO);
  await expect(avancado(page)).not.toHaveAttribute('open', '');
  await avancado(page).locator('summary').click();

  await expect(avancado(page)).toContainText('Avançado');
  await expect(seletor(page)).toHaveValue('gpt-4.1-mini');
  expect(await opcoes(page)).toEqual(['Automático', 'gpt-4o', 'gpt-4.1', 'gpt-4.1-mini']);
  await expect(avancado(page)).toContainText('Pago pela sua chave');
  await expect(avancado(page)).not.toContainText('Usando o plano do ChatGPT');
  await expect(aviso(page)).toHaveCount(0);
  await expect(linhaVerde(page)).toHaveCount(0);

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), { escolha: 'gpt-4.1-mini', trocou: null });
});

test('com o login do ChatGPT, a lista é a do plano e a linha de baixo diz Usando o plano do ChatGPT · Gerenciar uso', async ({ page, extensao, fakes }) => {
  fakes.anki.chatgpt.definir('conectada');
  fakes.anki.modelo.definir(ESCOLHIDO_NO_PLANO);
  await extensao.gravarStorage({ pm_plano_do_chatgpt_avisado: true });
  await abrirIA(page, extensao);

  await expect(seletor(page)).toHaveValue('gpt-6-luna');
  expect(await opcoes(page)).toEqual(['Automático', 'gpt-6-luna', 'gpt-6-sol']);
  await expect(avancado(page)).toContainText('Usando o plano do ChatGPT');
  await expect(avancado(page).getByRole('link', { name: 'Gerenciar uso' })).toHaveAttribute('href', 'https://chatgpt.com/settings/usage');
  await expect(avancado(page)).not.toContainText('Pago pela sua chave');

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), { escolha: 'gpt-6-luna', trocou: null });
});

test('com o login do ChatGPT e no Automático, o card também não oferece escolher o modelo', async ({ page, extensao, fakes }) => {
  fakes.anki.chatgpt.definir('conectada');
  await extensao.gravarStorage({ pm_plano_do_chatgpt_avisado: true });
  await abrirIA(page, extensao, { abrir: false });
  await expect(avancado(page)).toHaveCount(0);

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), AUTOMATICO);
});

test('quem tinha escolhido um modelo troca por outro, fica guardado na Conexão e continua escolhido ao reabrir', async ({ page, extensao, fakes }) => {
  await comAChave(extensao, fakes);
  fakes.anki.modelo.definir(ESCOLHIDO);
  await abrirIA(page, extensao);

  await seletor(page).selectOption('gpt-4o');
  await expect(seletor(page)).toHaveValue('gpt-4o');
  await estadoFinalEm(NA_CONEXAO, guardado(fakes), { escolha: 'gpt-4o', trocou: null });

  await page.reload();
  await avancado(page).locator('summary').click();
  await expect(seletor(page)).toHaveValue('gpt-4o');
  await estadoFinalEm(`${NA_CONEXAO} depois de reabrir`, guardado(fakes), { escolha: 'gpt-4o', trocou: null });
});

test('voltar ao Automático guarda a escolha e o Avançado some, como para quem nunca escolheu', async ({ page, extensao, fakes }) => {
  await comAChave(extensao, fakes);
  fakes.anki.modelo.definir(ESCOLHIDO);
  await abrirIA(page, extensao);

  await seletor(page).selectOption('automatico');
  await expect(avancado(page)).toHaveCount(0);
  await estadoFinalEm(NA_CONEXAO, guardado(fakes), AUTOMATICO);

  await page.reload();
  await expect(card(page).getByRole('region', { name: 'Chave da OpenAI' })).toBeVisible();
  await expect(avancado(page)).toHaveCount(0);
});

test('antes da saída, o aviso âmbar diz a data, com Trocar agora e Escolher outro', async ({ page, extensao, fakes, relogioParado }) => {
  await abrirIAComOAvisoDaSaida(page, extensao, fakes, relogioParado);

  await expect(avancado(page)).toHaveAttribute('open', '');
  await expect(aviso(page)).toContainText('gpt-4.1-mini sai do ar em 20 de novembro. No dia, o Envio passa sozinho para o Automático.');
  await expect(aviso(page).getByRole('button', { name: 'Trocar agora' })).toBeVisible();
  await expect(aviso(page).getByRole('button', { name: 'Escolher outro' })).toBeVisible();
  await expect(seletor(page)).toHaveValue('gpt-4.1-mini');
  await expect(linhaVerde(page)).toHaveCount(0);

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), { escolha: 'gpt-4.1-mini', trocou: null });
});

test('Trocar agora passa para o Automático e o aviso some', async ({ page, extensao, fakes, relogioParado }) => {
  await abrirIAComOAvisoDaSaida(page, extensao, fakes, relogioParado);

  await aviso(page).getByRole('button', { name: 'Trocar agora' }).click();
  await expect(aviso(page)).toHaveCount(0);
  await expect(avancado(page)).toHaveCount(0);

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), AUTOMATICO);
});

test('Escolher outro leva ao seletor, e escolher um modelo tira o aviso', async ({ page, extensao, fakes, relogioParado }) => {
  await abrirIAComOAvisoDaSaida(page, extensao, fakes, relogioParado);

  await aviso(page).getByRole('button', { name: 'Escolher outro' }).click();
  await expect(seletor(page)).toBeFocused();
  await seletor(page).selectOption('gpt-4o');
  await expect(aviso(page)).toHaveCount(0);

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), { escolha: 'gpt-4o', trocou: null });
});

test('o card se redesenha com o foco no seletor: o foco continua no seletor', async ({ page, extensao, fakes, relogioParado }) => {
  await abrirIAComOAvisoDaSaida(page, extensao, fakes, relogioParado);
  await aviso(page).getByRole('button', { name: 'Escolher outro' }).click();
  await expect(seletor(page)).toBeFocused();

  await extensao.gravarStorage({ pm_chave_openai: { ultimos4: '1d2e' } });
  await expect(card(page).locator('#cfg-ia-resumo')).toContainText('1d2e');
  await expect(seletor(page)).toBeFocused();

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), { escolha: 'gpt-4.1-mini', trocou: null });
});

for (const [cenario, de] of [['gpt-4.1-mini sai em 20/11', 'gpt-4.1-mini'], ['gpt-4.1 sumiu da conta', 'gpt-4.1']]) {
  test(`${de}: no dia da saída (ou quando some da conta) o Envio passa sozinho para o Automático, não para, e a linha verde conta o que trocou`, async ({ page, extensao, fakes, relogioParado }) => {
    await relogioParado({ em: new Date('2026-11-20T12:00:00') });
    await comAChave(extensao, fakes);
    fakes.anki.modelo.definir(cenario);
    fakes.anki.modelo.passarOTempoAte('2026-11-20');
    await extensao.gravarStorage({ frases: INGLESAS });
    await page.goto(extensao.url('painel.html#frases'));
    await marcarEEnviar(page, [SACK.texto]);

    const [job] = await enviosCriados(fakes, 1);
    expect(job.state.status).not.toBe('failed');
    await abrirIA(page, extensao, { abrir: false });
    await expect(linhaVerde(page)).toContainText(`O ${de} saiu do ar. O Envio passou para o Automático.`);
    await expect(aviso(page)).toHaveCount(0);
    await expect(avancado(page)).toHaveAttribute('open', '');
    await expect(seletor(page)).toHaveValue('automatico');

    await estadoFinalEm(NA_CONEXAO, guardado(fakes), { escolha: 'automatico', trocou: { de } });
  });
}

test('a troca de quem paga tem a sua linha verde: não diz que o modelo saiu do ar', async ({ page, extensao, fakes }) => {
  await abrirIAComOModelo(page, extensao, fakes, 'gpt-6-sol ficou sem lugar na troca de pagador');

  await expect(card(page).getByText('A forma de pagar mudou e a nova não tem o gpt-6-sol. O Envio passou para o Automático.')).toBeVisible();
  await expect(linhaVerde(page)).toHaveCount(0);
  await expect(avancado(page)).toHaveAttribute('open', '');

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), { escolha: 'automatico', trocou: { de: 'gpt-6-sol', porque: 'pagador' } });
});

test('escolher outro modelo depois da troca apaga a linha verde', async ({ page, extensao, fakes }) => {
  await abrirIAComOModelo(page, extensao, fakes, 'gpt-4.1 sumiu da conta');
  await expect(linhaVerde(page)).toBeVisible();

  await seletor(page).selectOption('gpt-4o');
  await expect(linhaVerde(page)).toHaveCount(0);

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), { escolha: 'gpt-4o', trocou: null });
});

test('com a OpenAI fora do ar, a pessoa no Automático não vê o Avançado: nada se afirma da lista', async ({ page, extensao, fakes }) => {
  await comAChave(extensao, fakes);
  fakes.anki.responderOpenAI('fora_do_ar');
  await abrirIA(page, extensao, { abrir: false });
  await expect(card(page).getByRole('region', { name: 'Chave da OpenAI' })).toBeVisible();

  await expect(avancado(page)).toHaveCount(0);
  await expect(card(page)).not.toContainText('Pago pela sua chave');

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), AUTOMATICO);
});

test('com uma Conexão antiga, sem as rotas do modelo, o card não mostra o Avançado', async ({ page, extensao, fakes }) => {
  await comAChave(extensao, fakes);
  for (const rota of ['/ia/modelo/estado', '/ia/modelo/escolher']) fakes.anki.responder('POST', rota, () => ({ status: 404, json: { error: 'not_found' } }));
  await abrirIA(page, extensao, { abrir: false });
  await expect(card(page).getByRole('region', { name: 'Chave da OpenAI' })).toBeVisible();
  await expect(avancado(page)).toHaveCount(0);

  await estadoFinalEm(NA_CONEXAO, guardado(fakes), AUTOMATICO);
});
