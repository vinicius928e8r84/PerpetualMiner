'use strict';

const { test: base, expect, botaoFlutuante, tocarVideo } = require('../fixtures');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { arquivosDoPacote } = require('../../scripts/arquivos-do-pacote');

const RAIZ_DA_EXTENSAO = path.resolve(__dirname, '..', '..');
const DESLIGADA = 'ligada: false';
const LEGENDA_EM_DUVIDA = 'Nada de nada.';
const PERGUNTA = 'Em que idioma está esta frase?';

function copiarComAPerguntaLigada() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-pergunta-'));
  for (const arquivo of arquivosDoPacote(RAIZ_DA_EXTENSAO)) {
    fs.mkdirSync(path.dirname(path.join(pasta, arquivo)), { recursive: true });
    fs.copyFileSync(path.join(RAIZ_DA_EXTENSAO, arquivo), path.join(pasta, arquivo));
  }
  const idioma = path.join(pasta, 'lib', 'idioma.js');
  const fonte = fs.readFileSync(idioma, 'utf8');
  if (!fonte.includes(DESLIGADA)) throw new Error('a chave da pergunta mudou de forma em lib/idioma.js');
  fs.writeFileSync(idioma, fonte.replace(DESLIGADA, 'ligada: true'));
  return pasta;
}

const test = base.extend({
  pastaDaExtensao: async ({}, use) => {
    const pasta = copiarComAPerguntaLigada();
    await use(pasta);
    fs.rmSync(pasta, { recursive: true, force: true });
  },
});

const guardadas = async extensao => (await extensao.frases()).map(({ idioma, idiomaIncerto }) => ({ idioma, emDuvida: Boolean(idiomaIncerto) }));
const EM_ESPANHOL = [{ idioma: 'Espanhol', emDuvida: false }];

async function minerarALegendaEmDuvida(page, paginas) {
  await page.goto(paginas.url('player.html'));
  await expect(botaoFlutuante(page)).toBeVisible();
  await page.evaluate(texto => {
    document.documentElement.removeAttribute('lang');
    document.getElementById('legenda').textContent = texto;
  }, LEGENDA_EM_DUVIDA);
  await tocarVideo(page);
  await page.keyboard.press('Alt+KeyS');
}

async function responderEspanhol(onde) {
  await onde.getByRole('button', { name: 'Outro' }).click();
  await onde.getByRole('group', { name: 'Idiomas' }).getByRole('button', { name: 'Espanhol' }).click();
}

test('a Frase em dúvida pergunta em cima do vídeo e guarda o Idioma respondido', async ({ page, paginas, extensao }) => {
  await minerarALegendaEmDuvida(page, paginas);
  const cartao = page.locator('.pm-cartao-da-pergunta');
  await expect(cartao).toContainText(PERGUNTA);

  await responderEspanhol(cartao);

  await expect.poll(() => guardadas(extensao)).toEqual(EM_ESPANHOL);
});

test('sem resposta no vídeo, a janelinha faz a mesma pergunta', async ({ page, context, paginas, extensao }) => {
  await minerarALegendaEmDuvida(page, paginas);
  await expect.poll(() => guardadas(extensao).then(frases => frases.map(f => f.emDuvida))).toEqual([true]);
  const janelinha = await context.newPage();
  await janelinha.goto(`chrome-extension://${extensao.id}/popup/popup.html`);
  const pergunta = janelinha.locator('#pergunta-do-idioma');
  await expect(pergunta).toContainText(PERGUNTA);

  await responderEspanhol(pergunta);

  await expect.poll(() => guardadas(extensao)).toEqual(EM_ESPANHOL);
});
