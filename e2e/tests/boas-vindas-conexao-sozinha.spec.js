'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal, estadoFinalEm } = require('../estado-final');
const { faixa, conectar, campo, confirmar, codigoNoAnki, quantosPareados, desconectarNoAnki } = require('../apoio-do-pareamento');
const path = require('path');

const itemDaLista = (page, nome) => page.getByRole('navigation', { name: 'Passos da configuração' }).getByRole('button', { name: new RegExp(`^${nome}`) });
const card = page => page.locator('.bv-card');
const botaoDoCard = (page, nome) => card(page).getByRole('button', { name: nome, exact: true });

async function abrirBoasVindas(page, extensao, passo) {
  await page.goto(extensao.url(`painel.html#boas-vindas/${passo}`));
  await expect(card(page).getByRole('heading', { level: 2 })).toBeVisible();
}

const avancarAte = (page, relogio, endereco) => expect.poll(async () => {
  await relogio.avancar(1000);
  return page.url();
}).toMatch(endereco);

test('passo 4: dois minutos sem resposta mostram o checklist e Baixar de novo, e a conferência segue sozinha', async ({ page, extensao, fakes, relogioParado }) => {
  await extensao.gravarStorage({ pm_abridor: { agoraNao: true } });
  fakes.anki.desligar();
  const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
  await abrirBoasVindas(page, extensao, 'anki');
  await expect(card(page).getByText('A Conexão com o Anki ainda não respondeu. Confira:')).toBeHidden();

  await relogio.avancar(120_000);

  await expect(card(page).getByText('A Conexão com o Anki ainda não respondeu. Confira:')).toBeVisible();
  await expect(card(page).locator('.pc-checklist li')).toHaveText([
    'O Anki está aberto?',
    'Você fechou o Anki e abriu de novo?',
    'A Conexão com o Anki está ativada em Ferramentas › Extensões?',
  ]);
  await expect(card(page).getByRole('link', { name: 'Baixar de novo' })).toBeVisible();
  expect((await extensao.lerStorage('pm_anki_ja_conectou')).pm_anki_ja_conectou ?? false).toBe(false);
  if (process.env.PM_EVIDENCE_DIR) await page.screenshot({ path: path.join(process.env.PM_EVIDENCE_DIR, 'boas-vindas-conexao-sem-resposta.png'), fullPage: true });

  fakes.anki.ligar();
  await relogio.avancar(15_000);
  await expect(page.locator('#bv4-status')).toHaveText(/^Achei o Anki/);
  await relogio.avancar(2000);
  await expect(page).toHaveURL(/#boas-vindas\/ia$/);
  await expect.poll(async () => (await extensao.lerStorage('pm_anki_ja_conectou')).pm_anki_ja_conectou).toBe(true);
});

test('passo 4: o Anki que abre sozinho é percebido em 2 s e a Boas-vindas segue para a chave sem clique (#1155, #1156, #1158)', async ({ page, extensao, fakes, relogioParado }) => {
  await extensao.gravarStorage({ pm_abridor: { agoraNao: true } });
  fakes.anki.desligar();
  const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
  await abrirBoasVindas(page, extensao, 'anki');
  await botaoDoCard(page, 'Já tenho').click();
  await expect(card(page)).toContainText('Abra o Anki. Assim que ele responder, a tela segue sozinha.');

  fakes.anki.ligar();
  await avancarAte(page, relogio, /#boas-vindas\/ia$/);
  await expect(itemDaLista(page, 'Ligar a Conexão com o Anki')).toHaveAccessibleName(/feito$/);
  await estadoFinal(extensao, { pm_anki_ja_conectou: true });
});

test('passo 4: quem volta a ele e vê o Anki cair e voltar também segue sozinho', async ({ page, extensao, fakes, relogioParado }) => {
  await extensao.gravarStorage({ pm_abridor: { agoraNao: true } });
  fakes.anki.desligar();
  const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
  await abrirBoasVindas(page, extensao, 'anki');
  await expect(card(page)).toContainText('Você já tem o Anki?');
  fakes.anki.ligar();
  await avancarAte(page, relogio, /#boas-vindas\/ia$/);

  await itemDaLista(page, 'Ligar a Conexão com o Anki').click();
  await relogio.avancar(5000);
  await expect(page).toHaveURL(/#boas-vindas\/anki$/);

  fakes.anki.desligar();
  await relogio.avancar(15_000);
  await expect(page.locator('#bv4-status')).toHaveText('Conexão com o Anki: desligada');
  fakes.anki.ligar();
  await avancarAte(page, relogio, /#boas-vindas\/ia$/);
  await estadoFinal(extensao, { pm_anki_ja_conectou: true });
});

async function ligarSemTerRespondido(page, extensao, fakes, relogio) {
  fakes.anki.desligar();
  await abrirBoasVindas(page, extensao, 'anki');
  await expect(card(page)).toContainText('Você já tem o Anki?');
  fakes.anki.ligar();
  await relogio.avancar(2000);
  await expect(page.locator('#bv4-passo-titulo')).toHaveText('Abrir o Anki sozinho');
  await expect(botaoDoCard(page, 'Permitir abrir o Anki')).toBeVisible();
}

async function continuaNoPassoDoAnki(page, relogio) {
  for (let i = 0; i < 5; i++) await relogio.avancar(2000);
  await expect(page).toHaveURL(/#boas-vindas\/anki$/);
  await expect(botaoDoCard(page, 'Permitir abrir o Anki')).toBeVisible();
}

test('passo 4: sem resposta a Abrir o Anki sozinho, a tela espera; depois de Agora não, segue', async ({ page, extensao, fakes, relogioParado }) => {
  const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
  await ligarSemTerRespondido(page, extensao, fakes, relogio);
  await continuaNoPassoDoAnki(page, relogio);

  await botaoDoCard(page, 'Agora não').click();
  await avancarAte(page, relogio, /#boas-vindas\/ia$/);
  await estadoFinal(extensao, { pm_anki_ja_conectou: true, pm_abridor: { agoraNao: true } });
});

test('passo 4: quem reabre a tela com o Anki já ligado e só então responde também segue', async ({ page, extensao, relogioParado }) => {
  const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
  await abrirBoasVindas(page, extensao, 'anki');
  await continuaNoPassoDoAnki(page, relogio);

  await botaoDoCard(page, 'Agora não').click();
  await avancarAte(page, relogio, /#boas-vindas\/ia$/);
  await estadoFinal(extensao, { pm_abridor: { agoraNao: true } });
});

test.describe('com o aviso do Chrome respondido pelo teste', () => {
  test.use({ permissaoDoAbridor: true });

  for (const [resposta, exemplo] of [['acha o Anki', 'achei'], ['não acha o Anki', 'nao_achei']]) {
    test(`passo 4: depois de Permitir, a tela segue quando o abridor ${resposta}`, async ({ page, extensao, fakes, relogioParado }) => {
      fakes.abridor.definir(exemplo);
      await page.addInitScript(() => {
        let dada = false;
        if (!globalThis.chrome?.permissions) return;
        chrome.permissions.contains = async () => dada;
        chrome.permissions.request = async () => { dada = true; return true; };
      });
      const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
      await ligarSemTerRespondido(page, extensao, fakes, relogio);
      await continuaNoPassoDoAnki(page, relogio);
      expect(fakes.abridor.pedidos()).toEqual([]);

      await botaoDoCard(page, 'Permitir abrir o Anki').click();
      await expect.poll(() => fakes.abridor.pedidos().map(p => p.mensagem.acao)).toEqual(['conferir']);
      await avancarAte(page, relogio, /#boas-vindas\/ia$/);
      await estadoFinal(extensao, { pm_anki_ja_conectou: true, pm_abridor: null });
    });
  }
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
    await extensao.gravarStorage({ pm_abridor: { agoraNao: true } });
    const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
    await page.goto(extensao.url('painel.html#boas-vindas/anki'));
    await expect(campo(page)).toBeFocused();
    await campo(page).fill(await codigoNoAnki(fakes, conexaoDoTeste));
    await confirmar(page).click();
    await avancarAte(page, relogio, /#boas-vindas\/ia$/);

    await desconectarNoAnki(fakes, conexaoDoTeste);
    await relogio.avancar(15_000);
    await expect(faixa(page)).toContainText('Conecte este navegador ao Anki');
    await page.getByRole('navigation', { name: 'Passos da configuração' }).getByRole('button', { name: /^Ligar a Conexão com o Anki/ }).click();
    await expect(page).toHaveURL(/#boas-vindas\/anki$/);
    await relogio.avancar(1000);

    await expect(page.locator('.bv-card #painel-pareamento')).toContainText('Conecte este navegador ao Anki');
    await expect(conectar(page)).toBeVisible();
    await expect(campo(page)).toHaveCount(0);
    await conectar(page).click();
    await expect(campo(page)).toBeFocused();
    await estadoFinalEm('os navegadores que a Conexão tem pareados', () => quantosPareados(fakes, conexaoDoTeste), 0);
  });
});
