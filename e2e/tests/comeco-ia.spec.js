'use strict';

const path = require('path');
const { test, expect } = require('../fixtures');
const { estadoFinalEm } = require('../estado-final');
const comeco = require('../apoio-do-comeco-ia');

const tela = page => page.getByRole('region', { name: 'Agora, cartões dos seus vídeos' });
const botao = (page, nome) => tela(page).getByRole('button', { name: nome, exact: true });
const faixa = page => tela(page).getByRole('alert');
const campo = page => tela(page).getByRole('textbox', { name: 'Chave da OpenAI' }).or(tela(page).getByLabel('Chave da OpenAI', { exact: true }));
const botoesDaFaixa = page => faixa(page).getByRole('button').filter({ hasNotText: 'Reportar' });
const textoDaFaixa = page => faixa(page).locator('.veio-aviso__texto');

const CHAVE = 'sk-proj-segredo-que-nao-pode-vazar-9f3a';

const guardado = async (fakes, extensao) => ({
  login: fakes.anki.chatgpt.situacao(),
  chave: fakes.anki.chaveNaConexao(),
  final: (await extensao.lerStorage('pm_chave_openai')).pm_chave_openai?.ultimos4 || '',
});
const NADA = { login: 'desconectada', chave: null, final: '' };

const loginComo = (fakes, campos) => fakes.anki.responder('POST', '/ia/chatgpt/estado', () => ({
  json: { conectada: false, falha: null, acabou: null, entrando: false, ...campos },
}));

async function colarAChave(page, chave = CHAVE) {
  await botao(page, 'Tenho uma chave da OpenAI').click();
  await campo(page).fill(chave);
  await botao(page, 'Conferir e salvar').click();
}

async function capturar(page, nome) {
  if (process.env.PM_CAPTURAS) await page.screenshot({ path: path.join(process.env.PM_CAPTURAS, nome) });
}

test('carregar os arquivos não muda a tela, não pede nada à Conexão e não guarda nada', async ({ page, extensao, fakes }) => {
  await comeco.prepararPagina(page, extensao);
  const pedidos = () => fakes.anki.requisicoes.filter(r => r.caminho.startsWith('/ia/chatgpt/')).length;
  await expect.poll(pedidos, { message: 'a leitura que o próprio Painel faz' }).toBe(1);
  const antes = { pedidos: pedidos(), corpo: await page.locator('body > *').count() };

  await comeco.injetarOComeco(page, extensao);

  expect({ pedidos: pedidos(), corpo: await page.locator('body > *').count() }).toEqual(antes);
  await expect(page.locator('.comeco-ia')).toHaveCount(0);
  await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), NADA);
});

test('sem nada ligado: título, preço, as três saídas, e Seguir sem pagar só avisa quem montou', async ({ page, extensao, fakes }) => {
  await comeco.abrirOComeco(page, extensao);

  await expect(tela(page)).toContainText('O ChatGPT escreve cada cartão. Você entra uma vez.');
  await expect(tela(page)).toContainText('Precisa do ChatGPT pago (Plus: US$ 20 por mês, para a OpenAI). O grátis não serve. Nós não cobramos nada.');
  await expect(tela(page)).toContainText('Continue com os cartões prontos e guarde as frases dos seus vídeos.');
  await expect(botao(page, 'Continuar com o ChatGPT')).toBeVisible();
  await expect(campo(page)).toBeHidden();
  await expect(faixa(page)).toHaveCount(0);
  await capturar(page, '1-inicio-1280.png');

  await botao(page, 'Não pago o ChatGPT').click();

  expect(await comeco.chamadas(page)).toEqual({ ligou: [], seguiu: 1 });
  await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), NADA);
});

test('o login que dá certo abre a aba do ChatGPT e avisa o plano uma vez só, quando a Conexão confirma', async ({ page, context, extensao, fakes }) => {
  await comeco.abrirOComeco(page, extensao);

  const [aba] = await Promise.all([context.waitForEvent('page'), botao(page, 'Continuar com o ChatGPT').click()]);
  await expect(aba.getByRole('heading', { name: 'Pronto por aqui' })).toBeVisible();

  await expect.poll(() => comeco.chamadas(page)).toEqual({ ligou: ['plano'], seguiu: 0 });
  await aba.close();
  await page.bringToFront();
  await expect(faixa(page)).toHaveCount(0);
  expect((await comeco.chamadas(page)).ligou).toEqual(['plano']);
  await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), { ...NADA, login: 'conectada' });
});

test('enquanto entra, a tela confere a cada 2 s; vencida a entrada, diz que não terminou e oferece Continuar', async ({ page, context, extensao, fakes }) => {
  fakes.chatgpt.responderNaAutorizacao('espera');
  await comeco.abrirOComeco(page, extensao);

  await Promise.all([context.waitForEvent('page'), botao(page, 'Continuar com o ChatGPT').click()]);
  await page.bringToFront();
  await expect(botao(page, 'Esperando o ChatGPT…')).toHaveAttribute('aria-disabled', 'true');
  await botao(page, 'Esperando o ChatGPT…').click({ force: true });
  expect(fakes.chatgpt.abertas).toHaveLength(1);

  fakes.chatgpt.espelhar('desconectada');

  await expect(textoDaFaixa(page)).toHaveText('A entrada não terminou.');
  await expect(botoesDaFaixa(page)).toHaveText(['Continuar com o ChatGPT']);
  await expect(botao(page, 'Continuar com o ChatGPT')).toHaveCount(1);
  expect((await comeco.chamadas(page)).ligou).toEqual([]);
  await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), NADA);
});

test('fechar a aba do ChatGPT diz que a entrada não terminou, sem esperar os 10 minutos', async ({ page, context, extensao, fakes }) => {
  fakes.chatgpt.responderNaAutorizacao('espera');
  await comeco.abrirOComeco(page, extensao);
  const [aba] = await Promise.all([context.waitForEvent('page'), botao(page, 'Continuar com o ChatGPT').click()]);
  await expect.poll(() => fakes.chatgpt.abertas.length).toBe(1);

  await aba.close();

  await expect(textoDaFaixa(page)).toHaveText('A entrada não terminou.');
  await expect(botoesDaFaixa(page)).toHaveText(['Continuar com o ChatGPT']);
  await estadoFinalEm('o login do ChatGPT na Conexão', () => fakes.anki.chatgpt.situacao(), 'entrando');

  fakes.chatgpt.espelhar('conectada');
  await expect.poll(async () => (await comeco.chamadas(page)).ligou).toEqual(['plano']);
});

const ERROS_DO_LOGIN = [
  { nome: 'não liberou o plano', campos: { falha: 'chatgpt_plan_not_granted' }, texto: 'Faltou permitir o uso do seu plano.', botoes: ['Entrar de novo'] },
  { nome: 'recusou na tela do ChatGPT', campos: { falha: 'chatgpt_access_denied' }, texto: 'Faltou permitir o uso do seu plano.', botoes: ['Entrar de novo'] },
  { nome: 'primeira recusa sem motivo claro', campos: { falha: 'chatgpt_login_failed' }, texto: 'Não deu para entrar. Se a sua conta é grátis ou Go, ela não serve.', botoes: ['Entrar de novo', 'Usar uma chave'], captura: '2-primeira-recusa-390.png', largura: 390 },
  { nome: 'conta grátis ou Go confirmada', campos: { falha: 'chatgpt_not_eligible' }, texto: 'Essa conta não serve: precisa ser Plus ou Pro.', botoes: ['Usar outra conta', 'Seguir sem ele'], captura: '3-conta-nao-serve-1280.png' },
  { nome: 'login acabou depois', campos: { acabou: 'chatgpt_signed_out' }, texto: 'Sua entrada no ChatGPT acabou. Seus cartões estão guardados.', botoes: ['Entrar de novo'] },
];

for (const erro of ERROS_DO_LOGIN) {
  test(`erro do login, ${erro.nome}: diz o que houve, oferece a saída e não liga nada`, async ({ page, context, extensao, fakes }) => {
    fakes.chatgpt.responderNaAutorizacao('espera');
    loginComo(fakes, erro.campos);
    await comeco.abrirOComeco(page, extensao, { largura: erro.largura });

    await expect(textoDaFaixa(page)).toHaveText(erro.texto);
    await expect(botoesDaFaixa(page)).toHaveText(erro.botoes);
    await faixa(page).getByText('Detalhes').click();
    await expect(faixa(page).locator('pre')).toHaveText(Object.values(erro.campos)[0]);
    if (erro.captura) await capturar(page, erro.captura);
    expect((await comeco.chamadas(page)).ligou).toEqual([]);

    await Promise.all([context.waitForEvent('page'), botoesDaFaixa(page).first().click()]);
    await expect.poll(() => fakes.chatgpt.abertas.length).toBe(1);
    await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), { ...NADA, login: 'entrando' });
  });
}

test('na primeira recusa, Usar uma chave abre o campo com o foco e nada é trocado sozinho', async ({ page, extensao, fakes }) => {
  loginComo(fakes, { falha: 'chatgpt_login_failed' });
  await comeco.abrirOComeco(page, extensao);

  await expect(botao(page, 'Tenho uma chave da OpenAI')).toBeHidden();
  await expect(campo(page)).toBeHidden();
  await botao(page, 'Usar uma chave').click();

  await expect(campo(page)).toBeFocused();
  await expect(tela(page)).toContainText('Sem assinatura: a OpenAI pede um crédito mínimo de US$ 5.');
  await expect(tela(page)).toContainText('A OpenAI deixa a recarga automática ligada por padrão; dá para desligar na compra.');
  expect((await comeco.chamadas(page)).ligou).toEqual([]);
  await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), NADA);
});

test('conta que não serve: Seguir sem ele avisa quem montou e a saída não aparece duas vezes', async ({ page, extensao, fakes }) => {
  loginComo(fakes, { falha: 'chatgpt_not_eligible' });
  await comeco.abrirOComeco(page, extensao);

  await expect(botao(page, 'Não pago o ChatGPT')).toBeHidden();
  await botao(page, 'Seguir sem ele').click();

  expect(await comeco.chamadas(page)).toEqual({ ligou: [], seguiu: 1 });
  await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), NADA);
});

const ERROS_DA_CONEXAO = [
  { nome: 'sem resposta', entrar: null, texto: 'Não consegui falar com o Anki. Nada foi perdido.', botoes: ['Tentar de novo'] },
  { nome: 'Conexão antiga', entrar: { status: 404, json: { error: 'not_found' } }, texto: 'Atualize a Conexão com o Anki.', botoes: ['Baixar o arquivo'] },
  { nome: 'erro interno ao começar', entrar: { status: 500, json: { error: 'internal_error' } }, texto: 'A Conexão com o Anki respondeu com erro. Nada foi perdido.', botoes: ['Tentar de novo'] },
];

for (const erro of ERROS_DA_CONEXAO) {
  test(`erro ao começar o login, ${erro.nome}: não vira recusa da conta e nenhuma aba abre`, async ({ page, extensao, fakes }) => {
    await comeco.abrirOComeco(page, extensao);
    await expect(botao(page, 'Continuar com o ChatGPT')).not.toHaveAttribute('aria-disabled', 'true');
    if (erro.entrar) fakes.anki.responder('POST', '/ia/chatgpt/entrar', () => erro.entrar);
    else fakes.anki.desligar();

    await botao(page, 'Continuar com o ChatGPT').click();

    await expect(textoDaFaixa(page)).toHaveText(erro.texto);
    await expect(botoesDaFaixa(page)).toHaveText(erro.botoes);
    expect(fakes.chatgpt.abertas).toHaveLength(0);
    await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), NADA);
  });
}

test('um endereço que não é o do ChatGPT não abre aba', async ({ page, context, extensao, fakes }) => {
  fakes.chatgpt.responderAoEntrarComAUrl('https://evil.exemplo/api/accounts/authorize?state=x');
  await comeco.abrirOComeco(page, extensao);
  const abas = context.pages().length;

  await botao(page, 'Continuar com o ChatGPT').click();

  await expect(textoDaFaixa(page)).toHaveText('A Conexão com o Anki respondeu com erro. Nada foi perdido.');
  expect(context.pages()).toHaveLength(abas);
  await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), NADA);
});

test('a chave aceita fica na Conexão, avisa a chave uma vez e não aparece em lugar nenhum', async ({ page, extensao, fakes }) => {
  const console_ = [];
  page.on('console', mensagem => console_.push(mensagem.text()));
  await comeco.abrirOComeco(page, extensao);

  await colarAChave(page);

  await expect.poll(() => comeco.chamadas(page)).toEqual({ ligou: ['chave'], seguiu: 0 });
  await expect(page.locator('#comeco-lugar input')).toHaveCount(0);
  expect(await page.content()).not.toContain('segredo-que-nao-pode-vazar');
  expect(console_.join('\n')).not.toContain('segredo-que-nao-pode-vazar');
  expect(JSON.stringify(await extensao.lerStorage(null))).not.toContain('segredo-que-nao-pode-vazar');
  await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), { login: 'desconectada', chave: CHAVE, final: '9f3a' });
});

const ERROS_DA_CHAVE = [
  { nome: 'recusada', openai: 'recusa', codigo: 'openai_key_rejected', texto: 'A OpenAI não aceitou esta chave.', botoes: ['Colar outra'] },
  { nome: 'sem crédito', openai: 'sem_credito', codigo: 'openai_no_credit', texto: 'Essa chave está sem crédito na OpenAI.', botoes: ['Abrir a OpenAI'], captura: '4-chave-sem-credito-390.png', largura: 390 },
  { nome: 'OpenAI fora do ar', openai: 'fora_do_ar', codigo: 'openai_unreachable', texto: 'Não consegui falar com a OpenAI. Nada foi perdido.', botoes: ['Tentar de novo'] },
  { nome: 'organização não verificada', openai: 'org_nao_verificada', codigo: 'openai_org_not_verified', texto: 'A OpenAI pede para verificar a sua organização antes de gerar imagens. Verifique-a e confira de novo.', botoes: ['Verificar organização'] },
];

for (const erro of ERROS_DA_CHAVE) {
  test(`erro da chave, ${erro.nome}: diz o que houve, não liga e não guarda`, async ({ page, extensao, fakes }) => {
    fakes.anki.responderOpenAI(erro.openai);
    await comeco.abrirOComeco(page, extensao, { largura: erro.largura });

    await colarAChave(page);

    await expect(textoDaFaixa(page)).toHaveText(erro.texto);
    await expect(botoesDaFaixa(page)).toHaveText(erro.botoes);
    await faixa(page).getByText('Detalhes').click();
    await expect(faixa(page).locator('pre')).toContainText(erro.codigo);
    expect(await faixa(page).innerText()).not.toContain('segredo');
    if (erro.captura) await capturar(page, erro.captura);
    expect((await comeco.chamadas(page)).ligou).toEqual([]);
    await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), NADA);
  });
}

test('os botões dos erros da chave: Colar outra limpa o campo, Abrir a OpenAI abre a cobrança, Tentar de novo confere de novo', async ({ page, context, extensao, fakes }) => {
  fakes.anki.responderOpenAI('recusa');
  await comeco.abrirOComeco(page, extensao);
  await colarAChave(page);
  await botao(page, 'Colar outra').click();
  await expect(campo(page)).toBeFocused();
  await expect(campo(page)).toHaveValue('');
  await expect(faixa(page)).toHaveCount(0);

  fakes.anki.responderOpenAI('sem_credito');
  await campo(page).fill(CHAVE);
  await campo(page).press('Enter');
  const cobranca = context.waitForEvent('request', pedido => pedido.url().includes('platform.openai.com/settings/organization/billing'));
  const [aba] = await Promise.all([context.waitForEvent('page'), botao(page, 'Abrir a OpenAI').click()]);
  await cobranca;
  await aba.close();
  await page.bringToFront();

  fakes.anki.responderOpenAI('fora_do_ar');
  await campo(page).press('Enter');
  await expect(textoDaFaixa(page)).toHaveText('Não consegui falar com a OpenAI. Nada foi perdido.');
  fakes.anki.responderOpenAI('aceita');
  await botao(page, 'Tentar de novo').click();

  await expect.poll(async () => (await comeco.chamadas(page)).ligou).toEqual(['chave']);
  await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), { login: 'desconectada', chave: CHAVE, final: '9f3a' });
});

test('campo vazio é recusado no campo e nada vai à Conexão', async ({ page, extensao, fakes }) => {
  await comeco.abrirOComeco(page, extensao);

  await colarAChave(page, '   ');

  await expect(tela(page)).toContainText('Cole a chave antes de conferir');
  await expect(campo(page)).toHaveAttribute('aria-invalid', 'true');
  expect(fakes.anki.requisicoes.filter(r => r.caminho === '/ia/openai/chave')).toEqual([]);
  await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), NADA);
});

test('pelo teclado: a ordem é ChatGPT, chave, sem pagar; a chave abre com o foco no campo e Enter confere', async ({ page, extensao, fakes }) => {
  await comeco.abrirOComeco(page, extensao);
  await expect(botao(page, 'Continuar com o ChatGPT')).not.toHaveAttribute('aria-disabled', 'true');

  await page.keyboard.press('Tab');
  await expect(botao(page, 'Continuar com o ChatGPT')).toBeFocused();
  expect(await botao(page, 'Continuar com o ChatGPT').evaluate(no => getComputedStyle(no).outlineStyle)).not.toBe('none');
  await page.keyboard.press('Tab');
  await expect(botao(page, 'Tenho uma chave da OpenAI')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(botao(page, 'Não pago o ChatGPT')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(campo(page)).toBeFocused();
  await page.keyboard.type(CHAVE);
  await page.keyboard.press('Enter');

  await expect.poll(async () => (await comeco.chamadas(page)).ligou).toEqual(['chave']);
  await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), { login: 'desconectada', chave: CHAVE, final: '9f3a' });
});

for (const largura of [390, 1280]) {
  test(`em ${largura} de largura nada estoura para o lado e as cores são as do Veio nos dois temas`, async ({ page, extensao, fakes }) => {
    loginComo(fakes, { falha: 'chatgpt_login_failed' });
    await comeco.abrirOComeco(page, extensao, { largura });
    await botao(page, 'Usar uma chave').click();

    const lugar = page.locator('#comeco-lugar');
    expect(await lugar.evaluate(no => no.scrollWidth - no.clientWidth)).toBe(0);
    for (const no of await tela(page).getByRole('button').all()) {
      if (!await no.isVisible()) continue;
      const caixa = await no.boundingBox();
      expect(caixa.x).toBeGreaterThanOrEqual(0);
      expect(caixa.x + caixa.width).toBeLessThanOrEqual(largura);
    }
    for (const tema of ['claro', 'escuro']) {
      const cores = await page.evaluate(tema => {
        document.documentElement.dataset.tema = tema;
        const prova = document.querySelector('#comeco-lugar').appendChild(document.createElement('i'));
        prova.style.color = 'var(--veio-text)';
        const par = [getComputedStyle(document.querySelector('.comeco-ia__titulo')).color, getComputedStyle(prova).color];
        prova.remove();
        return par;
      }, tema);
      expect(cores[0]).toBe(cores[1]);
    }
    await estadoFinalEm('login e chave na Conexão', () => guardado(fakes, extensao), NADA);
  });
}

test('desmontar para a conferência e os ouvintes: depois dele nada é pedido e ninguém é avisado', async ({ page, context, extensao, fakes }) => {
  fakes.chatgpt.responderNaAutorizacao('espera');
  await comeco.abrirOComeco(page, extensao);
  const [aba] = await Promise.all([context.waitForEvent('page'), botao(page, 'Continuar com o ChatGPT').click()]);
  await page.bringToFront();
  await expect(botao(page, 'Esperando o ChatGPT…')).toBeVisible();

  await comeco.desmontar(page);
  const lidas = () => fakes.anki.requisicoes.filter(r => r.caminho === '/ia/chatgpt/estado').length;
  const antes = lidas();
  fakes.chatgpt.espelhar('conectada');
  await aba.close();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await page.waitForTimeout(4500);

  await expect(page.locator('.comeco-ia')).toHaveCount(0);
  expect(lidas()).toBe(antes);
  expect((await comeco.chamadas(page)).ligou).toEqual([]);
  await estadoFinalEm('o login do ChatGPT na Conexão', () => fakes.anki.chatgpt.situacao(), 'conectada');
});
