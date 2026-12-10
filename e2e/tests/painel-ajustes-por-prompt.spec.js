'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal, estadoFinalEm, estadoFinalInalterado } = require('../estado-final');
const { fotografar, registrarEstado } = require('../evidencias-mineracao');

const AGORA = new Date('2026-09-18T12:00:00');
const CHAVE = 'ankiBridgePresets';
const GRAVADO = {
  en: { deckName: 'Inglês::Mineradas', imageSource: '1', ttsWordTld: 'com', ttsPhraseTld: 'co.uk', nivel: 'iniciante', frente: 'frase_com_audio', versao: 3 },
  ru: { deckName: 'Русский', imageSource: '1', ttsWordTld: 'ru', ttsPhraseTld: 'ru', nivel: 'iniciante', frente: 'frase_com_audio', versao: 1 },
};

const RESPOSTA = [
  'Pronto! Com o que você me contou, a configuração fica assim:',
  '',
  '```json',
  JSON.stringify({
    en: { baralho: 'Inglês::Séries', nivel: 'intermediario', imagens: 'gerada_por_ia', sotaque_da_frase: 'com', voz: 'feminina' },
    ru: { nivel: 'avancado' },
    ja: { nivel: 'iniciante' },
  }, null, 2),
  '```',
  '',
  'Cole isto no PerpetualMiner.',
].join('\n');

const MUDANCAS = [
  'Inglês · Baralho: Inglês › Mineradas → Inglês › Séries',
  'Inglês · Nível: Iniciante → Intermediário',
  'Inglês · Imagens: Foto do Openverse → Gerada por IA',
  'Inglês · Sotaque da frase: Reino Unido → Estados Unidos',
  'Russo · Nível: Iniciante → Avançado',
];

const cartao = page => page.locator('#ajustes-prompt');
const abrirOCartao = page => cartao(page).getByRole('button', { name: 'Configurar com a sua IA' }).click();
const resposta = page => cartao(page).getByRole('textbox', { name: 'Resposta da IA' });
const botao = (page, nome) => cartao(page).getByRole('button', { name: nome, exact: true });
const mudancas = page => cartao(page).getByRole('list', { name: 'O que vai mudar' }).getByRole('listitem');

async function abrirAjustes(page, extensao) {
  await extensao.gravarStorage({ pm_anki_ja_conectou: true, [CHAVE]: GRAVADO });
  await page.clock.setFixedTime(AGORA);
  await page.goto(extensao.url('painel.html#anki/ajustes'));
  await abrirOCartao(page);
  await expect(resposta(page)).toBeVisible();
}

async function conferirAResposta(page, texto) {
  await resposta(page).fill(texto);
  await botao(page, 'Conferir a resposta').click();
}

test('Copiar o prompt põe na área de transferência o pedido com as chaves que a tela aceita', async ({ page, extensao }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await abrirAjustes(page, extensao);

  await botao(page, 'Copiar o prompt').click();

  await expect(cartao(page).getByRole('status')).toHaveText('Prompt copiado');
  await estadoFinalEm('a área de transferência', async () => {
    const copiado = await page.evaluate(() => navigator.clipboard.readText());
    return ['"baralho"', '"nivel"', '"imagens"', '"sotaque_da_palavra"', '"sotaque_da_frase"', '```json'].every(trecho => copiado.includes(trecho));
  }, true);
});

test('a resposta colada mostra o que muda, Aplicar grava só isso e Desfazer volta ao que era', async ({ page, extensao }) => {
  await abrirAjustes(page, extensao);

  await conferirAResposta(page, RESPOSTA);

  await expect(mudancas(page)).toHaveText(MUDANCAS);
  await expect(cartao(page)).toContainText('2 itens da resposta ficaram de fora: esta tela não os aplica.');
  expect((await extensao.lerStorage(CHAVE))[CHAVE]).toEqual(GRAVADO);
  await fotografar(page, 'ajustes-por-prompt-conferida.png');

  await botao(page, 'Aplicar').click();

  await expect(cartao(page).getByRole('status').filter({ hasText: 'Ajustes aplicados' })).toHaveText(/Valem a partir do próximo envio/);
  await estadoFinal(extensao, {
    [CHAVE]: {
      en: { deckName: 'Inglês::Séries', nivel: 'intermediario', imageSource: '2', ttsWordTld: 'com', ttsPhraseTld: 'com', frente: 'frase_com_audio', versao: 4 },
      ru: { deckName: 'Русский', nivel: 'avancado', imageSource: '1', versao: 2 },
    },
  });
  await registrarEstado(extensao, 'ajustes-por-prompt-aplicada.json');

  await botao(page, 'Desfazer').click();

  await expect(page.locator('.veio-toast')).toHaveText('Ajustes desfeitos');
  await expect(botao(page, 'Desfazer')).toHaveCount(0);
  await estadoFinal(extensao, {
    [CHAVE]: {
      en: { ...GRAVADO.en, versao: 5 },
      ru: { ...GRAVADO.ru, versao: 3 },
    },
  });
});

test('uma resposta sem configuração não muda nada e diz o que colar', async ({ page, extensao }) => {
  await abrirAjustes(page, extensao);

  await estadoFinalInalterado(extensao, [CHAVE], async () => {
    await conferirAResposta(page, 'Claro! Me diga qual idioma você estuda. {"en": ');
    await expect(cartao(page).getByRole('alert')).toHaveText('Não achei uma configuração nesta resposta. Cole a resposta inteira, com o bloco de código.');
    await expect(botao(page, 'Aplicar')).toHaveCount(0);
  });
});

test('a resposta que pede o que já está gravado não oferece Aplicar', async ({ page, extensao }) => {
  await abrirAjustes(page, extensao);

  await estadoFinalInalterado(extensao, [CHAVE], async () => {
    await conferirAResposta(page, '```json\n{"en": {"baralho": "Inglês::Mineradas", "nivel": "iniciante"}}\n```');
    await expect(cartao(page)).toContainText('Nada a mudar nos ajustes com esta resposta.');
    await expect(botao(page, 'Aplicar')).toHaveCount(0);
  });
});

test('ajustes que mudaram depois da conferência não são sobrescritos', async ({ page, extensao }) => {
  await abrirAjustes(page, extensao);
  await conferirAResposta(page, '```json\n{"en": {"nivel": "avancado"}}\n```');
  await expect(mudancas(page)).toHaveText(['Inglês · Nível: Iniciante → Avançado']);
  await extensao.gravarStorage({ [CHAVE]: { ...GRAVADO, en: { ...GRAVADO.en, deckName: 'Outra aba', versao: 4 } } });

  await botao(page, 'Aplicar').click();

  await expect(cartao(page).getByRole('alert')).toContainText('Os ajustes de Inglês mudaram depois da conferência. Nada foi aplicado.');
  await estadoFinal(extensao, { [CHAVE]: { en: { deckName: 'Outra aba', nivel: 'iniciante', versao: 4 } } });
});
