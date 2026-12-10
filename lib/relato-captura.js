'use strict';

(function (raiz) {
  const MENSAGEM = 'RELATO_CAPTURAR_TELA';
  const ACAO_NA_TRILHA = 'CAPTURAR_TELA';
  const TETO_EM_BYTES = 1.5 * 1024 * 1024;
  const QUALIDADES = Object.freeze([0.85, 0.7, 0.55, 0.4]);
  const REDUCAO_DA_LARGURA = 0.75;
  const LARGURA_MINIMA = 320;
  const PREFIXO = 'data:image/jpeg;base64,';
  const PEDACO_DO_BASE64 = 0x8000;

  function* tamanhosDaTela({ largura, altura }) {
    for (let escala = 1; escala === 1 || largura * escala >= LARGURA_MINIMA; escala *= REDUCAO_DA_LARGURA) {
      yield { largura: Math.round(largura * escala), altura: Math.max(1, Math.round(altura * escala)) };
    }
  }

  async function comprimir(medidas, codificar, teto = TETO_EM_BYTES) {
    for (const tamanho of tamanhosDaTela(medidas)) {
      for (const qualidade of QUALIDADES) {
        const jpeg = await codificar({ ...tamanho, qualidade });
        if (jpeg.size <= teto) return jpeg;
      }
    }
    return null;
  }

  function paraDataUrl(bytes) {
    let binario = '';
    for (let inicio = 0; inicio < bytes.length; inicio += PEDACO_DO_BASE64) {
      binario += String.fromCharCode(...bytes.subarray(inicio, inicio + PEDACO_DO_BASE64));
    }
    return PREFIXO + btoa(binario);
  }

  const bytesDoDataUrl = dataUrl => Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), letra => letra.charCodeAt(0));

  function desenharEmJpeg(imagem) {
    return ({ largura, altura, qualidade }) => {
      const tela = new OffscreenCanvas(largura, altura);
      tela.getContext('2d').drawImage(imagem, 0, 0, largura, altura);
      return tela.convertToBlob({ type: 'image/jpeg', quality: qualidade });
    };
  }

  async function capturarAJanelaDoNavegador(idDaJanela) {
    const png = await chrome.tabs.captureVisibleTab(idDaJanela, { format: 'png' });
    const imagem = await createImageBitmap(new Blob([bytesDoDataUrl(png)], { type: 'image/png' }));
    try {
      const jpeg = await comprimir({ largura: imagem.width, altura: imagem.height }, desenharEmJpeg(imagem));
      return jpeg && paraDataUrl(new Uint8Array(await jpeg.arrayBuffer()));
    } finally {
      imagem.close();
    }
  }

  const daPaginaDaExtensao = (remetente, origemDaExtensao) => typeof remetente?.url === 'string' && remetente.url.startsWith(origemDaExtensao);
  const temEndereco = remetente => typeof remetente?.url === 'string' && remetente.url !== '';
  const naAbaVisivel = remetente => remetente.tab?.active === true && Number.isInteger(remetente.tab.windowId);
  const noQuadroPrincipal = remetente => remetente.frameId === 0;

  function podePedir(remetente, origemDaExtensao) {
    if (!naAbaVisivel(remetente)) return false;
    if (daPaginaDaExtensao(remetente, origemDaExtensao)) return noQuadroPrincipal(remetente);
    return temEndereco(remetente);
  }

  function criarOAtendente({ capturarAJanela = capturarAJanelaDoNavegador, origemDaExtensao = null } = {}) {
    return (pedido, remetente, responder) => {
      if (!podePedir(remetente, origemDaExtensao ?? chrome.runtime.getURL(''))) return undefined;
      capturarAJanela(remetente.tab.windowId)
        .then(captura => responder(captura ? { ok: true, captura } : { ok: false }))
        .catch(() => responder({ ok: false }));
      return true;
    };
  }

  async function pedirAoFundo(enviar) {
    try {
      const resposta = await enviar({ type: MENSAGEM });
      return resposta?.ok === true && typeof resposta.captura === 'string' ? resposta.captura : null;
    } catch {
      return null;
    }
  }

  async function pedir({
    enviar = pedido => chrome.runtime.sendMessage(pedido),
    marcarFalha = () => raiz.LogRecenteDoContexto?.acao(ACAO_NA_TRILHA, 'falhou'),
  } = {}) {
    const captura = await pedirAoFundo(enviar);
    if (!captura) marcarFalha();
    return captura;
  }

  raiz.RelatoCaptura = Object.freeze({ MENSAGEM, ACAO_NA_TRILHA, TETO_EM_BYTES, QUALIDADES, LARGURA_MINIMA, comprimir, paraDataUrl, criarOAtendente, pedir });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
