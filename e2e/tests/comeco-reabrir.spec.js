'use strict';

const fs = require('fs');
const path = require('path');
const { test, expect, comOSistema, SISTEMAS } = require('../fixtures');
const { estadoFinal, estadoFinalEm } = require('../estado-final');

const ARQUIVOS = [
  'lib/voz/catalogo-comeco-anki.js',
  'lib/voz/catalogo-comeco-reabrir.js',
  'painel/painel-comeco-anki-estado.js',
  'painel/painel-comeco-anki-reabrir.js',
  'painel/painel-comeco-anki-codigo.js',
  'painel/painel-comeco-anki.js',
];
const CASOS = [
  { nome: 'Windows', sistema: SISTEMAS.WINDOWS, reabrir: 'O Anki já estava aberto? Depois do Sim, feche e abra de novo. Eu percebo sozinho.' },
  { nome: 'Mac', sistema: SISTEMAS.MAC, reabrir: 'Depois do Sim, feche o Anki e abra de novo. Eu percebo sozinho.' },
].flatMap(caso => [390, 1280].map(largura => ({ ...caso, largura })));

test.use({ pareada: false });

const tela = page => page.locator('#comeco-reabrir-teste');
const frase = page => tela(page).getByRole('heading');

async function abrirEBaixar(page, extensao, largura) {
  await page.setViewportSize({ width: largura, height: 800 });
  await page.goto(extensao.url('painel.html#frases'));
  await page.addStyleTag({ url: extensao.url('painel/painel-comeco-anki.css') });
  for (const arquivo of ARQUIVOS) await page.addScriptTag({ url: extensao.url(arquivo) });
  await page.evaluate(() => {
    for (const irmao of document.body.children) irmao.style.display = 'none';
    const lugar = document.createElement('main');
    lugar.id = 'comeco-reabrir-teste';
    document.body.append(lugar);
    const { ComecoDoAnki, PecaDoCodigo } = globalThis.PerpetualMiner;
    ComecoDoAnki.montar(lugar, { conectar: PecaDoCodigo });
  });
  await tela(page).getByRole('button', { name: 'Já tenho', exact: true }).click();
  const baixado = page.waitForEvent('download');
  await tela(page).getByRole('link', { name: 'Baixar o arquivo' }).click();
  await baixado;
}

async function fotografar(page, nome) {
  const pasta = process.env.PM_CAPTURAS;
  if (!pasta) return;
  fs.mkdirSync(pasta, { recursive: true });
  await page.screenshot({ path: path.join(pasta, `${nome}.png`) });
}

for (const { nome, sistema, reabrir, largura } of CASOS) {
  test(`no ${nome}, em ${largura}: o aviso de reabrir fica por 5 minutos e a tela segue sozinha`, async ({ page, extensao, fakes, relogioParado }) => {
    await relogioParado();
    await comOSistema(page, sistema);
    fakes.anki.desligar();
    await abrirEBaixar(page, extensao, largura);

    await expect(frase(page)).toHaveText('Abra o arquivo baixado e clique em Sim.');
    await expect(tela(page).getByText(reabrir)).toBeVisible();
    await expect(tela(page).getByRole('button')).toHaveText(['Agora não']);
    await expect(tela(page).locator('summary', { hasText: 'O arquivo não abriu?' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await fotografar(page, `reabrir-1-${nome}-${largura}`);

    await page.clock.runFor(5 * 60_000);
    await expect(frase(page)).toHaveText('Ainda não achei o Anki. Ele está aberto?');
    await expect(tela(page).getByText(reabrir)).toBeVisible();
    await fotografar(page, `reabrir-2-demorou-${nome}-${largura}`);

    fakes.anki.ligar();
    await expect.poll(async () => {
      await page.clock.runFor(2000);
      return frase(page).textContent();
    }).toBe('Achei o seu Anki. Falta conectar.');
    await expect(tela(page).getByText(reabrir)).toBeHidden();
    await estadoFinal(extensao, { pm_anki_ja_conectou: true });
    await estadoFinalEm('os navegadores pareados', () => fakes.anki.pareamento.pareados().size, 0);
  });
}
