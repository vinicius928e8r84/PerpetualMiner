'use strict';

(function (raiz) {
  const MENSAGEM = 'RELATO_CAPTURAR';
  const TETO = 1.5 * 1024 * 1024;
  const QUALIDADE_DA_CAPTURA = 0.92;
  const QUALIDADES = Object.freeze([0.8, 0.65, 0.5]);
  const REDUCAO_DA_LARGURA = 0.75;
  const LARGURA_MINIMA = 320;
  const PRAZO_MS = 3000;
  const CAPTURA_CRUA = Object.freeze({ format: 'jpeg', quality: QUALIDADE_DA_CAPTURA * 100 });
  const ACAO_NA_TRILHA = 'CAPTURAR_A_TELA';
  const TAMANHO_DO_PEDACO = 0x8000;

  function bytesDe(dataUrl) {
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const enchimento = base64.endsWith('==') ? 2 : Number(base64.endsWith('='));
    return (base64.length / 4) * 3 - enchimento;
  }

  function* largurasReduzidas(largura) {
    for (let menor = Math.round(largura * REDUCAO_DA_LARGURA); menor >= LARGURA_MINIMA; menor = Math.round(menor * REDUCAO_DA_LARGURA)) yield menor;
  }

  async function primeiraQueCabe(tentativas, codificar, teto) {
    for (const tentativa of tentativas) {
      const imagem = await codificar(tentativa);
      if (bytesDe(imagem) <= teto) return imagem;
    }
    return null;
  }

  async function comprimir({ largura, codificar, teto = TETO }) {
    const maisBaixa = QUALIDADES.at(-1);
    const naMaisBaixa = await codificar({ largura, qualidade: maisBaixa });
    if (bytesDe(naMaisBaixa) <= teto) {
      const maisAltas = QUALIDADES.slice(0, -1).map(qualidade => ({ largura, qualidade }));
      return (await primeiraQueCabe(maisAltas, codificar, teto)) ?? naMaisBaixa;
    }
    const menores = [...largurasReduzidas(largura)].map(menor => ({ largura: menor, qualidade: maisBaixa }));
    return primeiraQueCabe(menores, codificar, teto);
  }

  async function dataUrlDe(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binario = '';
    for (let inicio = 0; inicio < bytes.length; inicio += TAMANHO_DO_PEDACO) binario += String.fromCharCode(...bytes.subarray(inicio, inicio + TAMANHO_DO_PEDACO));
    return `data:${blob.type};base64,${btoa(binario)}`;
  }

  async function comprimirNoCanvas(crua) {
    const quadro = await createImageBitmap(await (await fetch(crua)).blob());
    const codificar = async ({ largura, qualidade }) => {
      const altura = Math.max(1, Math.round((quadro.height * largura) / quadro.width));
      const tela = new OffscreenCanvas(largura, altura);
      tela.getContext('2d').drawImage(quadro, 0, 0, largura, altura);
      return dataUrlDe(await tela.convertToBlob({ type: 'image/jpeg', quality: qualidade }));
    };
    try {
      return await comprimir({ largura: quadro.width, codificar });
    } finally {
      quadro.close();
    }
  }

  const ehAbaDaFrente = remetente => remetente.frameId === 0 && remetente.tab?.active === true;
  const ehPaginaDaExtensao = (remetente, idDaExtensao) => remetente.id === idDaExtensao
    && typeof remetente.url === 'string' && remetente.url.startsWith(`chrome-extension://${idDaExtensao}/`);
  const ehPaginaDaExtensaoNumaAba = (remetente, idDaExtensao) => ehPaginaDaExtensao(remetente, idDaExtensao) && ehAbaDaFrente(remetente);

  function criarAtendente({ tabs, idDaExtensao }) {
    return (_pedido, remetente, responder) => {
      if (!ehPaginaDaExtensaoNumaAba(remetente, idDaExtensao)) {
        responder({ ok: false });
        return undefined;
      }
      tabs.captureVisibleTab(remetente.tab.windowId, CAPTURA_CRUA)
        .then(imagem => responder({ ok: true, imagem }))
        .catch(() => responder({ ok: false }));
      return true;
    };
  }

  const comPrazo = (promessa, prazoMs) => Promise.race([promessa, new Promise(resolve => { setTimeout(() => resolve(null), prazoMs); })]);

  const registrarNaTrilha = (nome, resultado) => raiz.LogRecenteDoContexto?.acao(nome, resultado);
  const pedirAoServiceWorker = pedido => chrome.runtime.sendMessage(pedido);

  async function capturar({ pedir = pedirAoServiceWorker, comprimir: reduzir = comprimirNoCanvas, registrar = registrarNaTrilha, prazoMs = PRAZO_MS } = {}) {
    const falhou = () => {
      registrar(ACAO_NA_TRILHA, 'falhou');
      return null;
    };
    const resposta = await comPrazo(Promise.resolve().then(() => pedir({ type: MENSAGEM })), prazoMs).catch(() => null);
    if (resposta?.ok !== true || typeof resposta.imagem !== 'string') return { imagem: Promise.resolve(falhou()) };
    const crua = resposta.imagem;
    const imagem = bytesDe(crua) <= TETO
      ? Promise.resolve(crua)
      : Promise.resolve().then(() => reduzir(crua)).catch(() => null).then(reduzida => reduzida ?? falhou());
    return { imagem };
  }

  raiz.RelatoCaptura = Object.freeze({ MENSAGEM, TETO, QUALIDADE_DA_CAPTURA, QUALIDADES, LARGURA_MINIMA, ACAO_NA_TRILHA, bytesDe, comprimir, criarAtendente, capturar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
