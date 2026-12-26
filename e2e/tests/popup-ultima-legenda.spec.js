'use strict';

const { test, expect, botaoFlutuante, tocarVideo } = require('../fixtures');
const { estadoFinal } = require('../estado-final');

const FICOU_DE_FORA = 'A última legenda ficou de fora: a palavra nova é rara para o nível iniciante.';
const RARA = 'I see zebra';
const COMUM = 'I see love';
const LONGA = 'The old man left the house';
const GIRIA = 'She threw shade at him';
const CONHECIDAS = ['see', 'old', 'man', 'left', 'she', 'threw', 'shade', 'at', 'him'];

const legenda = (page, texto) => page.locator('#legenda').evaluate((no, valor) => { no.textContent = valor; }, texto);
const linha = popup => popup.getByText(FICOU_DE_FORA);
const interruptor = popup => popup.getByRole('switch', { name: 'Mineração automática em inglês' });

async function tocarALegenda({ page, paginas, extensao, fakes }, texto, nivel) {
  fakes.anki.definirVocabulario('en', CONHECIDAS);
  fakes.anki.espelharChave({ chave: 'sk-proj-chave-de-exemplo-9f3a', versao: 1, conta: 'dono', em: 1 });
  await extensao.gravarStorage({
    pm_auto_miner_settings: { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: false, dailyLimit: 20 } },
    ankiBridgePresets: { en: { nivel } },
  });
  await page.goto(paginas.url('player.html'));
  await expect(botaoFlutuante(page)).toBeVisible();
  await legenda(page, texto);
  await tocarVideo(page);
}

const ultimoEvento = (extensao, action, reason, texto) => estadoFinal(extensao, { pm_auto_miner_last_event: { action, reason, texto } });

async function abrirOPopup(context, extensao) {
  const popup = await context.newPage();
  await popup.goto(extensao.url('popup/popup.html'));
  await expect(interruptor(popup)).toBeChecked();
  return popup;
}

test('a palavra rara recusada no Iniciante aparece no popup, e sai quando a mineração automática é desligada', async ({ page, paginas, context, extensao, fakes }) => {
  await tocarALegenda({ page, paginas, extensao, fakes }, RARA, 'iniciante');
  await ultimoEvento(extensao, 'skip', 'fora_do_nivel', RARA);
  const popup = await abrirOPopup(context, extensao);
  await expect(linha(popup)).toBeVisible();

  await popup.locator('.popup-azulejo[data-idioma="en"] .veio-toggle').click();
  await expect(interruptor(popup)).not.toBeChecked();
  await expect(linha(popup)).toBeHidden();
  await estadoFinal(extensao, { pm_auto_miner_settings: { en: { enabled: false } } });
});

test('com o popup aberto, a linha entra com a recusa e sai quando o Nível muda', async ({ page, paginas, context, extensao, fakes }) => {
  await tocarALegenda({ page, paginas, extensao, fakes }, LONGA, 'iniciante');
  await ultimoEvento(extensao, 'skip', 'linha_longa', LONGA);
  const popup = await abrirOPopup(context, extensao);
  await expect(linha(popup)).toBeHidden();

  await legenda(page, RARA);
  await ultimoEvento(extensao, 'skip', 'fora_do_nivel', RARA);
  await expect(linha(popup)).toBeVisible();

  await extensao.gravarStorage({ ankiBridgePresets: { en: { nivel: 'avancado' } } });
  await expect(linha(popup)).toBeHidden();
});

test('a legenda minerada tira a linha do popup', async ({ page, paginas, context, extensao, fakes }) => {
  await tocarALegenda({ page, paginas, extensao, fakes }, RARA, 'iniciante');
  await ultimoEvento(extensao, 'skip', 'fora_do_nivel', RARA);
  const popup = await abrirOPopup(context, extensao);
  await expect(linha(popup)).toBeVisible();

  await legenda(page, COMUM);
  await ultimoEvento(extensao, 'saved', 'en_new_item', COMUM);
  await expect(linha(popup)).toBeHidden();
});

test('no Intermediário, a gíria recusada pelo nível não mostra a linha do Iniciante', async ({ page, paginas, context, extensao, fakes }) => {
  await tocarALegenda({ page, paginas, extensao, fakes }, GIRIA, 'intermediario');
  await ultimoEvento(extensao, 'skip', 'fora_do_nivel', GIRIA);
  const popup = await abrirOPopup(context, extensao);
  await expect(linha(popup)).toBeHidden();
});
