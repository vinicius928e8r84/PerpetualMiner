'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../lib/relato-captura.js');
const { RelatoCaptura } = globalThis.PerpetualMiner;
const { TETO_EM_BYTES, MENSAGEM, ACAO_NA_TRILHA } = RelatoCaptura;

const ORIGEM = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/';

function codificadorFalso(bytesPorPixel) {
  const pedidos = [];
  const codificar = async ({ largura, altura, qualidade }) => {
    pedidos.push({ largura, altura, qualidade });
    return { size: Math.round(largura * altura * bytesPorPixel * qualidade) };
  };
  return { pedidos, codificar };
}

function responderFalso() {
  const respostas = [];
  return { respostas, responder: resposta => respostas.push(resposta) };
}

const esperarAsPromessas = () => new Promise(resolve => setImmediate(resolve));

async function aCompressaoCabeNoTeto() {
  {
    const { pedidos, codificar } = codificadorFalso(0.5);
    const jpeg = await RelatoCaptura.comprimir({ largura: 1366, altura: 768 }, codificar);
    assert.strictEqual(pedidos.length, 1, 'uma tela comum cabe na primeira qualidade');
    assert.deepStrictEqual(pedidos[0], { largura: 1366, altura: 768, qualidade: RelatoCaptura.QUALIDADES[0] });
    assert(jpeg.size <= TETO_EM_BYTES);
  }

  {
    const { pedidos, codificar } = codificadorFalso(1.2);
    const jpeg = await RelatoCaptura.comprimir({ largura: 3840, altura: 2160 }, codificar);
    assert(jpeg.size <= TETO_EM_BYTES, 'uma janela grande sai abaixo do teto');
    const naLarguraInteira = pedidos.filter(pedido => pedido.largura === 3840);
    assert.deepStrictEqual(naLarguraInteira.map(pedido => pedido.qualidade), [...RelatoCaptura.QUALIDADES], 'a qualidade baixa primeiro, na largura inteira');
    const ultimo = pedidos.at(-1);
    assert(ultimo.largura < 3840, 'depois a largura diminui');
    assert.strictEqual(Math.round(ultimo.altura / ultimo.largura * 1000), Math.round(2160 / 3840 * 1000), 'a proporção se mantém');
    const larguras = [...new Set(pedidos.map(pedido => pedido.largura))];
    assert.deepStrictEqual([...larguras].sort((a, b) => b - a), larguras, 'a largura só diminui');
  }
}

async function oQueNaoCabeNaoViraCaptura() {
  {
    const { pedidos, codificar } = codificadorFalso(1000);
    assert.strictEqual(await RelatoCaptura.comprimir({ largura: 1920, altura: 1080 }, codificar), null, 'o que não cabe nunca vira uma captura acima do teto');
    assert(pedidos.every(pedido => pedido.largura >= RelatoCaptura.LARGURA_MINIMA), 'não desce abaixo da largura mínima');
  }

  {
    const { pedidos, codificar } = codificadorFalso(0.5);
    await RelatoCaptura.comprimir({ largura: 200, altura: 100 }, codificar);
    assert.deepStrictEqual(pedidos[0], { largura: 200, altura: 100, qualidade: RelatoCaptura.QUALIDADES[0] }, 'uma janela estreita ainda é tentada');
  }
}

function oJpegViraDataUrl() {
  assert.strictEqual(RelatoCaptura.paraDataUrl(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0])), 'data:image/jpeg;base64,/9j/4A==');
  const grande = new Uint8Array(200000).map((_, posicao) => posicao % 251);
  assert.strictEqual(RelatoCaptura.paraDataUrl(grande), `data:image/jpeg;base64,${Buffer.from(grande).toString('base64')}`, 'um arquivo grande vira base64 inteiro');
}

function gavetaFalsa() {
  const guardadas = new Map();
  const armazenamento = {
    set: async objeto => { for (const [chave, valor] of Object.entries(objeto)) guardadas.set(chave, valor); },
    get: async chave => (guardadas.has(chave) ? { [chave]: guardadas.get(chave) } : {}),
    remove: async chave => { guardadas.delete(chave); },
  };
  return { guardadas, gaveta: RelatoCaptura.criarAGaveta({ armazenamento }) };
}

async function soAPaginaDaExtensaoNumaAbaPedeACaptura() {
  const janelas = [];
  const { guardadas, gaveta } = gavetaFalsa();
  const atender = RelatoCaptura.criarOAtendente({
    origemDaExtensao: ORIGEM,
    gaveta,
    capturarAJanela: async idDaJanela => { janelas.push(idDaJanela); return 'data:image/jpeg;base64,/9j/4A=='; },
  });

  const deUmaAbaDeTrasDoSite = responderFalso();
  assert.strictEqual(atender({ type: MENSAGEM }, { id: 'x', url: 'https://www.youtube.com/watch?v=1', frameId: 0, tab: { id: 3, windowId: 9, active: false } }, deUmaAbaDeTrasDoSite.responder), undefined, 'o script de conteúdo de uma aba que não é a visível não pede captura');
  const semAba = responderFalso();
  assert.strictEqual(atender({ type: MENSAGEM }, { id: 'x', url: 'https://www.youtube.com/watch?v=1' }, semAba.responder), undefined, 'um remetente sem aba não pede captura');
  const doPopup = responderFalso();
  assert.strictEqual(atender({ type: MENSAGEM }, { id: 'x', url: `${ORIGEM}popup/popup.html` }, doPopup.responder), undefined, 'o popup, sem aba, não pede captura');

  const doIframeNumSite = responderFalso();
  assert.strictEqual(atender({ type: MENSAGEM }, { id: 'x', url: `${ORIGEM}painel/painel.html#frases`, frameId: 3, tab: { id: 5, windowId: 7, active: true } }, doIframeNumSite.responder), undefined, 'o Painel num iframe de um site não pede captura: a aba visível é o site');
  const deUmaAbaDeTras = responderFalso();
  assert.strictEqual(atender({ type: MENSAGEM }, { id: 'x', url: `${ORIGEM}painel/painel.html#frases`, frameId: 0, tab: { id: 6, windowId: 7, active: false } }, deUmaAbaDeTras.responder), undefined, 'uma aba que não é a visível não pede captura: a captura mostraria outra aba');

  const doPainel = responderFalso();
  assert.strictEqual(atender({ type: MENSAGEM }, { id: 'x', url: `${ORIGEM}painel/painel.html#frases`, frameId: 0, tab: { id: 4, windowId: 7, active: true } }, doPainel.responder), true);
  await esperarAsPromessas();
  assert.deepStrictEqual(janelas, [7], 'captura a janela da aba que pediu');
  assert.deepStrictEqual(doPainel.respostas, [{ ok: true, captura: 'data:image/jpeg;base64,/9j/4A==' }]);
  assert.deepStrictEqual([...guardadas], [], 'a página da extensão recebe a imagem e nada fica na gaveta');
  const doPlayerNoQuadroPrincipal = responderFalso();
  assert.strictEqual(atender({ type: MENSAGEM }, { id: 'x', url: 'https://www.youtube.com/watch?v=1', frameId: 0, tab: { id: 8, windowId: 4, active: true } }, doPlayerNoQuadroPrincipal.responder), true);
  const doPlayerNumIframe = responderFalso();
  assert.strictEqual(atender({ type: MENSAGEM }, { id: 'x', url: 'https://player.example/embed/9', frameId: 12, tab: { id: 8, windowId: 4, active: true } }, doPlayerNumIframe.responder), true, 'o player num iframe de outra origem pede: a captura é da aba inteira');
  await esperarAsPromessas();
  assert.deepStrictEqual(janelas, [7, 4, 4], 'a captura do vídeo é da janela da aba visível que pediu');
  assert.deepStrictEqual(doPlayerNoQuadroPrincipal.respostas, [{ ok: true }], 'o script de conteúdo nunca recebe a imagem');
  assert.deepStrictEqual(doPlayerNumIframe.respostas, [{ ok: true }], 'nem o de um iframe de outra origem');
  assert.strictEqual(await gaveta.retirar(8), 'data:image/jpeg;base64,/9j/4A==', 'a imagem fica na gaveta, na chave da aba');
  assert.strictEqual(await gaveta.retirar(8), null, 'e sai dela uma vez só');
  assert.strictEqual(await gaveta.retirar(4), null, 'a gaveta é por aba, não por janela');
  assert.deepStrictEqual([...deUmaAbaDeTrasDoSite.respostas, ...semAba.respostas, ...doPopup.respostas, ...doIframeNumSite.respostas, ...deUmaAbaDeTras.respostas], []);
}

async function aGavetaNaoGuardaAImagemDeOutraAbaNemDeUmaCapturaQueFalhou() {
  const { gaveta } = gavetaFalsa();
  await gaveta.guardar(5, 'data:image/jpeg;base64,/9j/4A==');
  await gaveta.guardar(6, 'data:image/jpeg;base64,AAAA');
  assert.strictEqual(await gaveta.retirar(6), 'data:image/jpeg;base64,AAAA');
  assert.strictEqual(await gaveta.retirar(5), 'data:image/jpeg;base64,/9j/4A==');

  await gaveta.guardar(5, 'data:image/jpeg;base64,/9j/4A==');
  await gaveta.limpar(5);
  assert.strictEqual(await gaveta.retirar(5), null, 'a aba que fechou não deixa imagem');

  await gaveta.guardar(5, 'data:image/jpeg;base64,/9j/4A==');
  const atender = RelatoCaptura.criarOAtendente({ origemDaExtensao: ORIGEM, gaveta, capturarAJanela: async () => { throw new Error('sem permissão'); } });
  const { respostas, responder } = responderFalso();
  atender({ type: MENSAGEM }, { url: 'https://www.youtube.com/watch?v=1', frameId: 0, tab: { id: 5, windowId: 2, active: true } }, responder);
  await esperarAsPromessas();
  assert.deepStrictEqual(respostas, [{ ok: false }]);
  assert.strictEqual(await gaveta.retirar(5), null, 'a captura que falha não deixa a de antes para o relato seguinte');
}

async function aCapturaDeUmaCaixinhaFechadaSemEnviarNaoVaiNoRelatoSeguinte() {
  const { guardadas, gaveta: gavetaDeVerdade } = gavetaFalsa();
  const antiga = 'data:image/jpeg;base64,/9j/4A==';
  await gavetaDeVerdade.guardar(5, antiga);
  const gaveta = { ...gavetaDeVerdade, guardar: async () => { throw new Error('Session storage quota bytes exceeded'); } };
  const atender = RelatoCaptura.criarOAtendente({ origemDaExtensao: ORIGEM, gaveta, capturarAJanela: async () => 'data:image/jpeg;base64,AAAA' });
  const { respostas, responder } = responderFalso();
  atender({ type: MENSAGEM }, { url: 'https://www.youtube.com/watch?v=1', frameId: 0, tab: { id: 5, windowId: 2, active: true } }, responder);
  await esperarAsPromessas();
  assert.deepStrictEqual(respostas, [{ ok: false }], 'a gravação que falha responde sem imagem');
  assert.strictEqual(await gaveta.retirar(5), null, 'a captura que ficou de uma caixinha fechada sem Enviar não vai no relato seguinte');
  assert.deepStrictEqual([...guardadas], [], 'a gaveta da aba fica vazia');
}

async function aCapturaQueNaoVemRespondeSemImagem() {
  for (const [quando, capturarAJanela] of [['a captura falha', async () => { throw new Error('Either the <all_urls> or activeTab permission is required.'); }], ['nada cabe no teto', async () => null]]) {
    const atender = RelatoCaptura.criarOAtendente({ origemDaExtensao: ORIGEM, capturarAJanela });
    const { respostas, responder } = responderFalso();
    atender({ type: MENSAGEM }, { url: `${ORIGEM}bookreader/bookreader.html`, frameId: 0, tab: { id: 1, windowId: 2, active: true } }, responder);
    await esperarAsPromessas();
    assert.deepStrictEqual(respostas, [{ ok: false }], `${quando}: a resposta diz que não veio imagem`);
  }
}

async function aPaginaMarcaNaTrilhaCadaFalha() {
  const falhas = [];
  const pedir = enviar => RelatoCaptura.pedir({ enviar, marcarFalha: () => falhas.push(ACAO_NA_TRILHA) });
  assert.strictEqual(await pedir(async pedido => (pedido.type === MENSAGEM ? { ok: true, captura: 'data:image/jpeg;base64,/9j/4A==' } : null)), 'data:image/jpeg;base64,/9j/4A==');
  assert.deepStrictEqual(falhas, [], 'a captura que veio não marca nada');

  assert.strictEqual(await pedir(async () => ({ ok: false })), null);
  assert.strictEqual(await pedir(async () => { throw new Error('Could not establish connection.'); }), null);
  assert.strictEqual(await pedir(async () => undefined), null);
  assert.deepStrictEqual(falhas, [ACAO_NA_TRILHA, ACAO_NA_TRILHA, ACAO_NA_TRILHA], 'cada falha marca a trilha');
  assert.strictEqual(ACAO_NA_TRILHA, 'CAPTURAR_TELA');
}

async function oScriptDeConteudoPedeParaGuardarEMarcaACapturaQueFalha() {
  const falhas = [];
  const pedirParaGuardar = enviar => RelatoCaptura.pedirParaGuardar({ enviar, marcarFalha: () => falhas.push(ACAO_NA_TRILHA) });
  assert.strictEqual(await pedirParaGuardar(async () => ({ ok: true })), true);
  assert.deepStrictEqual(falhas, [], 'a captura guardada não marca nada');
  assert.strictEqual(await pedirParaGuardar(async () => ({ ok: false })), false);
  assert.strictEqual(await pedirParaGuardar(async () => { throw new Error('Could not establish connection.'); }), false);
  assert.strictEqual(await pedirParaGuardar(async () => undefined), false);
  assert.deepStrictEqual(falhas, [ACAO_NA_TRILHA, ACAO_NA_TRILHA, ACAO_NA_TRILHA]);
}

async function umPedidoPorVezDaOMesmoPedidoAteTerminar() {
  let chamadas = 0;
  let terminar;
  const pedido = RelatoCaptura.umPedidoPorVez(() => { chamadas += 1; return new Promise(resolve => { terminar = resolve; }); });
  const primeiro = pedido();
  assert.strictEqual(pedido(), primeiro, 'quem chama de novo recebe o pedido que corre');
  terminar('a');
  assert.strictEqual(await primeiro, 'a');
  const segundo = pedido();
  assert.strictEqual(chamadas, 2, 'terminado o pedido, o seguinte começa de novo');
  terminar('b');
  await segundo;

  const quebra = RelatoCaptura.umPedidoPorVez(async () => { throw new Error('falhou'); });
  await assert.rejects(quebra(), /falhou/);
  await assert.rejects(quebra(), /falhou/, 'o pedido que falhou também libera o seguinte');
}

(async () => {
  await aCompressaoCabeNoTeto();
  await oQueNaoCabeNaoViraCaptura();
  oJpegViraDataUrl();
  await soAPaginaDaExtensaoNumaAbaPedeACaptura();
  await aGavetaNaoGuardaAImagemDeOutraAbaNemDeUmaCapturaQueFalhou();
  await aCapturaDeUmaCaixinhaFechadaSemEnviarNaoVaiNoRelatoSeguinte();
  await aCapturaQueNaoVemRespondeSemImagem();
  await aPaginaMarcaNaTrilhaCadaFalha();
  await oScriptDeConteudoPedeParaGuardarEMarcaACapturaQueFalha();
  await umPedidoPorVezDaOMesmoPedidoAteTerminar();
  console.log('ok: a captura cabe no teto, a página da extensão no quadro principal recebe a imagem, o script de conteúdo, em qualquer quadro, a pede e a recebe só na gaveta do service worker, e a falha volta sem imagem e marca a trilha');
})().catch(erro => { console.error(erro); process.exitCode = 1; });
