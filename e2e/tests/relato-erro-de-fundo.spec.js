'use strict';

const path = require('path');
const { pathToFileURL } = require('url');
const { test, expect } = require('../fixtures');
const { estadoFinalEm } = require('../estado-final');

const UMA_HORA = 60 * 60 * 1000;
const ERRO_ANTIGO = { id: 'e-a001', contexto: 'painel', nome: 'TypeError', arquivo: 'painel/painel-anki-previa.js', linha: 81, vezes: 4, mensagem: 'x', quando: Date.now() - UMA_HORA };
const ARQUIVO_DO_ERRO_NOVO = 'lib/idioma.js';
const LINHA_DO_ERRO_NOVO = 26;

const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });

const lancarNoServiceWorker = extensao => extensao.serviceWorker.evaluate(({ arquivo, linha }) => {
  const erro = new Error('falha ligada ao relato');
  erro.stack = `Error: falha ligada ao relato\n    at f (${chrome.runtime.getURL(arquivo)}:${linha}:5)`;
  setTimeout(() => { throw erro; }, 0);
}, { arquivo: ARQUIVO_DO_ERRO_NOVO, linha: LINHA_DO_ERRO_NOVO });

const ANTIGO_NO_ANEL = 'painel/painel-anki-previa.js:81';
const NOVO_NO_ANEL = `${ARQUIVO_DO_ERRO_NOVO}:${LINHA_DO_ERRO_NOVO}`;
const anel = extensao => async () => ((await extensao.lerStorage(['pm_log_erros'])).pm_log_erros ?? []).map(({ arquivo, linha }) => `${arquivo}:${linha}`);

const DO_PAINEL = {
  nome: 'no Painel',
  async abrir(page, extensao) {
    await page.goto(extensao.url('painel.html#anki/ajustes'));
    await page.getByRole('button', { name: /Reportar bug/ }).click();
  },
};
const DO_POPUP = {
  nome: 'no popup',
  async abrir(page, extensao) {
    await page.setViewportSize({ width: 340, height: 600 });
    await page.goto(extensao.url('popup/popup.html'));
    await page.getByRole('banner').getByRole('button', { name: 'Reportar' }).click();
  },
};
const DA_FOTO = {
  nome: 'em Minerar de uma foto',
  async abrir(page, extensao) {
    await page.goto(extensao.url('bookreader/bookreader.html'));
    await page.locator('header.foto-topo').getByRole('button', { name: 'Reportar', exact: true }).click();
  },
};
const DO_VIDEO = {
  nome: 'no vídeo',
  async abrir(page, extensao, paginas) {
    await page.goto(paginas.url('player.html'));
    const minerar = page.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true });
    await expect(minerar).toBeVisible();
    await minerar.hover();
    await page.locator('perpetualminer-overlay .pm-fixo').click();
  },
};

async function relatar({ tela, page, extensao, paginas, fakes, quebrarDepoisDeAbrir, numero = 1 }) {
  await extensao.gravarStorage({ pm_relato_consentido: true, pm_log_erros: [ERRO_ANTIGO] });
  await tela.abrir(page, extensao, paginas);
  await expect(caixinha(page)).toBeVisible();
  if (quebrarDepoisDeAbrir) {
    await lancarNoServiceWorker(extensao);
    await estadoFinalEm('o anel com o erro antigo e o novo', anel(extensao), [ANTIGO_NO_ANEL, NOVO_NO_ANEL]);
  }
  await enviar(page).click();
  await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(numero);
  return fakes.relatos.relatosRecebidos()[numero - 1].corpo;
}

test.describe('O relato marca cada erro como de fundo ou ligado ao que a pessoa relata', () => {
  for (const tela of [DO_PAINEL, DO_POPUP, DA_FOTO, DO_VIDEO]) {
    test(`${tela.nome}, o erro de antes do clique em Reportar vai como de fundo, e o que acontece com a caixinha aberta, como ligado`, async ({ page, extensao, paginas, fakes }) => {
      const corpo = await relatar({ tela, page, extensao, paginas, fakes, quebrarDepoisDeAbrir: true });

      expect(corpo.formato).toBe(2);
      expect(corpo.publico.erros.map(({ arquivo, linha, fundo }) => ({ arquivo, linha, fundo }))).toEqual([
        { arquivo: 'painel/painel-anki-previa.js', linha: 81, fundo: true },
        { arquivo: ARQUIVO_DO_ERRO_NOVO, linha: LINHA_DO_ERRO_NOVO, fundo: false },
      ]);
      await estadoFinalEm('o anel depois do relato', anel(extensao), [ANTIGO_NO_ANEL, NOVO_NO_ANEL]);
    });
  }

  test('sem nenhum erro depois do clique, o erro antigo do anel vai como de fundo', async ({ page, extensao, paginas, fakes }) => {
    const corpo = await relatar({ tela: DO_PAINEL, page, extensao, paginas, fakes, quebrarDepoisDeAbrir: false });

    expect(corpo.publico.erros).toEqual([expect.objectContaining({ arquivo: 'painel/painel-anki-previa.js', linha: 81, vezes: 4, fundo: true })]);
    await estadoFinalEm('o anel depois do relato', anel(extensao), [ANTIGO_NO_ANEL]);
  });

  test('de ponta a ponta, o relato da extensão chega ao Worker de verdade: o erro de fundo não junta pessoas diferentes, e o erro ligado junta', async ({ page, extensao, paginas, fakes }) => {
    const { umWorker, REPO_PUBLICO } = await import(pathToFileURL(path.join(__dirname, '..', '..', 'relato', 'worker', 'test', 'falsos.mjs')));
    const { enviar: enviarAoWorker, github } = umWorker();
    const outraPessoa = (corpo, numero) => ({ ...corpo, instalacao: `22222222-2222-4333-8444-${String(numero).padStart(12, '0')}` });
    const issuesAbertas = () => github.chamadas.filter(({ metodo, caminho }) => metodo === 'POST' && caminho === `/repos/${REPO_PUBLICO}/issues`).length;

    const soDeFundo = await relatar({ tela: DO_PAINEL, page, extensao, paginas, fakes, quebrarDepoisDeAbrir: false });
    const primeira = await enviarAoWorker(soDeFundo);
    const segunda = await enviarAoWorker(outraPessoa(soDeFundo, 2));
    expect([primeira.status, segunda.status]).toEqual([201, 201]);
    expect(issuesAbertas()).toBe(2);

    await page.reload();
    const comLigado = await relatar({ tela: DO_PAINEL, page, extensao, paginas, fakes, quebrarDepoisDeAbrir: true, numero: 2 });
    const terceira = await enviarAoWorker(outraPessoa(comLigado, 3));
    const quarta = await enviarAoWorker(outraPessoa(comLigado, 4));
    expect([terceira.status, quarta.status]).toEqual([201, 200]);
    expect(quarta.corpo.repetido).toBe(true);
    expect(issuesAbertas()).toBe(3);
    await estadoFinalEm('o anel depois do segundo relato', anel(extensao), [ANTIGO_NO_ANEL, NOVO_NO_ANEL]);
  });
});
