'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));

const CHAVE = 'ankiBridgePresets';
const RESPOSTA_DA_IA = [
  'Perfeito. Pelo que você contou (inglês intermediário, séries, imagens sempre geradas e sotaque americano), fica assim:',
  '',
  '```json',
  JSON.stringify({
    en: { baralho: 'Inglês::Séries', nivel: 'intermediario', imagens: 'gerada_por_ia', sotaque_da_palavra: 'com', sotaque_da_frase: 'com' },
    ru: { nivel: 'avancado' },
  }, null, 2),
  '```',
  '',
  'É só colar no PerpetualMiner e conferir.',
].join('\n');
const RESPOSTA_HOSTIL = [
  '```json',
  '{"__proto__": {"poluido": true}, "en": {"baralho": "<img src=x onerror=\\"window.pmInvadido=1\\">", "nivel": "fluente",',
  ' "frente": "producao", "ttsReserva": "nenhuma", "constructor": {"prototype": {"poluido": true}}},',
  ' "ru": {"baralho": "Русский::", "imagens": "javascript:window.pmInvadido=1"}}',
  '```',
].join('\n');
const MUDANCAS = [
  'Inglês · Baralho: PerpetualMiner › Inglês → Inglês › Séries',
  'Inglês · Nível: Iniciante → Intermediário',
  'Inglês · Imagens: Foto do Openverse → Gerada por IA',
  'Inglês · Sotaque da frase: Reino Unido → Estados Unidos',
  'Russo · Nível: Iniciante → Avançado',
];

const passo = texto => console.log(`ok: ${texto}`);

async function abrirOChromium(pasta) {
  const context = await chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
    channel: 'chromium',
    headless: !process.env.HEADED,
    args: [`--disable-extensions-except=${raiz}`, `--load-extension=${raiz}`, '--no-proxy-server'],
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  return context;
}

async function abrirOsAjustes(context) {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ pm_anki_ja_conectou: true }));
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`chrome-extension://${new URL(sw.url()).host}/painel/painel.html#anki/ajustes`);
  const cartao = page.locator('#ajustes-prompt');
  await cartao.getByRole('button', { name: 'Configurar com a sua IA' }).click();
  return {
    page,
    cartao,
    botao: nome => cartao.getByRole('button', { name: nome, exact: true }),
    resposta: cartao.getByRole('textbox', { name: 'Resposta da IA' }),
    mudancas: () => cartao.getByRole('list', { name: 'O que vai mudar' }).getByRole('listitem').allTextContents(),
    gravado: () => sw.evaluate(chave => chrome.storage.local.get(chave).then(lido => lido[chave] ?? null), CHAVE),
    foto: nome => page.screenshot({ path: path.join(process.env.EVIDENCIAS, nome), fullPage: true }),
    guardar: (nome, conteudo) => fs.writeFileSync(path.join(process.env.EVIDENCIAS, nome), conteudo),
  };
}

async function copiarOPrompt(painel) {
  await painel.botao('Copiar o prompt').click();
  await painel.cartao.getByText('Prompt copiado').waitFor();
  const prompt = await painel.page.evaluate(() => navigator.clipboard.readText());
  painel.guardar('1-prompt-copiado.txt', prompt);
  for (const trecho of ['"baralho"', '"nivel"', '"imagens"', '"sotaque_da_palavra"', '"sotaque_da_frase"', '```json']) {
    assert.ok(prompt.includes(trecho), `o prompt traz ${trecho}`);
  }
  passo('Copiar o prompt põe na área de transferência o pedido do bloco JSON, com as cinco chaves');
}

async function conferirEAplicar(painel) {
  const antes = await painel.gravado();
  await painel.resposta.fill(RESPOSTA_DA_IA);
  await painel.botao('Conferir a resposta').click();
  assert.deepStrictEqual(await painel.mudancas(), MUDANCAS);
  assert.deepStrictEqual(await painel.gravado(), antes, 'conferir não grava nada');
  await painel.foto('2-conferida.png');
  passo('Conferir a resposta lista as 5 mudanças por Idioma e não grava nada');

  await painel.botao('Aplicar').click();
  await painel.cartao.getByText('Ajustes aplicados. Valem a partir do próximo envio.').waitFor();
  const depois = await painel.gravado();
  assert.deepStrictEqual(
    { deck: depois.en.deckName, nivel: depois.en.nivel, imagens: depois.en.imageSource, frase: depois.en.ttsPhraseTld, frente: depois.en.frente, ru: depois.ru.nivel },
    { deck: 'Inglês::Séries', nivel: 'intermediario', imagens: '2', frase: 'com', frente: 'frase_com_audio', ru: 'avancado' },
  );
  painel.guardar('3-aplicada.json', JSON.stringify(depois, null, 2));
  await painel.foto('3-aplicada.png');
  passo('Aplicar grava em ankiBridgePresets só o que a lista mostrou; a Frente fica como estava');
}

async function desfazer(painel) {
  await painel.botao('Desfazer').click();
  await painel.page.locator('.veio-toast', { hasText: 'Ajustes desfeitos' }).waitFor();
  const desfeito = await painel.gravado();
  assert.deepStrictEqual(
    { deck: desfeito.en.deckName, nivel: desfeito.en.nivel, imagens: desfeito.en.imageSource, frase: desfeito.en.ttsPhraseTld, ru: desfeito.ru.nivel },
    { deck: 'PerpetualMiner::Inglês', nivel: 'iniciante', imagens: '1', frase: 'co.uk', ru: 'iniciante' },
  );
  painel.guardar('4-desfeita.json', JSON.stringify(desfeito, null, 2));
  await painel.foto('4-desfeita.png');
  passo('Desfazer volta cada ajuste ao que era antes do Aplicar');
}

async function respostaHostil(painel) {
  const antes = await painel.gravado();
  await painel.resposta.fill(RESPOSTA_HOSTIL);
  await painel.botao('Conferir a resposta').click();
  await painel.cartao.getByText('7 itens da resposta ficaram de fora: esta tela não os aplica.').waitFor();
  assert.deepStrictEqual(await painel.mudancas(), ['Inglês · Baralho: PerpetualMiner › Inglês → <img src=x onerror="window.pmInvadido=1">'], 'o HTML aparece como texto');
  assert.strictEqual(await painel.cartao.locator('img').count(), 0, 'nenhum elemento saiu da resposta');
  assert.deepStrictEqual(await painel.page.evaluate(() => [window.pmInvadido ?? null, {}.poluido ?? null]), [null, null], 'nada da resposta rodou nem poluiu Object.prototype');
  await painel.foto('5-hostil.png');
  await painel.botao('Cancelar').click();
  assert.deepStrictEqual(await painel.gravado(), antes);
  passo('uma resposta com HTML, __proto__, chaves de fora e valores inválidos não roda nada: o HTML vira texto, 7 itens ficam de fora e Cancelar não grava');
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-998-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const context = await abrirOChromium(pasta);
  try {
    const painel = await abrirOsAjustes(context);
    await copiarOPrompt(painel);
    await conferirEAplicar(painel);
    await desfazer(painel);
    await respostaHostil(painel);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
