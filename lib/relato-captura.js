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
  const naAbaVisivel = remetente => remetente.tab?.active === true && Number.isInteger(remetente.tab.windowId);
  const noQuadroPrincipal = remetente => remetente.frameId === 0;

  const PEDIDO = Object.freeze({ NEGADO: 'negado', PIXELS: 'pixels', GAVETA: 'gaveta' });

  function quemPede(remetente, origemDaExtensao) {
    if (!naAbaVisivel(remetente)) return PEDIDO.NEGADO;
    if (!daPaginaDaExtensao(remetente, origemDaExtensao)) return PEDIDO.GAVETA;
    return noQuadroPrincipal(remetente) ? PEDIDO.PIXELS : PEDIDO.NEGADO;
  }

  function criarAGaveta({ armazenamento = chrome.storage.session } = {}) {
    const chaveDa = idDaAba => `pm_captura_da_aba_${idDaAba}`;
    return {
      guardar: (idDaAba, captura) => armazenamento.set({ [chaveDa(idDaAba)]: captura }),
      limpar: idDaAba => armazenamento.remove(chaveDa(idDaAba)),
      async retirar(idDaAba) {
        const chave = chaveDa(idDaAba);
        const { [chave]: captura } = await armazenamento.get(chave);
        await armazenamento.remove(chave);
        return typeof captura === 'string' ? captura : null;
      },
    };
  }

  function criarOAtendente({ capturarAJanela = capturarAJanelaDoNavegador, origemDaExtensao = null, gaveta } = {}) {
    return (pedido, remetente, responder) => {
      const quem = quemPede(remetente, origemDaExtensao ?? chrome.runtime.getURL(''));
      if (quem === PEDIDO.NEGADO) return undefined;
      const idDaAba = remetente.tab.id;
      const responderComAImagem = captura => (captura ? { ok: true, captura } : { ok: false });
      const guardarNaGaveta = async captura => {
        if (captura) await gaveta.guardar(idDaAba, captura);
        else await gaveta.limpar(idDaAba);
        return { ok: Boolean(captura) };
      };
      const limparAGavetaAntes = () => (quem === PEDIDO.PIXELS ? undefined : gaveta.limpar(idDaAba));
      Promise.resolve()
        .then(limparAGavetaAntes)
        .then(() => capturarAJanela(remetente.tab.windowId))
        .catch(() => null)
        .then(quem === PEDIDO.PIXELS ? responderComAImagem : guardarNaGaveta)
        .catch(() => ({ ok: false }))
        .then(responder);
      return true;
    };
  }

  async function pedirAoFundo(enviar) {
    try {
      return await enviar({ type: MENSAGEM });
    } catch {
      return null;
    }
  }

  const marcarNaTrilha = () => raiz.LogRecenteDoContexto?.acao(ACAO_NA_TRILHA, 'falhou');

  async function pedir({ enviar = pedido => chrome.runtime.sendMessage(pedido), marcarFalha = marcarNaTrilha } = {}) {
    const resposta = await pedirAoFundo(enviar);
    const captura = resposta?.ok === true && typeof resposta.captura === 'string' ? resposta.captura : null;
    if (!captura) marcarFalha();
    return captura;
  }

  async function pedirParaGuardar({ enviar = pedido => chrome.runtime.sendMessage(pedido), marcarFalha = marcarNaTrilha } = {}) {
    const guardada = (await pedirAoFundo(enviar))?.ok === true;
    if (!guardada) marcarFalha();
    return guardada;
  }

  function umPedidoPorVez(fazer) {
    let emCurso = null;
    return (...argumentos) => (emCurso ||= fazer(...argumentos).finally(() => { emCurso = null; }));
  }

  raiz.RelatoCaptura = Object.freeze({ MENSAGEM, ACAO_NA_TRILHA, TETO_EM_BYTES, QUALIDADES, LARGURA_MINIMA, comprimir, paraDataUrl, criarAGaveta, criarOAtendente, pedir, pedirParaGuardar, umPedidoPorVez });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
