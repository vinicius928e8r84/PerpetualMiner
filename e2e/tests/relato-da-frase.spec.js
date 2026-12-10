'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');

const AGORA = new Date('2026-09-18T12:00:00');
const A_FRASE = {
  id: 2, texto: 'You should take it for granted.', data: '18/09/2026', streaming: 'netflix', idioma: 'Inglês',
  keywords: ['take@4', 'it@6', 'for@8', 'granted@10', '|', 'should@2'], autoKeyword: false, status: 'exported',
  contexto: { fonte: 'netflix', titulo: 'A Série da Ana', detalhe: 'S01E02 · O episódio' },
};
const OUTRA_DO_HISTORICO = {
  id: 1, texto: 'Eu nunca vou esquecer aquela noite em Lisboa', data: '18/09/2026', streaming: 'youtube', idioma: 'Inglês',
  contexto: { fonte: 'youtube', titulo: 'Canal Secreto', detalhe: 'parte 2' },
};

const cartao = (page, texto) => page.locator('#frases-lista .veio-frase').filter({ hasText: texto });
const inseto = (page, texto) => cartao(page, texto).getByRole('button', { name: 'Reportar um problema nesta frase' });
const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });
const opacidade = local => local.evaluate(el => getComputedStyle(el.closest('.veio-frase__acoes')).opacity);

async function abrirFrases(page, extensao) {
  await extensao.gravarStorage({ frases: [A_FRASE, OUTRA_DO_HISTORICO] });
  await page.clock.setFixedTime(AGORA);
  await page.goto(extensao.url('painel.html#frases'));
  await expect(cartao(page, A_FRASE.texto)).toBeVisible();
}

test.describe('Reportar uma Frase da lista', () => {
  // Exceção de teste: sem-estado-guardado — só mostra o inseto e abre a caixinha; o que o relato leva é provado no teste do envio.
  test('o inseto está entre as ações do cartão, aparece com o mouse e com o foco do teclado, e um clique abre a caixinha', async ({ page, extensao }) => {
    await abrirFrases(page, extensao);
    await page.mouse.move(0, 0);
    const acoes = cartao(page, A_FRASE.texto).locator('.veio-frase__acoes button');
    expect(await acoes.evaluateAll(botoes => botoes.map(botao => botao.getAttribute('aria-label')))).toEqual(
      ['Editar texto', 'Editar contexto', 'Copiar frase', 'Reportar um problema nesta frase', 'Apagar frase']);
    await expect.poll(() => opacidade(inseto(page, A_FRASE.texto))).toBe('0');

    await cartao(page, A_FRASE.texto).hover();
    await expect.poll(() => opacidade(inseto(page, A_FRASE.texto))).toBe('1');
    await page.mouse.move(0, 0);
    await expect.poll(() => opacidade(inseto(page, A_FRASE.texto))).toBe('0');

    await cartao(page, A_FRASE.texto).getByRole('button', { name: 'Copiar frase' }).focus();
    await page.keyboard.press('Tab');
    await expect(inseto(page, A_FRASE.texto)).toBeFocused();
    await expect.poll(() => opacidade(inseto(page, A_FRASE.texto))).toBe('1');
    expect(await inseto(page, A_FRASE.texto).evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');

    await inseto(page, A_FRASE.texto).click();
    await expect(caixinha(page)).toBeVisible();
    await expect(caixinha(page).getByRole('textbox', { name: 'O que aconteceu?' })).toBeFocused();
  });

  test('o relato diz frase-da-lista, a parte pública só traz valores de lista e a privada traz a Frase, sem nenhuma outra do Histórico', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await abrirFrases(page, extensao);
    await cartao(page, A_FRASE.texto).hover();
    await inseto(page, A_FRASE.texto).click();
    await enviar(page).click();

    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    expect(corpo.publico).toMatchObject({
      tela: 'painel/frases', por: 'frase-da-lista',
      frase: { fonte: 'netflix', idioma: 'en', palavra: 'termo', estado: 'enviada', termos: 2 },
    });
    expect(corpo.privado.frase).toEqual({ texto: A_FRASE.texto, palavras: ['take it for granted', 'should'], contexto: A_FRASE.contexto });

    const publico = JSON.stringify(corpo.publico);
    for (const daFrase of [A_FRASE.texto, 'granted', 'A Série da Ana', 'S01E02']) expect(publico).not.toContain(daFrase);
    const tudo = JSON.stringify(corpo);
    for (const daOutra of [OUTRA_DO_HISTORICO.texto, 'Lisboa', 'Canal Secreto']) expect(tudo).not.toContain(daOutra);
    await expect(page.locator('.veio-toast', { hasText: 'Relato enviado' })).toBeVisible();
    await estadoFinal(extensao, { frases: [A_FRASE, OUTRA_DO_HISTORICO], pm_relato_consentido: true });
  });

  test('o inseto do Painel continua dizendo lugar-fixo, sem Frase', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await abrirFrases(page, extensao);
    await page.getByRole('button', { name: /Reportar bug/ }).click();
    await enviar(page).click();

    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    expect(corpo.publico.por).toBe('lugar-fixo');
    expect(corpo.publico).not.toHaveProperty('frase');
    expect(corpo.privado).not.toHaveProperty('frase');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });
});
