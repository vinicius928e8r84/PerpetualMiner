'use strict';

const fs = require('fs');
const path = require('path');

const { test, expect } = require('../fixtures');

const DIAS_COM_FRASE = [
  '2025-11-05', '2025-11-05',
  '2026-03-10', '2026-03-10', '2026-08-03', '2026-08-03', '2026-08-20', '2026-08-31',
  '2026-09-07', '2026-09-08', '2026-09-08', '2026-09-10', '2026-09-13',
  '2026-09-14', '2026-09-16', '2026-09-16',
];

const frasesDe = dias => dias.map((dia, i) => ({
  id: new Date(`${dia}T10:00:00`).getTime() + i,
  texto: `Sentence number ${i + 1} about the harbour.`,
  data: dia.split('-').reverse().join('/'),
  streaming: 'netflix',
  idioma: 'Inglês',
}));
const SEM_DATA = { id: 7, texto: 'An old sentence without a date.', streaming: 'netflix', idioma: 'Inglês' };
const HISTORICO = [...frasesDe(DIAS_COM_FRASE), SEM_DATA];

const ligarOProgresso = page => page.addInitScript(() => {
  globalThis.PerpetualMiner = globalThis.PerpetualMiner || {};
  Object.defineProperty(globalThis.PerpetualMiner, 'PROGRESSO_LIGADO', { get: () => true, set: () => {} });
});

const DO_RESTO_DO_PAINEL = /^(http:\/\/127\.0\.0\.1:8766\/|about:srcdoc)/;

const guardarOsErros = (page) => {
  const erros = [];
  page.on('pageerror', erro => erros.push(erro.message));
  page.on('console', (mensagem) => {
    if (mensagem.type() === 'error' && !DO_RESTO_DO_PAINEL.test(mensagem.location().url)) erros.push(mensagem.text());
  });
  return erros;
};

const item = page => page.locator('.shell-lateral').getByRole('link', { name: 'Progresso', exact: true });
const aba = (page, nome) => page.locator('label.veio-segmentado__opcao').filter({ hasText: new RegExp(`^${nome}$`) });
const titulo = page => page.locator('#progresso-periodo');
const doPeriodo = page => page.locator('#progresso-total');
const comparacao = page => page.locator('#progresso-comparacao');
const mapa = page => page.getByRole('group', { name: /^Mapa de \d{4}, dia a dia$/ });
const lerFrases = extensao => extensao.frases();

async function abrirOProgresso({ page, extensao, relogioParado }, frases = HISTORICO) {
  const erros = guardarOsErros(page);
  await ligarOProgresso(page);
  await relogioParado();
  await extensao.gravarStorage({ frases });
  await page.goto(extensao.url('painel.html#progresso'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Progresso');
  return erros;
}

test('desligado: o Painel não tem a aba, e o endereço dela abre Frases', async ({ page, extensao }) => {
  await extensao.gravarStorage({ frases: HISTORICO });
  await page.goto(extensao.url('painel.html#progresso'));

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Frases mineradas');
  await expect(page.locator('#shell-total')).toHaveText('17');
  await expect(page.locator('.shell-topo').getByRole('link')).toHaveCount(2);
  await expect(page.locator('[data-area="progresso"]')).toHaveCount(0);
  expect(await lerFrases(extensao)).toHaveLength(17);
});

test('o total da aba é o da lista de Frases, e a Frase apagada sai dos dois', async ({ page, extensao, relogioParado }) => {
  const erros = await abrirOProgresso({ page, extensao, relogioParado });
  await expect(page.locator('#progresso-historico')).toHaveText('17 frases no Histórico · 1 sem data, fora do mapa');
  await expect(page.locator('#shell-total')).toHaveText('17');

  await extensao.gravarStorage({ frases: HISTORICO.slice(0, -2) });
  await expect(page.locator('#progresso-historico')).toHaveText('15 frases no Histórico');
  await expect(page.locator('#shell-total')).toHaveText('15');
  await expect(doPeriodo(page)).toHaveText('2');
  expect(await lerFrases(extensao)).toHaveLength(15);
  expect(erros).toEqual([]);
});

test('Semana, Mês e Ano mostram as Frases do período contra o anterior', async ({ page, extensao, relogioParado }) => {
  const erros = await abrirOProgresso({ page, extensao, relogioParado });
  await expect(titulo(page)).toHaveText('14 a 20 de setembro');
  await expect(doPeriodo(page)).toHaveText('3');
  await expect(comparacao(page)).toHaveText('Esta semana ainda não acabou.');

  await aba(page, 'Mês').click();
  await expect(titulo(page)).toHaveText('Setembro de 2026');
  await expect(doPeriodo(page)).toHaveText('8');
  await expect(comparacao(page)).toHaveText('4 a mais que no mês anterior.');

  await aba(page, 'Ano').click();
  await expect(titulo(page)).toHaveText('2026');
  await expect(doPeriodo(page)).toHaveText('14');
  await expect(comparacao(page)).toHaveText('12 a mais que no ano anterior.');

  await page.getByRole('button', { name: 'Período anterior' }).click();
  await expect(titulo(page)).toHaveText('2025');
  await expect(comparacao(page)).toHaveText('É o primeiro ano com frases.');
  expect(await lerFrases(extensao)).toHaveLength(17);
  expect(erros).toEqual([]);
});

test('só com o teclado: troca o período, anda no tempo e escolhe a semana e o mês no mapa, sem perder o foco', async ({ page, extensao, relogioParado }) => {
  await abrirOProgresso({ page, extensao, relogioParado });
  await item(page).focus();
  await page.keyboard.press('Enter');

  await page.getByRole('radio', { name: 'Semana' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Mês' })).toBeFocused();
  await expect(titulo(page)).toHaveText('Setembro de 2026');

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Período anterior' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(titulo(page)).toHaveText('Agosto de 2026');
  await expect(page.getByRole('button', { name: 'Período anterior' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(titulo(page)).toHaveText('Setembro de 2026');
  await expect(page.getByRole('button', { name: 'Próximo período' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Próximo período' })).toHaveAttribute('aria-disabled', 'true');

  await page.keyboard.press('Tab');
  await expect(mapa(page).getByRole('button', { name: 'Setembro: 8 frases' })).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(titulo(page)).toHaveText('Agosto de 2026');
  await expect(mapa(page).getByRole('button', { name: 'Agosto: 4 frases' })).toBeFocused();

  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('radio', { name: 'Semana' })).toBeChecked();
  await expect(titulo(page)).toHaveText('24 a 30 de agosto');
  await expect(mapa(page).getByRole('button', { name: '24 a 30 de agosto: 0 frases' })).toBeFocused();
  expect(await lerFrases(extensao)).toHaveLength(17);
});

test('perfil novo e ano sem Frase têm tela própria, sem mapa e sem número zerado', async ({ page, extensao, relogioParado }) => {
  const erros = await abrirOProgresso({ page, extensao, relogioParado }, []);
  await expect(page.locator('.progresso-vazio')).toHaveText('O mapa do seu ano fica aquiCada dia com frases mineradas acende um quadrado.');
  await expect(mapa(page)).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Semana' })).toHaveCount(0);

  await extensao.gravarStorage({ frases: frasesDe(['2025-11-05', '2025-11-05']) });
  await expect(page.locator('.progresso-vazio')).toHaveText('Nenhuma frase em 2026As frases dos outros anos continuam guardadas.Ver 2025');
  await expect(mapa(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver 2025' }).click();
  await expect(page.getByRole('radio', { name: 'Ano' })).toBeFocused();
  await expect(titulo(page)).toHaveText('2025');
  await expect(doPeriodo(page)).toHaveText('2');
  await expect(mapa(page)).toBeVisible();

  await extensao.gravarStorage({ frases: [SEM_DATA] });
  await expect(page.locator('.progresso-vazio')).toContainText('sem data');
  expect(await lerFrases(extensao)).toEqual([SEM_DATA]);
  expect(erros).toEqual([]);
});

test('a aba não pede nada ao Anki, à IA nem à rede', async ({ page, extensao, relogioParado }) => {
  await abrirOProgresso({ page, extensao, relogioParado });
  await expect(doPeriodo(page)).toHaveText('3');
  await page.waitForLoadState('networkidle');
  const pedidos = [];
  page.on('request', pedido => { if (!/^(chrome-extension|data|blob):/.test(pedido.url())) pedidos.push(pedido.url()); });
  await aba(page, 'Ano').click();
  await page.getByRole('button', { name: 'Período anterior' }).click();
  await expect(titulo(page)).toHaveText('2025');
  expect(pedidos).toEqual([]);
  expect(await lerFrases(extensao)).toHaveLength(17);
});

for (const [largura, altura] of [[390, 844], [1280, 800]]) {
  for (const tema of ['light', 'dark']) {
    test(`a ${largura} no tema ${tema}, o mapa cabe na largura e os dias se distinguem`, async ({ page, extensao, relogioParado }, testInfo) => {
      await page.setViewportSize({ width: largura, height: altura });
      await page.emulateMedia({ colorScheme: tema });
      const erros = await abrirOProgresso({ page, extensao, relogioParado });
      await expect(mapa(page)).toBeVisible();

      const medidas = await page.evaluate(() => {
        const conteudo = document.querySelector('.shell-conteudo');
        const dia = [...document.querySelectorAll('.progresso-dia[data-dia="2026-09-16"]')].find(no => no.offsetParent);
        return { sobra: conteudo.scrollWidth - conteudo.clientWidth, dia: dia.getBoundingClientRect().width };
      });
      expect(medidas.sobra).toBeLessThanOrEqual(0);
      expect(medidas.dia).toBeGreaterThanOrEqual(10);
      expect(erros).toEqual([]);

      const pasta = process.env.PM_PRINTS || testInfo.outputDir;
      fs.mkdirSync(pasta, { recursive: true });
      await page.screenshot({ path: path.join(pasta, `progresso-${largura}-${tema}.png`) });
      expect(await lerFrases(extensao)).toHaveLength(17);
    });
  }
}
