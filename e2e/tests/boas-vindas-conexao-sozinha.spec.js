'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal, estadoFinalEm } = require('../estado-final');
const { faixa, conectar, campo, confirmar, codigoNoAnki, quantosPareados, desconectarNoAnki } = require('../apoio-do-pareamento');

const itemDaLista = (page, nome) => page.getByRole('navigation', { name: 'Passos da configuração' }).getByRole('button', { name: new RegExp(`^${nome}`) });
const card = page => page.locator('.bv-card');
const botaoDoCard = (page, nome) => card(page).getByRole('button', { name: nome, exact: true });

async function abrirBoasVindas(page, extensao, passo) {
  await page.goto(extensao.url(`painel.html#boas-vindas/${passo}`));
  await expect(card(page).getByRole('heading', { level: 2 })).toBeVisible();
}

test('passo 4: o Anki que abre sozinho é percebido em 2 s e a Boas-vindas segue para a chave sem clique (#1155, #1156, #1158)', async ({ page, extensao, fakes, relogioParado }) => {
  fakes.anki.desligar();
  const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
  await abrirBoasVindas(page, extensao, 'anki');
  await botaoDoCard(page, 'Já tenho').click();
  await expect(card(page)).toContainText('Abra o Anki. Assim que ele responder, a tela segue sozinha.');

  fakes.anki.ligar();
  await expect.poll(async () => {
    await relogio.avancar(1000);
    return page.url();
  }).toMatch(/#boas-vindas\/ia$/);
  await expect(itemDaLista(page, 'Ligar a Conexão com o Anki')).toHaveAccessibleName(/feito$/);
  await estadoFinal(extensao, { pm_anki_ja_conectou: true });
});

test('passo 4: quem volta a ele e vê o Anki cair e voltar também segue sozinho', async ({ page, extensao, fakes, relogioParado }) => {
  fakes.anki.desligar();
  const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
  const avancarAte = endereco => expect.poll(async () => {
    await relogio.avancar(1000);
    return page.url();
  }).toMatch(endereco);
  await abrirBoasVindas(page, extensao, 'anki');
  await expect(card(page)).toContainText('Você já tem o Anki?');
  fakes.anki.ligar();
  await avancarAte(/#boas-vindas\/ia$/);

  await itemDaLista(page, 'Ligar a Conexão com o Anki').click();
  await relogio.avancar(5000);
  await expect(page).toHaveURL(/#boas-vindas\/anki$/);

  fakes.anki.desligar();
  await relogio.avancar(15_000);
  await expect(page.locator('#bv4-status')).toHaveText('Conexão com o Anki: desligada');
  fakes.anki.ligar();
  await avancarAte(/#boas-vindas\/ia$/);
  await estadoFinal(extensao, { pm_anki_ja_conectou: true });
});

test('passo 4: com o Anki já ligado ao abrir, a Boas-vindas não pula o passo sozinha', async ({ page, extensao, relogioParado }) => {
  const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
  await abrirBoasVindas(page, extensao, 'anki');
  await expect(card(page).getByRole('status')).toHaveText(/^Achei o Anki/);
  await relogio.avancar(5000);
  await expect(page).toHaveURL(/#boas-vindas\/anki$/);
});

test('passo 4: as conferências da pressa não fazem o status piscar em “Conectando”', async ({ page, extensao, fakes, relogioParado }) => {
  fakes.anki.desligar();
  const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
  await abrirBoasVindas(page, extensao, 'anki');
  await card(page).getByRole('navigation', { name: 'Como ligar' }).getByRole('button', { name: 'Reiniciar o Anki' }).click();
  const status = card(page).getByRole('status');
  await expect(status).toHaveText('Conexão com o Anki: desligada');
  await page.evaluate(() => {
    window.__textos = new Set();
    const alvo = document.getElementById('bv4-status');
    const anotar = () => window.__textos.add(alvo.textContent);
    new MutationObserver(anotar).observe(alvo, { childList: true, characterData: true, subtree: true });
    anotar();
  });

  for (let i = 0; i < 5; i++) await relogio.avancar(2000);
  expect(await page.evaluate(() => [...window.__textos])).toEqual(['Conexão com o Anki: desligada']);
  await estadoFinal(extensao, { pm_anki_ja_conectou: null });
});

test.describe('com o pareamento pedido', () => {
  test.use({ pareada: false });

  test('na Boas-vindas, o passo 4 só pede o código sozinho uma vez: depois de desconectar no Anki, espera o clique em Conectar', async ({ page, extensao, fakes, conexaoDoTeste, relogioParado }) => {
    const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
    await page.goto(extensao.url('painel.html#boas-vindas/anki'));
    await expect(campo(page)).toBeFocused();
    await campo(page).fill(await codigoNoAnki(fakes, conexaoDoTeste));
    await confirmar(page).click();
    await expect(campo(page)).toHaveCount(0);
    await relogio.avancar(2000);
    await expect(page).toHaveURL(/#boas-vindas\/ia$/);

    await desconectarNoAnki(fakes, conexaoDoTeste);
    await relogio.avancar(15_000);
    await expect(faixa(page)).toContainText('Conecte este navegador ao Anki');
    await page.getByRole('navigation', { name: 'Passos da configuração' }).getByRole('button', { name: /^Ligar a Conexão com o Anki/ }).click();

    await expect(page.locator('.bv-card #painel-pareamento')).toContainText('Conecte este navegador ao Anki');
    await expect(conectar(page)).toBeVisible();
    await expect(campo(page)).toHaveCount(0);
    await conectar(page).click();
    await expect(campo(page)).toBeFocused();
    await estadoFinalEm('os navegadores que a Conexão tem pareados', () => quantosPareados(fakes, conexaoDoTeste), 0);
  });
});
