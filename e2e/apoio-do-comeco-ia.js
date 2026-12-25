'use strict';

const { expect } = require('./fixtures');

const SCRIPTS = ['lib/voz/catalogo-comeco-ia.js', 'painel/painel-comeco-ia-estado.js', 'painel/painel-comeco-ia.js'];

async function injetarOComeco(page, extensao) {
  await page.addStyleTag({ url: extensao.url('painel/painel-comeco-ia.css') });
  for (const script of SCRIPTS) await page.addScriptTag({ url: extensao.url(script) });
}

async function prepararPagina(page, extensao, { largura = 1280, altura = 800, conexaoLigada = true } = {}) {
  await extensao.gravarStorage({ pm_plano_do_chatgpt_avisado: true });
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(extensao.url('painel.html'));
  if (conexaoLigada) await expect(page.locator('.shell-ponto')).toHaveAttribute('data-estado', 'ligada');
  await page.evaluate(() => document.fonts.ready);
}

const montarOComeco = page => page.evaluate(() => {
  const lugar = document.createElement('div');
  lugar.id = 'comeco-lugar';
  lugar.style.cssText = 'position:fixed;inset:0;overflow:auto;z-index:1000;background:var(--veio-bg)';
  for (const outro of document.body.children) outro.inert = true;
  document.body.append(lugar);
  const chamadas = { ligou: [], seguiu: 0 };
  const tela = globalThis.PerpetualMiner.ComecoDaIA.montar(lugar, {
    aoLigar: qual => chamadas.ligou.push(qual),
    aoSeguirSem: () => { chamadas.seguiu += 1; },
  });
  globalThis.comecoNoTeste = { chamadas, tela };
});

async function abrirOComeco(page, extensao, opcoes) {
  await prepararPagina(page, extensao, opcoes);
  await injetarOComeco(page, extensao);
  await montarOComeco(page);
}

const chamadas = page => page.evaluate(() => globalThis.comecoNoTeste.chamadas);
const desmontar = page => page.evaluate(() => globalThis.comecoNoTeste.tela.desmontar());

module.exports = { abrirOComeco, prepararPagina, injetarOComeco, montarOComeco, chamadas, desmontar };
