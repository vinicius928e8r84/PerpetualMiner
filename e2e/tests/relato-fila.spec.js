'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { adiantarORelogioDoServiceWorker } = require('../relogio-parado');

const CHAVE = 'pm_relatos_guardados';
const ALARME = 'pm-relatos-guardados';

const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const itemDoRelato = page => page.getByRole('button', { name: /Reportar bug/ });
const selo = page => page.locator('#relato-selo');
const faixa = page => page.locator('#relato-faixa');
const tentarAgora = page => faixa(page).getByRole('button', { name: 'Tentar agora' });
const avisoDeGuardado = page => page.locator('.veio-toast', { hasText: 'Relato guardado. Sai sozinho quando a internet voltar.' });

async function abrirOPainel(page, extensao) {
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await page.goto(extensao.url('painel.html#frases'));
  await expect(itemDoRelato(page)).toBeVisible();
}

async function relatar(page, descricao) {
  await itemDoRelato(page).click();
  await caixinha(page).getByRole('textbox', { name: 'O que aconteceu?' }).fill(descricao);
  await caixinha(page).getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(caixinha(page)).toHaveCount(0);
}

const descricoesRecebidas = fakes => fakes.relatos.relatosRecebidos().map(({ corpo }) => corpo.descricao);
const descricoesGuardadas = async extensao => ((await extensao.lerStorage([CHAVE]))[CHAVE]?.relatos ?? []).map(({ corpo }) => corpo.descricao);

const dispararOAlarmeJa = extensao => extensao.serviceWorker.evaluate(nome => chrome.alarms.create(nome, { when: Date.now() + 100 }), ALARME);
const esperarATrancaDaFilaSoltar = extensao => extensao.serviceWorker.evaluate(() => navigator.locks.request('pm-relatos-guardados', () => {}));

test.describe('Relato guardado sem internet', () => {
  test('sem rede o relato fica guardado, o selo mostra 1 e o Painel mostra "1 relato guardado · Tentar agora"', async ({ page, extensao, fakes }) => {
    fakes.relatos.cortarARede();
    await abrirOPainel(page, extensao);
    await expect(selo(page)).toBeHidden();
    await expect(faixa(page)).toHaveCount(0);

    await relatar(page, 'sem internet');

    await expect(avisoDeGuardado(page)).toBeVisible();
    await expect(page.locator('.veio-toast', { hasText: 'Não deu para enviar agora' })).toHaveCount(0);
    await expect(selo(page)).toHaveText('1');
    await expect(faixa(page)).toContainText('1 relato guardado');
    await expect(tentarAgora(page)).toBeVisible();
    await expect(itemDoRelato(page)).toHaveAccessibleDescription('1 relato guardado');
    await expect.poll(() => descricoesGuardadas(extensao)).toEqual(['sem internet']);
    await estadoFinal(extensao, { [CHAVE]: { esperarAte: null } });
  });

  test('com a rede de volta a fila sai sozinha, na ordem em que foi feita, e o selo some', async ({ page, extensao, fakes, context }) => {
    fakes.relatos.cortarARede();
    await abrirOPainel(page, extensao);
    await context.setOffline(true);
    await relatar(page, 'primeiro');
    await relatar(page, 'segundo');
    await expect(selo(page)).toHaveText('2');
    await expect(faixa(page)).toContainText('2 relatos guardados');
    const tentativas = descricoesRecebidas(fakes).length;

    fakes.relatos.devolverARede();
    await context.setOffline(false);

    await expect(selo(page)).toBeHidden();
    await expect(faixa(page)).toHaveCount(0);
    expect(descricoesRecebidas(fakes).slice(tentativas)).toEqual(['primeiro', 'segundo']);
    await estadoFinal(extensao, { [CHAVE]: { relatos: [] } });
  });

  test('"Tentar agora" manda a fila na hora', async ({ page, extensao, fakes }) => {
    fakes.relatos.cortarARede();
    await abrirOPainel(page, extensao);
    await relatar(page, 'à mão');
    await expect(selo(page)).toHaveText('1');
    const tentativas = descricoesRecebidas(fakes).length;

    fakes.relatos.devolverARede();
    await tentarAgora(page).click();

    await expect(selo(page)).toBeHidden();
    expect(descricoesRecebidas(fakes).slice(tentativas)).toEqual(['à mão']);
    await estadoFinal(extensao, { [CHAVE]: { relatos: [] } });
  });

  test('o alarme manda a fila sem ninguém fazer nada', async ({ page, extensao, fakes }) => {
    fakes.relatos.cortarARede();
    await abrirOPainel(page, extensao);
    await relatar(page, 'pelo alarme');
    await expect(selo(page)).toHaveText('1');
    await expect.poll(() => extensao.serviceWorker.evaluate(nome => chrome.alarms.get(nome).then(alarme => alarme?.periodInMinutes ?? null), ALARME)).toBe(15);
    const tentativas = descricoesRecebidas(fakes).length;

    fakes.relatos.devolverARede();
    await dispararOAlarmeJa(extensao);

    await expect(selo(page)).toBeHidden();
    expect(descricoesRecebidas(fakes).slice(tentativas)).toEqual(['pelo alarme']);
    await estadoFinal(extensao, { [CHAVE]: { relatos: [] } });
    await expect.poll(() => extensao.serviceWorker.evaluate(nome => chrome.alarms.get(nome).then(alarme => alarme ?? null), ALARME)).toBeNull();
  });

  test('429 com tentarDepoisDe: nada sai antes do prazo, nem pelo "Tentar agora"', async ({ page, extensao, fakes }) => {
    fakes.relatos.responder('limite');
    await abrirOPainel(page, extensao);
    await relatar(page, 'no limite');
    await expect(avisoDeGuardado(page)).toBeVisible();
    await expect(selo(page)).toHaveText('1');
    const { relatos: [{ id }], esperarAte } = (await extensao.lerStorage([CHAVE]))[CHAVE];
    expect(esperarAte - Date.now()).toBeGreaterThan(3_500_000);
    expect(esperarAte - Date.now()).toBeLessThanOrEqual(3_600_000);
    expect(id).toEqual(expect.any(String));
    expect(descricoesRecebidas(fakes)).toEqual(['no limite']);

    await tentarAgora(page).click();
    await esperarATrancaDaFilaSoltar(extensao);
    expect(descricoesRecebidas(fakes)).toEqual(['no limite']);
    await expect(selo(page)).toHaveText('1');

    await adiantarORelogioDoServiceWorker(extensao.serviceWorker, 3_599_000);
    await tentarAgora(page).click();
    await esperarATrancaDaFilaSoltar(extensao);
    expect(descricoesRecebidas(fakes)).toEqual(['no limite']);

    await adiantarORelogioDoServiceWorker(extensao.serviceWorker, 2_000);
    await tentarAgora(page).click();
    await expect(selo(page)).toBeHidden();
    expect(descricoesRecebidas(fakes)).toEqual(['no limite', 'no limite']);
    await estadoFinal(extensao, { [CHAVE]: { relatos: [], esperarAte: null } });
  });

  test('400: o relato recusado por formato sai da fila e não volta', async ({ page, extensao, fakes }) => {
    fakes.relatos.cortarARede();
    await abrirOPainel(page, extensao);
    await relatar(page, 'malformado');
    await expect(selo(page)).toHaveText('1');
    const tentativas = descricoesRecebidas(fakes).length;

    fakes.relatos.devolverARede();
    fakes.relatos.responder('formato');
    await tentarAgora(page).click();

    await expect(selo(page)).toBeHidden();
    await esperarATrancaDaFilaSoltar(extensao);
    expect(descricoesRecebidas(fakes).slice(tentativas)).toEqual(['malformado']);
    await estadoFinal(extensao, { [CHAVE]: { relatos: [] } });
  });

  test('o 21º relato tira o mais velho', async ({ page, extensao, fakes }) => {
    const guardado = n => ({ id: `r${n}`, corpo: { formato: 1, instalacao: '11111111-2222-4333-8444-555555555555', publico: {}, privado: {}, descricao: `r${n}` } });
    await extensao.gravarStorage({ [CHAVE]: { relatos: Array.from({ length: 20 }, (_, n) => guardado(n + 1)), esperarAte: null } });
    fakes.relatos.cortarARede();
    await abrirOPainel(page, extensao);
    await expect(selo(page)).toHaveText('20');

    await relatar(page, 'r21');

    await expect.poll(async () => (await descricoesGuardadas(extensao)).at(-1)).toBe('r21');
    const guardadas = await descricoesGuardadas(extensao);
    expect([guardadas.length, guardadas[0]]).toEqual([20, 'r2']);
    await expect(selo(page)).toHaveText('20');
    await estadoFinal(extensao, { [CHAVE]: { esperarAte: null } });
  });
});
