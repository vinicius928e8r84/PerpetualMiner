'use strict';

const fs = require('fs');
const path = require('path');
const { test, expect, comOSistema, SISTEMAS } = require('../fixtures');
const { estadoFinal, estadoFinalEm } = require('../estado-final');
const { credencialGuardada } = require('../apoio-do-pareamento');

const ARQUIVOS = [
  'lib/voz/catalogo-comeco-anki.js',
  'painel/painel-comeco-anki-estado.js',
  'painel/painel-comeco-anki-codigo.js',
  'painel/painel-comeco-anki.js',
];

test.use({ pareada: false });

const tela = page => page.locator('#comeco-anki-teste');
const frase = page => tela(page).getByRole('heading');
const botao = (page, nome) => tela(page).getByRole('button', { name: nome, exact: true });
const baixarOAnki = page => tela(page).getByRole('link', { name: 'Baixar o Anki' });
const baixarOArquivo = page => tela(page).getByRole('link', { name: 'Baixar o arquivo' });
const oArquivoNaoAbriu = page => tela(page).locator('summary', { hasText: 'O arquivo não abriu?' });
const codigo = page => tela(page).getByRole('textbox', { name: 'Digite o código que apareceu no Anki' });
const aviso = page => tela(page).getByRole('alert');
const avisos = page => page.evaluate(() => ({ ...window.avisosDoComeco }));
const quantosPareados = fakes => fakes.anki.pareamento.pareados().size;
const perguntas = fakes => fakes.anki.requisicoes.filter(r => r.caminho === '/health').length;

async function abrir(page, extensao, { largura = 1280, peca = null } = {}) {
  await page.setViewportSize({ width: largura, height: 800 });
  await page.goto(extensao.url('painel.html#frases'));
  await page.addStyleTag({ url: extensao.url('painel/painel-comeco-anki.css') });
  for (const arquivo of ARQUIVOS) await page.addScriptTag({ url: extensao.url(arquivo) });
  await page.evaluate(peca => {
    for (const irmao of document.body.children) irmao.style.display = 'none';
    const lugar = document.createElement('main');
    lugar.id = 'comeco-anki-teste';
    document.body.append(lugar);
    window.avisosDoComeco = { ligou: 0, depois: 0, montadas: [] };
    const falsa = {
      montar(onde, avisar) {
        window.avisosDoComeco.montadas.push(Boolean(avisar.comecarJa));
        window.pecaFalsa = avisar;
        const marca = document.createElement('p');
        marca.textContent = 'peça falsa';
        onde.append(marca);
        return { desmontar: () => marca.remove() };
      },
    };
    const { ComecoDoAnki, PecaDoCodigo } = globalThis.PerpetualMiner;
    window.comeco = ComecoDoAnki.montar(lugar, {
      conectar: peca === 'falsa' ? falsa : PecaDoCodigo,
      aoLigar: () => { window.avisosDoComeco.ligou += 1; },
      aoDeixarParaDepois: () => { window.avisosDoComeco.depois += 1; },
    });
  }, peca);
}

async function passar(page, fakes, ms) {
  for (let falta = ms; falta > 0; falta -= 2000) {
    const antes = perguntas(fakes);
    await page.clock.runFor(2000);
    await expect.poll(() => perguntas(fakes)).toBeGreaterThan(antes);
  }
}

async function pedirOCodigo(page, fakes) {
  await botao(page, 'Conectar').click();
  await expect(codigo(page)).toBeFocused();
  return fakes.anki.pareamento.codigoNoAnki();
}

async function digitar(page, texto) {
  await codigo(page).fill(texto);
  await botao(page, 'Confirmar').click();
}

async function fotografar(page, nome) {
  const pasta = process.env.PM_CAPTURAS;
  if (!pasta) return;
  fs.mkdirSync(pasta, { recursive: true });
  await page.screenshot({ path: path.join(pasta, `${nome}.png`) });
}

const semRolagemDeLado = page => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

for (const [nome, sistema, depois] of [
  ['Mac', SISTEMAS.MAC, 'Arraste o Anki para Aplicativos e abra.'],
  ['Windows', SISTEMAS.WINDOWS, 'Abra o instalador e siga o que ele pedir.'],
]) {
  test(`do zero no ${nome}: baixar, abrir, arquivo, reabrir, conectar e Conectado`, async ({ page, extensao, fakes, relogioParado }) => {
    await relogioParado();
    await comOSistema(page, sistema);
    fakes.anki.desligar();
    await abrir(page, extensao);

    await expect(frase(page)).toHaveText('O Anki mostra cada cartão na hora certa. É grátis no computador.');
    await expect(baixarOAnki(page)).toHaveAttribute('href', 'https://apps.ankiweb.net/');
    await expect(baixarOAnki(page)).toHaveAttribute('target', '_blank');
    await expect(botao(page, 'Já tenho')).toBeVisible();
    const aba = page.context().waitForEvent('page');
    await baixarOAnki(page).click();
    await (await aba).close();
    await page.bringToFront();

    await expect(frase(page)).toHaveText(depois);
    await expect(frase(page)).toBeFocused();
    await botao(page, 'Já abri o Anki').click();

    await expect(frase(page)).toHaveText('Agora, o arquivo que liga o Anki.');
    const perguntasDoAnki = tela(page).locator('.pc-animacao__quadro:visible');
    await expect(perguntasDoAnki).toHaveCount(1);
    await expect(perguntasDoAnki).toHaveClass(/pc-animacao__quadro--clique/);
    await expect(perguntasDoAnki).toHaveCSS('opacity', '1');
    await expect(perguntasDoAnki.locator('.pc-dialogo__botao--sim')).toHaveText('Sim');
    await expect(oArquivoNaoAbriu(page)).toBeVisible();
    const baixado = page.waitForEvent('download');
    await baixarOArquivo(page).click();
    expect((await baixado).suggestedFilename()).toBe('perpetualminer.ankiaddon');

    await expect(frase(page)).toHaveText('Feche o Anki e abra de novo. Eu percebo sozinho.');
    await expect(tela(page).getByRole('button')).toHaveText(['Agora não']);
    await expect(tela(page).getByRole('link')).toHaveCount(0);

    fakes.anki.ligar();
    await passar(page, fakes, 2000);
    await expect(frase(page)).toHaveText('Achei o seu Anki. Falta conectar.');
    expect((await avisos(page)).ligou).toBe(0);
    await digitar(page, await pedirOCodigo(page, fakes));

    await expect(frase(page)).toHaveText('Conectado.');
    await expect(tela(page)).toContainText('Deixe o Anki aberto para receber cartões.');
    await expect(botao(page, 'Agora não')).toBeHidden();
    await expect.poll(async () => (await avisos(page)).ligou).toBe(1);
    await estadoFinal(extensao, { pm_anki_ja_conectou: true });
    await estadoFinalEm('os navegadores pareados', () => quantosPareados(fakes), 1);
    expect(await credencialGuardada(extensao)).toMatchObject({ extraivel: false });
  });
}

test('quem já tem a Conexão respondendo vai direto para conectar, e Agora não avisa quem montou', async ({ page, extensao, fakes }) => {
  await abrir(page, extensao);

  await expect(frase(page)).toHaveText('Achei o seu Anki. Falta conectar.');
  await expect(baixarOAnki(page)).toBeHidden();
  await botao(page, 'Agora não').click();

  expect(await avisos(page)).toMatchObject({ depois: 1, ligou: 0 });
  await estadoFinalEm('os navegadores pareados', () => quantosPareados(fakes), 0);
});

test.describe('já pareado', () => {
  test.use({ pareada: true });

  test('termina em Conectado, avisa uma vez só e não volta a avisar quando o Anki cai e volta', async ({ page, extensao, fakes, relogioParado }) => {
    await relogioParado();
    await abrir(page, extensao);
    await expect(frase(page)).toHaveText('Conectado.');
    await expect.poll(async () => (await avisos(page)).ligou).toBe(1);

    fakes.anki.desligar();
    await page.clock.runFor(16_000);
    await expect(frase(page)).toHaveText('Feche o Anki e abra de novo. Eu percebo sozinho.');
    fakes.anki.ligar();
    await passar(page, fakes, 2000);
    await expect(frase(page)).toHaveText('Conectado.');

    expect((await avisos(page)).ligou).toBe(1);
    await estadoFinalEm('os navegadores pareados', () => quantosPareados(fakes), 1);
  });

  test('outro programa no lugar da Conexão: diz que nada foi enviado, e Tentar de novo relê', async ({ page, context, extensao, fakes }) => {
    const impostor = route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sessao: 'outra', prova: 'falsa' }) });
    await context.route('**/pareamento/conferir', impostor);
    await abrir(page, extensao);

    await expect(frase(page)).toHaveText('Algo no computador não se confirmou como o seu Anki. Nada foi enviado.');
    await expect(tela(page).getByRole('button')).toHaveText(['Tentar de novo', 'Agora não']);
    expect((await avisos(page)).ligou).toBe(0);
    expect(await credencialGuardada(extensao)).not.toBeNull();

    await context.unroute('**/pareamento/conferir', impostor);
    await botao(page, 'Tentar de novo').click();
    await expect(frase(page)).toHaveText('Conectado.');
    await estadoFinalEm('os navegadores pareados', () => quantosPareados(fakes), 1);
  });

  test('Conexão antiga: pede para atualizar, baixa o arquivo e guarda a credencial', async ({ page, extensao, fakes }) => {
    fakes.anki.pareamento.antigo();
    await abrir(page, extensao);

    await expect(frase(page)).toHaveText('Atualize a Conexão com o Anki.');
    const baixado = page.waitForEvent('download');
    await baixarOArquivo(page).click();
    expect((await baixado).suggestedFilename()).toBe('perpetualminer.ankiaddon');
    await expect(tela(page)).toContainText('Feche o Anki e abra de novo. Eu percebo sozinho.');
    expect(await credencialGuardada(extensao)).not.toBeNull();
    await estadoFinalEm('os navegadores pareados', () => quantosPareados(fakes), 1);
  });
});

test('o Anki não responde depois de reabrir: pergunta se está aberto e oferece o código do AnkiWeb', async ({ page, extensao, fakes, relogioParado }) => {
  await relogioParado();
  fakes.anki.desligar();
  await abrir(page, extensao);
  await botao(page, 'Já tenho').click();
  const baixado = page.waitForEvent('download');
  await baixarOArquivo(page).click();
  await baixado;

  await page.clock.runFor(110_000);
  await expect(frase(page)).toHaveText('Feche o Anki e abra de novo. Eu percebo sozinho.');
  await page.clock.runFor(20_000);

  await expect(frase(page)).toHaveText('Ainda não achei o Anki. Ele está aberto?');
  await expect(tela(page)).toContainText('Feche o Anki e abra de novo. Eu percebo sozinho.');
  await expect(baixarOArquivo(page)).toBeHidden();
  await oArquivoNaoAbriu(page).click();
  await expect(tela(page)).toContainText('1108882947');
  await estadoFinal(extensao, { pm_anki_ja_conectou: null });
  expect(await credencialGuardada(extensao)).toBeNull();
});

test('código errado e código vencido: os textos de hoje, e nada é guardado', async ({ page, extensao, fakes }) => {
  fakes.anki.pareamento.sortearCodigo('K7M4PX');
  await abrir(page, extensao);
  await pedirOCodigo(page, fakes);

  await digitar(page, 'AAA-AAA');
  await expect(aviso(page)).toHaveText('Código errado. Restam 4 tentativas');
  await expect(botao(page, 'Confirmar')).toBeVisible();
  await expect(codigo(page)).toBeFocused();

  fakes.anki.pareamento.vencerOCodigo();
  await digitar(page, 'K7M-4PX');
  await expect(aviso(page)).toHaveText('O código venceu. Peça outro');
  await expect(botao(page, 'Conectar')).toBeFocused();
  expect(await credencialGuardada(extensao)).toBeNull();

  await pedirOCodigo(page, fakes);
  await expect(aviso(page)).toBeHidden();
  await estadoFinalEm('os navegadores pareados', () => quantosPareados(fakes), 0);
});

test('o Anki não abre a janela do código: diz que não se confirmou e deixa pedir de novo', async ({ page, extensao, fakes }) => {
  fakes.anki.pareamento.semJanelaDoAnki();
  await abrir(page, extensao);

  await botao(page, 'Conectar').click();

  await expect(aviso(page)).toHaveText('Algo na porta do Anki não se confirmou. Nada foi enviado');
  await expect(botao(page, 'Conectar')).toBeVisible();
  await expect(codigo(page)).toHaveCount(0);
  expect(await credencialGuardada(extensao)).toBeNull();
  await estadoFinalEm('os navegadores pareados', () => quantosPareados(fakes), 0);
});

test('peça trocada: recusa, pedido vencido e pausa de 15 minutos, e dizer que conectou não basta', async ({ page, extensao, fakes, relogioParado }) => {
  await relogioParado();
  await abrir(page, extensao, { peca: 'falsa' });
  await expect(tela(page)).toContainText('peça falsa');
  const falhar = motivo => page.evaluate(motivo => window.pecaFalsa.aoFalhar(motivo), motivo);

  await falhar('recusado');
  await expect(aviso(page)).toHaveText('Tudo bem. Nada mudou.');
  await expect(tela(page).getByText('peça falsa')).toHaveCount(0);
  await botao(page, 'Conectar').click();
  await expect(tela(page)).toContainText('peça falsa');

  await falhar('pedido-vencido');
  await expect(aviso(page)).toHaveText('O pedido venceu.');
  await botao(page, 'Conectar de novo').click();
  expect((await avisos(page)).montadas).toEqual([false, true, true]);

  await falhar('pausa');
  await expect(aviso(page)).toHaveText('Por segurança, espere 15 minutos para tentar de novo.');
  await expect(tela(page).getByRole('button')).toHaveText(['Agora não']);
  await page.clock.fastForward(14 * 60_000);
  await expect(aviso(page)).toBeVisible();
  await page.clock.fastForward(70_000);
  await expect(aviso(page)).toBeHidden();
  await expect(tela(page)).toContainText('peça falsa');

  await page.evaluate(() => window.pecaFalsa.aoConectar());
  await passar(page, fakes, 4000);
  await expect(frase(page)).toHaveText('Achei o seu Anki. Falta conectar.');
  expect((await avisos(page)).ligou).toBe(0);
  expect(await credencialGuardada(extensao)).toBeNull();
  await estadoFinalEm('os navegadores pareados', () => quantosPareados(fakes), 0);
});

test('pergunta pelo Anki só enquanto a tela está visível, e desmontar para tudo', async ({ page, extensao, fakes, relogioParado }) => {
  await relogioParado();
  fakes.anki.desligar();
  await abrir(page, extensao);
  await expect(frase(page)).toBeVisible();
  await passar(page, fakes, 8000);

  const semPerguntar = async () => {
    const antes = perguntas(fakes);
    for (let i = 0; i < 7; i += 1) await page.clock.runFor(2000);
    expect(perguntas(fakes) - antes).toBeLessThanOrEqual(1);
  };
  const esconderAAba = escondida => page.evaluate(escondida => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => escondida });
    document.dispatchEvent(new Event('visibilitychange'));
  }, escondida);

  await esconderAAba(true);
  await semPerguntar();
  fakes.anki.ligar();
  await esconderAAba(false);
  await expect(frase(page)).toHaveText('Achei o seu Anki. Falta conectar.');

  await page.evaluate(() => { document.getElementById('comeco-anki-teste').style.display = 'none'; });
  await semPerguntar();
  await page.evaluate(() => {
    document.getElementById('comeco-anki-teste').style.display = '';
    window.comeco.desmontar();
  });
  await expect(tela(page)).toBeEmpty();
  await semPerguntar();
  await estadoFinalEm('os navegadores pareados', () => quantosPareados(fakes), 0);
});

for (const largura of [390, 1280]) {
  test(`em ${largura} de largura: cabe, anda só pelo teclado e o foco segue a conversa`, async ({ page, extensao, fakes, relogioParado }) => {
    await relogioParado();
    fakes.anki.desligar();
    await abrir(page, extensao, { largura });
    await expect(frase(page)).toBeVisible();
    expect(await semRolagemDeLado(page)).toBe(true);
    await fotografar(page, `1-baixar-${largura}`);

    await page.keyboard.press('Tab');
    await expect(baixarOAnki(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(botao(page, 'Já tenho')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(frase(page)).toBeFocused();
    expect(await semRolagemDeLado(page)).toBe(true);
    await fotografar(page, `2-arquivo-${largura}`);

    fakes.anki.ligar();
    await passar(page, fakes, 2000);
    await expect(frase(page)).toHaveText('Achei o seu Anki. Falta conectar.');
    await page.keyboard.press('Tab');
    await expect(botao(page, 'Conectar')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(codigo(page)).toBeFocused();
    expect(await semRolagemDeLado(page)).toBe(true);
    await fotografar(page, `3-codigo-${largura}`);
    await page.keyboard.type(fakes.anki.pareamento.codigoNoAnki());
    await page.keyboard.press('Enter');

    await expect(frase(page)).toHaveText('Conectado.');
    await expect(frase(page)).toBeFocused();
    await fotografar(page, `4-conectado-${largura}`);
    await estadoFinalEm('os navegadores pareados', () => quantosPareados(fakes), 1);
  });
}
