'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..', '..', '..');
const { pedirDaPagina } = require(path.join(raiz, 'e2e', 'pareamento-de-teste'));

function lerAChave(arquivo) {
  const linha = fs.readFileSync(arquivo, 'utf8').split('\n').find(texto => /^\s*(export\s+)?OPENAI_API_KEY\s*=/.test(texto));
  const chave = linha?.replace(/^[^=]*=\s*/, '').trim().replace(/^(['"])(.*)\1$/, '$2');
  assert.ok(chave?.startsWith('sk-'), `${arquivo} não tem uma OPENAI_API_KEY que comece com sk-`);
  return chave;
}

async function notasNoBaralho(page) {
  const corpo = { decks: [{ deckName: 'PerpetualMiner::Inglês', lang: 'en' }] };
  const { status, json } = await pedirDaPagina(page, { metodo: 'POST', caminho: '/anki/stats/decks', corpo });
  assert.strictEqual(status, 200, `/anki/stats/decks respondeu ${status}`);
  return json.decks[0]?.notes ?? 0;
}

async function colarAChave({ page, base }, chave, passo) {
  await page.goto(`${base}#boas-vindas/ia`);
  try {
    await page.locator('#bv-ia-campo').fill(chave);
  } catch {
    throw new Error('não deu para colar a chave no campo do passo 5 (#bv-ia-campo)');
  }
  await page.locator('#bv-ia-conferir').click();
  const conferida = page.locator('.bv-card').getByText('Chave conferida');
  await conferida.or(page.locator('#bv-ia-erro')).first().waitFor({ timeout: 120_000 }).catch(() => {});
  if (!await conferida.isVisible()) throw new Error(`a chave não foi conferida; o passo 5 diz: ${(await page.locator('.bv-card').innerText()).replace(/\s+/g, ' ')}`);
  passo('1366x768: no passo 5, a chave da OpenAI colada foi conferida pela Conexão do Anki de teste ("Chave conferida")');
}

async function apagarAChave(page, passo) {
  const estado = () => pedirDaPagina(page, { metodo: 'POST', caminho: '/ia/estado', corpo: {} });
  const { versao = 0, conta = '' } = (await estado()).json?.openai || {};
  const { status } = await pedirDaPagina(page, { metodo: 'POST', caminho: '/ia/openai/chave/apagar', corpo: { versao, conta } });
  const depois = (await estado()).json?.openai;
  assert.strictEqual(depois?.configurada, false, `a chave saiu do Anki de teste (apagar respondeu ${status})`);
  passo('a chave da OpenAI foi apagada da Conexão do Anki de teste (/ia/estado: configurada = false)');
}

async function oEnvioDeVerdadeChega({ page, nome, pasta }) {
  const lugar = page.locator('.bv-envio');
  await page.waitForFunction(() => ['enviado', 'falhou'].includes(document.querySelector('.bv-envio')?.dataset.estado), null, { timeout: 600_000 });
  const estado = await lugar.getAttribute('data-estado');
  const texto = (await lugar.innerText()).replace(/\s+/g, ' ').trim();
  if (estado !== 'enviado') await page.screenshot({ path: path.join(pasta, `passo9-envio-de-verdade-falhou-${nome}.png`) });
  assert.strictEqual(estado, 'enviado', `o Envio de verdade terminou em "${estado}": ${texto}`);
  assert.ok(texto.includes('Cartão enviado ao Anki'), `a tela diz "Cartão enviado ao Anki" (${texto})`);
  return lugar;
}

async function oPasso9DeVerdade(tela, { passo, semRolagem, oCartaoDoAnkiNaPrevia }) {
  const { page, base, nome, pasta } = tela;
  await page.goto(`${base}#boas-vindas/ia`);
  const antes = await notasNoBaralho(page);
  await colarAChave(tela, lerAChave(process.env.PROVA_CHAVE_DA_OPENAI), passo);
  await page.goto(`${base}#boas-vindas/envio`);
  const lugar = await oEnvioDeVerdadeChega(tela);
  const cartao = await oCartaoDoAnkiNaPrevia(lugar.locator('.previa'));
  assert.ok(cartao.altura <= 270, `a prévia do cartão enviado tem no máximo 270 px (tem ${cartao.altura})`);
  const naoRola = await semRolagem(page, `passo 9 enviado de verdade em ${nome}`, pasta);
  await page.screenshot({ path: path.join(pasta, `passo9-envio-de-verdade-${nome}.png`) });
  const depois = await notasNoBaralho(page);
  assert.strictEqual(depois, antes + 1, `o Baralho PerpetualMiner::Inglês ganhou uma nota (antes ${antes}, depois ${depois})`);
  passo(`${nome}: Envio de verdade (OpenAI e Anki de teste): "Cartão enviado ao Anki", com a prévia da nota gravada, desenhada pelo Anki (${cartao.largura}x${cartao.altura} px, zoom ${cartao.zoom}, cartão até ${cartao.fundoDoCartao} de ${cartao.alturaVisivel} px visíveis); o Baralho PerpetualMiner::Inglês foi de ${antes} para ${depois} notas; ${naoRola ? 'a página não rola' : 'A PÁGINA ROLA'}`);
}

module.exports = { oPasso9DeVerdade, apagarAChave };
