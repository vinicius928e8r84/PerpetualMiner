'use strict';

const { test, expect, botaoFlutuante } = require('../fixtures');

const FALA = 'The lighthouse keeper never left the island.';
const URL_DO_PLAYER = 'https://www.exemplo-de-player.com/aula/1';

const TEXTO_DA_PAGINA = 'Acompanhe os placares mais recentes e os próximos jogos';

const pagina = (corpo, fora = '') => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Aula de teste</title>
  <style>
    body { margin: 0; background: #111; font-family: sans-serif; color: #fff; }
    .player { position: relative; width: 640px; height: 360px; margin: 24px; }
    video { width: 640px; height: 360px; background: #000; display: block; }
    .no-alto { position: absolute; left: 12px; top: 12px; font-size: 18px; }
    .na-base { position: absolute; left: 0; right: 0; bottom: 36px; text-align: center; font-size: 22px; }
    .no-rodape { position: absolute; left: 0; right: 0; bottom: 4px; text-align: center; font-size: 28px; }
    .faixa-do-selo { position: absolute; left: 0; right: 0; bottom: 0; display: flex; padding: 0 12px 12px; pointer-events: none; }
    .selo { pointer-events: auto; background: rgba(0, 0, 0, .8); padding: 2px 6px; border-radius: 2px; font-size: 13px; }
    .da-pagina { position: absolute; left: 24px; top: 300px; font-size: 20px; }
  </style>
</head>
<body><div class="player"><video muted></video>${corpo}</div>${fora}</body>
</html>`;

const textos = async extensao => (await extensao.frases()).map(f => f.texto);

async function abrirOPlayer(page, corpo, fora) {
  await page.route('https://www.exemplo-de-player.com/**', route =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: pagina(corpo, fora) }));
  await page.goto(URL_DO_PLAYER);
  await expect(botaoFlutuante(page)).toBeVisible();
}

test('numa página em que nada se chama legenda, o leitor visual acha a fala na metade de baixo do vídeo e não o título no alto', async ({ page, extensao }) => {
  await abrirOPlayer(page, '<p class="no-alto">Aula 3 · Faróis do Atlântico</p><p class="na-base">' + FALA + '</p>');

  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([FALA]);
});

test('numa página em que nada se chama legenda, um texto só no alto do vídeo não é minerado', async ({ page, extensao }) => {
  await abrirOPlayer(page, '<p class="no-alto">Aula 3 · Faróis do Atlântico</p>');

  await page.keyboard.press('Alt+KeyS');

  await page.waitForTimeout(1500);
  expect(await textos(extensao)).toEqual([]);
});

test('num vídeo sem legenda, um texto da página sobre a metade de baixo dele não é minerado: diz que não achou legenda', async ({ page, extensao }) => {
  await abrirOPlayer(page, '', '<p class="da-pagina">' + TEXTO_DA_PAGINA + '</p>');

  await page.keyboard.press('Alt+KeyS');

  await expect(page.getByRole('status')).toContainText('Nenhuma legenda na tela');
  expect(await textos(extensao)).toEqual([]);
});

test('num vídeo com legenda desenhada em div no player, a fala é minerada e não o texto da página sobre o vídeo', async ({ page, extensao }) => {
  await abrirOPlayer(page, '<div><div class="na-base">' + FALA + '</div></div>', '<p class="da-pagina">' + TEXTO_DA_PAGINA + '</p>');

  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([FALA]);
});

test('no JW Player, a fala vem da faixa de texto do player e não do texto maior que está mais embaixo', async ({ page, extensao }) => {
  await abrirOPlayer(page, '<div class="jw-text-track-display"><span class="jw-text-track-cue na-base">' + FALA + '</span></div>'
    + '<p class="no-rodape">Assista o próximo vídeo agora mesmo</p>');

  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([FALA]);
});

test('no Video.js, a fala vem da faixa de texto do player e não do texto maior que está mais embaixo', async ({ page, extensao }) => {
  await abrirOPlayer(page, '<div class="vjs-text-track-display"><div class="vjs-text-track-cue na-base">' + FALA + '</div></div>'
    + '<p class="no-rodape">Assista o próximo vídeo agora mesmo</p>');

  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([FALA]);
});

const IDIOMAS_DO_MENU = ['Off', 'English', 'arabic', 'bengali', 'french', 'portuguese', 'urdu'];

const menuDeLegendasDoJw = ({ aberto = false, papeis = true } = {}) => {
  const papel = valor => (papeis ? ` role="${valor}"` : '');
  const itens = IDIOMAS_DO_MENU.map(idioma => `<button class="jw-settings-content-item"${papel('menuitemradio')}>${idioma}</button>`).join('');
  return `<div class="jw-controls"><div class="jw-settings-menu" style="display:${aberto ? 'flex' : 'none'}">`
    + `<div class="jw-settings-submenu jw-settings-submenu-captions"${papel('menu')}><button class="jw-settings-content-item">Subtitle Settings</button>${itens}</div>`
    + '</div></div>';
};

const faixaDoJw = fala => '<div class="jw-captions"><div class="jw-text-track-display"><div class="jw-text-track-cue na-base">' + fala + '</div></div></div>';

test('no JW Player com a fala na tela e o menu de legendas fechado, a fala é minerada e não o texto do menu', async ({ page, extensao }) => {
  await abrirOPlayer(page, faixaDoJw(FALA) + menuDeLegendasDoJw());

  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([FALA]);
});

test('no JW Player sem fala na tela e com o menu de legendas fechado, nada é minerado: diz que não achou legenda', async ({ page, extensao }) => {
  await abrirOPlayer(page, menuDeLegendasDoJw({ papeis: false }));

  await page.keyboard.press('Alt+KeyS');

  await expect(page.getByRole('status')).toContainText('Nenhuma legenda na tela');
  expect(await textos(extensao)).toEqual([]);
});

test('no JW Player sem fala na tela e com o menu de legendas aberto, nada é minerado: diz que não achou legenda', async ({ page, extensao }) => {
  await abrirOPlayer(page, menuDeLegendasDoJw({ aberto: true }));

  await page.keyboard.press('Alt+KeyS');

  await expect(page.getByRole('status')).toContainText('Nenhuma legenda na tela');
  expect(await textos(extensao)).toEqual([]);
});

test('num player com a fala na tela e um menu aberto cujo nome tem "caption", a fala é minerada: o seletor do player vem antes do genérico', async ({ page, extensao }) => {
  await abrirOPlayer(page, faixaDoJw(FALA) + menuDeLegendasDoJw({ aberto: true, papeis: false }));

  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([FALA]);
});

test('num vídeo sem legenda com o selo "GIF" no canto de baixo, o selo não é minerado: diz que não achou legenda (#1110)', async ({ page, extensao }) => {
  await abrirOPlayer(page, '<div class="faixa-do-selo"><div class="selo">GIF</div></div>');

  await page.keyboard.press('Alt+KeyS');

  await expect(page.getByRole('status')).toContainText('Nenhuma legenda na tela');
  expect(await textos(extensao)).toEqual([]);
});

test('num vídeo com a fala na tela e o selo "GIF" no canto de baixo, a fala é minerada e não o selo (#1110)', async ({ page, extensao }) => {
  await abrirOPlayer(page, '<div class="faixa-do-selo"><div class="selo">GIF</div></div><div class="na-base">' + FALA + '</div>');

  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([FALA]);
});
