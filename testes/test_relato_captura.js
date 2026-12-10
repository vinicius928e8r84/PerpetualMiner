'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../lib/relato-captura.js');
const { RelatoCaptura } = globalThis.PerpetualMiner;
const { TETO, MENSAGEM, LARGURA_MINIMA } = RelatoCaptura;

const ID = 'abcdefghijklmnopabcdefghijklmnop';
const PAINEL = `chrome-extension://${ID}/painel/painel.html#frases`;

const jpegDe = bytes => `data:image/jpeg;base64,${'A'.repeat(Math.ceil(bytes / 3) * 4)}`;

function codificadorFalso(tamanhoDe) {
  const pedidos = [];
  return {
    pedidos,
    codificar: async tentativa => {
      pedidos.push(tentativa);
      return jpegDe(tamanhoDe(tentativa));
    },
  };
}

async function aCompressaoBaixaAQualidadeEDepoisALargura() {
  assert.strictEqual(TETO, 1.5 * 1024 * 1024, 'o teto é de 1,5 MB');
  assert.strictEqual(RelatoCaptura.bytesDe('data:image/jpeg;base64,QUJD'), 3);
  assert.strictEqual(RelatoCaptura.bytesDe('data:image/jpeg;base64,QUI='), 2);
  assert.strictEqual(RelatoCaptura.bytesDe('data:image/jpeg;base64,QQ=='), 1);

  {
    const { codificar, pedidos } = codificadorFalso(() => 200 * 1024);
    const imagem = await RelatoCaptura.comprimir({ largura: 1440, codificar });
    assert.strictEqual(imagem, jpegDe(200 * 1024), 'a imagem que cabe sai na largura inteira');
    assert.deepStrictEqual(pedidos.at(-1), { largura: 1440, qualidade: RelatoCaptura.QUALIDADES[0] }, 'na qualidade mais alta que cabe');
  }

  {
    const MEIO = RelatoCaptura.QUALIDADES[1];
    const { codificar } = codificadorFalso(({ qualidade }) => (qualidade > MEIO ? TETO + 1 : TETO - qualidade * 1000));
    const imagem = await RelatoCaptura.comprimir({ largura: 1440, codificar });
    assert.strictEqual(imagem, jpegDe(TETO - MEIO * 1000), 'a qualidade baixa até a primeira que cabe, e não além');
  }

  {
    const { codificar, pedidos } = codificadorFalso(({ largura, qualidade }) => Math.round(largura * largura * qualidade * 0.6));
    const imagem = await RelatoCaptura.comprimir({ largura: 3840, codificar });
    assert.ok(RelatoCaptura.bytesDe(imagem) <= TETO, 'a imagem da janela grande cabe no teto');
    const larguras = pedidos.map(({ largura }) => largura);
    const qualidades = pedidos.map(({ qualidade }) => qualidade);
    const primeiraReducao = larguras.findIndex(largura => largura < 3840);
    assert.deepStrictEqual(qualidades.slice(0, primeiraReducao), [RelatoCaptura.QUALIDADES.at(-1)], 'na largura inteira, se nem a qualidade mais baixa cabe, as mais altas não são tentadas');
    assert.ok(primeiraReducao > 0 && larguras.slice(primeiraReducao).every((largura, i, resto) => i === 0 || largura < resto[i - 1]), 'depois reduz a largura, uma vez a cada tentativa');
    assert.ok(qualidades.slice(primeiraReducao).every(qualidade => qualidade === RelatoCaptura.QUALIDADES.at(-1)), 'na largura reduzida, fica a qualidade mais baixa');
    assert.ok(larguras.at(-1) < 3840, 'a janela grande foi reduzida');
  }

  {
    const { codificar, pedidos } = codificadorFalso(() => TETO + 1);
    assert.strictEqual(await RelatoCaptura.comprimir({ largura: 1440, codificar }), null, 'o que não cabe nem na menor largura não sai');
    assert.ok(pedidos.at(-1).largura >= LARGURA_MINIMA && pedidos.every(({ largura }) => largura >= LARGURA_MINIMA), 'a largura não desce da mínima');
  }
}

async function oServiceWorkerSoCapturaOPainelNaAbaDaFrente() {
  const chamadas = [];
  const tabs = { captureVisibleTab: async (janela, opcoes) => { chamadas.push([janela, opcoes]); return 'data:image/jpeg;base64,QUJD'; } };
  const atender = RelatoCaptura.criarAtendente({ tabs, idDaExtensao: ID });
  const pedir = remetente => new Promise(resolve => {
    const assincrono = atender({ type: MENSAGEM }, remetente, resolve);
    if (assincrono !== true) resolve('sem resposta');
  });

  assert.deepStrictEqual(await pedir({ id: ID, url: PAINEL, frameId: 0, tab: { id: 4, windowId: 9, active: true } }), { ok: true, imagem: 'data:image/jpeg;base64,QUJD' });
  assert.deepStrictEqual(chamadas, [[9, { format: 'jpeg', quality: RelatoCaptura.QUALIDADE_DA_CAPTURA * 100 }]], 'captura a aba visível da janela do Painel, já em JPEG');
  assert.ok(RelatoCaptura.QUALIDADES.every(qualidade => qualidade < RelatoCaptura.QUALIDADE_DA_CAPTURA), 'a captura acima do teto só é recodificada numa qualidade menor que a dela');

  assert.deepStrictEqual(await pedir({ id: ID, url: `chrome-extension://${ID}/popup/popup.html` }), { ok: false }, 'o popup não leva captura');
  assert.deepStrictEqual(await pedir({ id: ID, url: 'https://www.youtube.com/watch?v=1', tab: { id: 5, windowId: 9, active: true } }), { ok: false }, 'uma página de site não é capturada por aqui');
  assert.deepStrictEqual(await pedir({ id: 'outra', url: `chrome-extension://outra/painel.html`, tab: { id: 6, windowId: 9, active: true } }), { ok: false });
  assert.deepStrictEqual(await pedir({ id: ID, url: PAINEL, frameId: 0, tab: { id: 7, windowId: 9, active: false } }), { ok: false }, 'o Painel numa aba de trás não captura a aba da frente');
  assert.deepStrictEqual(await pedir({ id: ID, url: `chrome-extension://${ID}/bookreader/bookreader.html`, frameId: 0, tab: { id: 8, windowId: 9, active: true } }), { ok: true, imagem: 'data:image/jpeg;base64,QUJD' }, 'Minerar de uma foto, numa aba, também captura');
  assert.deepStrictEqual(await pedir({ id: ID, url: PAINEL, frameId: 3, tab: { id: 5, windowId: 9, active: true } }), { ok: false }, 'o Painel dentro de um iframe de um site não captura o site');
  assert.strictEqual(chamadas.length, 2, 'nenhuma captura fora das páginas da extensão numa aba');

  const recusa = RelatoCaptura.criarAtendente({ tabs: { captureVisibleTab: async () => { throw new Error("Either the '<all_urls>' or 'activeTab' permission is required."); } }, idDaExtensao: ID });
  const resposta = await new Promise(resolve => recusa({ type: MENSAGEM }, { id: ID, url: PAINEL, frameId: 0, tab: { id: 4, windowId: 9, active: true } }, resolve));
  assert.deepStrictEqual(resposta, { ok: false }, 'a captura recusada responde sem imagem');
}

async function aPaginaComprimeSoOQuePassaDoTetoEAFalhaVaiParaATrilha() {
  const falhas = [];
  const registrar = (nome, resultado) => falhas.push(`${nome} ${resultado}`);
  const comprimir = async imagem => `${imagem}-comprimida`;

  const CRUA_GRANDE = jpegDe(TETO + 1);
  const deu = await RelatoCaptura.capturar({ pedir: async pedido => ({ ok: pedido.type === MENSAGEM, imagem: CRUA_GRANDE }), comprimir, registrar });
  assert.strictEqual(await deu.imagem, `${CRUA_GRANDE}-comprimida`, 'a captura acima do teto é comprimida');
  const CRUA_PEQUENA = jpegDe(90 * 1024);
  const cabe = await RelatoCaptura.capturar({ pedir: async () => ({ ok: true, imagem: CRUA_PEQUENA }), comprimir: async () => assert.fail('a captura que já cabe não é recodificada'), registrar });
  assert.strictEqual(await cabe.imagem, CRUA_PEQUENA, 'a captura que já cabe no teto vai como veio');
  assert.deepStrictEqual(falhas, []);

  const recusada = await RelatoCaptura.capturar({ pedir: async () => ({ ok: false }), comprimir, registrar });
  assert.strictEqual(await recusada.imagem, null, 'a captura recusada deixa o relato sem imagem');
  const quebrada = await RelatoCaptura.capturar({ pedir: async () => { throw new Error('sem service worker'); }, comprimir, registrar });
  assert.strictEqual(await quebrada.imagem, null);
  const grandeDemais = await RelatoCaptura.capturar({ pedir: async () => ({ ok: true, imagem: CRUA_GRANDE }), comprimir: async () => null, registrar });
  assert.strictEqual(await grandeDemais.imagem, null);
  const naoDecodificou = await RelatoCaptura.capturar({ pedir: async () => ({ ok: true, imagem: CRUA_GRANDE }), comprimir: async () => { throw new Error('decode'); }, registrar });
  assert.strictEqual(await naoDecodificou.imagem, null);
  const demorada = await RelatoCaptura.capturar({ pedir: () => new Promise(() => {}), comprimir, registrar, prazoMs: 20 });
  assert.strictEqual(await demorada.imagem, null, 'a captura que não responde no prazo não segura a caixinha');
  assert.deepStrictEqual(falhas, Array(5).fill('CAPTURAR_A_TELA falhou'), 'cada falha vai para a trilha');
}

(async () => {
  await aCompressaoBaixaAQualidadeEDepoisALargura();
  await oServiceWorkerSoCapturaOPainelNaAbaDaFrente();
  await aPaginaComprimeSoOQuePassaDoTetoEAFalhaVaiParaATrilha();
  console.log('ok: a captura cabe no teto, só sai do Painel e a falha vai para a trilha');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
