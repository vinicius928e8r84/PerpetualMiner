'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');

const INGLES = 'PerpetualMiner::Inglês';
const RUSSO = 'PerpetualMiner::Russo';
const NUMEROS = { palavras: 612, cartoes: 480, termos: 455, porCartao: 1.27, novos: 120, aprendendo: 4, recentes: 140, maduros: 216 };

const baralhos = page => page.locator('.shell-aba[data-aba="baralhos"]');
const azulejo = (page, posicao) => page.getByRole('group', { name: 'Idioma dos baralhos' }).getByRole('button').nth(posicao);
const aindaNaoExiste = page => baralhos(page).getByText('ainda não existe no Anki');

test('só o baralho que falta diz que é criado no primeiro envio; quando ele passa a existir, o aviso sai', async ({ page, extensao, fakes }) => {
  fakes.anki.definirBaralho(RUSSO, NUMEROS);
  await extensao.gravarStorage({ pm_anki_ja_conectou: true });
  await page.goto(extensao.url('painel.html#anki/baralhos'));

  await expect(baralhos(page).getByText(`O baralho “${INGLES}” ainda não existe no Anki. Ele é criado no primeiro envio; se você já tem outro, escolha-o em Ajustes de envio.`)).toBeVisible();

  await azulejo(page, 1).click();
  await expect(baralhos(page).locator('.anki-baralho')).toContainText(`Russo · ${RUSSO}`);
  await expect(aindaNaoExiste(page)).toHaveCount(0);

  await azulejo(page, 0).click();
  await expect(aindaNaoExiste(page)).toBeVisible();
  fakes.anki.definirBaralho(INGLES, NUMEROS);
  await page.getByRole('button', { name: 'Atualizar', exact: true }).click();
  await expect(azulejo(page, 0)).toContainText('612 palavras');
  await expect(aindaNaoExiste(page)).toHaveCount(0);
  await estadoFinal(extensao, { pm_anki_baralhos: { nomes: { en: INGLES, ru: RUSSO } } });
});
