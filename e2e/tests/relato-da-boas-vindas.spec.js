'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { INGLESAS } = require('../apoio-do-envio');

const SO_O_INGLES = { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: false, dailyLimit: 20 } };

const lista = page => page.getByRole('navigation', { name: 'Passos da configuração' });
const itemDoRelato = page => lista(page).getByRole('button', { name: /Reportar bug/ });
const card = page => page.locator('.bv-card');
const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });

async function abrirOPasso(page, extensao, passo = '') {
  await page.goto(extensao.url(`painel.html#boas-vindas${passo && `/${passo}`}`));
  await expect(card(page).getByRole('heading', { level: 2 })).toBeVisible();
}

async function pressionarAltR(page) {
  await card(page).getByRole('heading', { level: 2 }).click();
  await page.keyboard.press('Alt+KeyR');
}

async function relatoDoItem(page, fakes) {
  await itemDoRelato(page).click();
  await enviar(page).click();
  await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
  await expect(page.locator('.veio-toast', { hasText: 'Relato enviado' })).toBeVisible();
  return fakes.relatos.relatosRecebidos()[0].corpo;
}

test.describe('Reportar bug na Boas-vindas', () => {
  // Exceção de teste: sem-estado-guardado — só mostra o item e abre a caixinha; o que o relato leva é provado nos testes do envio.
  test('o item "Reportar bug" com "Travou num passo? Conte aqui." fica no pé da lista de passos em todo passo, e um clique abre a caixinha', async ({ page, extensao }) => {
    for (const passo of ['', 'minerar', 'anki', 'chave', 'pronto']) {
      await abrirOPasso(page, extensao, passo);
      await expect(itemDoRelato(page)).toBeVisible();
      await expect(itemDoRelato(page)).toContainText('Travou num passo? Conte aqui.');
      expect(await lista(page).evaluate(nav => nav.lastElementChild.textContent)).toContain('Reportar bug');

      await itemDoRelato(page).click();
      await expect(caixinha(page)).toBeVisible();
      await expect(caixinha(page).getByRole('textbox', { name: 'O que aconteceu?' })).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(caixinha(page)).toHaveCount(0);
    }
  });

  test('o relato diz boas-vindas/passo-N e lugar-fixo, sem estado quando o passo não falhou nem espera', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await abrirOPasso(page, extensao, 'atalho');

    const corpo = await relatoDoItem(page, fakes);
    expect(corpo.publico).toMatchObject({ tela: 'boas-vindas/passo-2', por: 'lugar-fixo', boasVindas: { terminou: false } });
    expect(corpo.publico.boasVindas).not.toHaveProperty('estadoDoPasso');
    expect(corpo.publico.boasVindas).not.toHaveProperty('codigo');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('a abertura é o passo 0 e Tudo pronto é o passo 10', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await abrirOPasso(page, extensao, 'pronto');

    const corpo = await relatoDoItem(page, fakes);
    expect(corpo.publico.tela).toBe('boas-vindas/passo-10');

    await page.goto(extensao.url('painel.html#boas-vindas'));
    await itemDoRelato(page).click();
    await enviar(page).click();
    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(2);
    expect(fakes.relatos.relatosRecebidos()[1].corpo.publico.tela).toBe('boas-vindas/passo-0');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('o passo 1 com a mineração rápida que falhou: o relato traz falhou e o código do aviso (POP-06)', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await abrirOPasso(page, extensao, 'minerar');
    await extensao.serviceWorker.evaluate(() => {
      globalThis.gravarDeVerdade = chrome.storage.local.set;
      chrome.storage.local.set = () => { throw new Error('QUOTA_BYTES quota exceeded'); };
    });
    await page.getByRole('textbox', { name: 'Cole ou escreva uma frase' }).fill('Break a leg');
    await page.getByRole('button', { name: 'Minerar', exact: true }).click();
    await expect(card(page).getByRole('alert')).not.toBeEmpty();
    await extensao.serviceWorker.evaluate(() => { chrome.storage.local.set = globalThis.gravarDeVerdade; });

    const corpo = await relatoDoItem(page, fakes);
    expect(corpo.publico).toMatchObject({ tela: 'boas-vindas/passo-1', boasVindas: { estadoDoPasso: 'falhou', codigo: 'POP-06' } });
    expect(JSON.stringify(corpo)).not.toContain('Break a leg');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('o primeiro Envio ainda indo: o relato traz esperando e o código do aviso (ONB-23)', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true, frases: [INGLESAS[0]], pm_auto_miner_settings: SO_O_INGLES });
    await abrirOPasso(page, extensao, 'envio');
    await expect(page.locator('.bv-envio')).toContainText('Enviando…');

    const corpo = await relatoDoItem(page, fakes);
    expect(corpo.publico).toMatchObject({ tela: 'boas-vindas/passo-9', boasVindas: { estadoDoPasso: 'esperando', codigo: 'ONB-23' } });
    await estadoFinal(extensao, { pm_relato_consentido: true, pm_boas_vindas: { primeiroEnvio: { corpo: { lang: 'en' } } } });
  });

  test('o primeiro Envio que não foi, com a Conexão fora do ar: o relato traz falhou e o código do aviso (ONB-23)', async ({ page, extensao, fakes }) => {
    fakes.anki.desligar();
    await extensao.gravarStorage({ pm_relato_consentido: true, frases: [INGLESAS[0]], pm_auto_miner_settings: SO_O_INGLES });
    await abrirOPasso(page, extensao, 'envio');
    await expect(page.locator('.bv-envio').getByRole('alert')).toContainText('Este cartão não foi');

    const corpo = await relatoDoItem(page, fakes);
    expect(corpo.publico).toMatchObject({ tela: 'boas-vindas/passo-9', boasVindas: { estadoDoPasso: 'falhou', codigo: 'ONB-23' } });
    await estadoFinal(extensao, { pm_relato_consentido: true, pm_boas_vindas: { primeiroEnvio: { corpo: { lang: 'en' } } } });
  });

  test('Alt+R num passo: a caixinha abre e o relato diz boas-vindas/passo-N e atalho', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await abrirOPasso(page, extensao, 'atalho');

    await pressionarAltR(page);
    await expect(caixinha(page)).toBeVisible();
    await enviar(page).click();

    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    expect(corpo.publico).toMatchObject({ tela: 'boas-vindas/passo-2', por: 'atalho' });
    expect(corpo.publico.boasVindas).not.toHaveProperty('estadoDoPasso');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('Alt+R no Envio que não foi: o relato traz atalho, falhou e o código do aviso (ONB-23)', async ({ page, extensao, fakes }) => {
    fakes.anki.desligar();
    await extensao.gravarStorage({ pm_relato_consentido: true, frases: [INGLESAS[0]], pm_auto_miner_settings: SO_O_INGLES });
    await abrirOPasso(page, extensao, 'envio');
    await expect(page.locator('.bv-envio').getByRole('alert')).toContainText('Este cartão não foi');

    await pressionarAltR(page);
    await enviar(page).click();

    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    expect(corpo.publico).toMatchObject({ tela: 'boas-vindas/passo-9', por: 'atalho', boasVindas: { estadoDoPasso: 'falhou', codigo: 'ONB-23' } });
    await estadoFinal(extensao, { pm_relato_consentido: true, pm_boas_vindas: { primeiroEnvio: { corpo: { lang: 'en' } } } });
  });
});
