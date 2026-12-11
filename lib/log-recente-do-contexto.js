'use strict';

(function (raiz) {
  const { LogRecente, LogRecenteGravado } = raiz;
  const ESPERA_MS = 300;
  const MENSAGEM_PARA_O_SERVICE_WORKER = 'LOG_RECENTE';
  const PAGINAS_DA_EXTENSAO = Object.freeze({ '/painel/painel.html': 'painel', '/popup/popup.html': 'popup', '/bookreader/bookreader.html': 'foto' });
  const vazio = () => ({ erros: [], trilha: [] });
  const semEfeito = () => {};

  function contextoDe({ janela, local }) {
    if (typeof janela.ServiceWorkerGlobalScope === 'function' && janela instanceof janela.ServiceWorkerGlobalScope) return 'service-worker';
    if (local.protocol === 'chrome-extension:') return PAGINAS_DA_EXTENSAO[local.pathname] ?? null;
    return 'pagina';
  }

  function criarOColetor({ despachar, relogio }) {
    let lote = vazio();
    let marca = null;

    function descarregar() {
      relogio.cancelar(marca);
      marca = null;
      const pronto = lote;
      lote = vazio();
      if (!pronto.erros.length && !pronto.trilha.length) return Promise.resolve();
      return Promise.resolve().then(() => despachar(pronto)).catch(semEfeito);
    }

    const agendar = () => { marca ??= relogio.depois(descarregar, ESPERA_MS); };

    return {
      erro(bruto) { lote.erros = LogRecente.somarErro(lote.erros, bruto); agendar(); },
      passo(bruto) { lote.trilha = LogRecente.somarPasso(lote.trilha, bruto); agendar(); },
      descarregar,
    };
  }

  function ouvirOsErros({ janela, contexto, idDaExtensao, coletor, agora }) {
    const opcoes = { contexto, idDaExtensao, soDaExtensao: contexto === 'pagina' };
    const aoFalhar = evento => {
      try {
        const erro = LogRecente.doEvento(evento, { ...opcoes, agora: agora() });
        if (erro) coletor.erro(erro);
      } catch { semEfeito(); }
    };
    janela.addEventListener('error', aoFalhar);
    janela.addEventListener('unhandledrejection', aoFalhar);
    janela.addEventListener('pagehide', coletor.descarregar);
  }

  function criar({ contexto, janela = null, idDaExtensao, agora = () => Date.now(), relogio, armazenamento, travar, enviar }) {
    const gravado = armazenamento ? LogRecenteGravado.criar({ armazenamento, travar }) : null;
    const despachar = gravado ? lote => gravado.gravar(lote) : lote => enviar({ type: MENSAGEM_PARA_O_SERVICE_WORKER, lote });
    const coletor = criarOColetor({ despachar, relogio });
    if (janela) ouvirOsErros({ janela, contexto, idDaExtensao, coletor, agora });

    const passo = (tipo, codigo) => {
      try { coletor.passo({ tipo, codigo, quando: agora() }); } catch { semEfeito(); }
    };

    return {
      contexto,
      tela: codigo => passo('tela', codigo),
      mensagem: codigo => passo('mensagem', codigo),
      acao: (nome, resultado) => passo('acao', `${nome} ${resultado}`),
      visto(texto) {
        const codigo = raiz.codigoDoTexto?.(texto);
        if (codigo) passo('mensagem', codigo);
      },
      descarregar: coletor.descarregar,
      receber: lote => (gravado ? gravado.gravar(lote) : Promise.resolve(false)),
      async ler() {
        await coletor.descarregar();
        return gravado ? gravado.ler() : vazio();
      },
    };
  }

  function iniciar() {
    if (!globalThis.location || typeof chrome === 'undefined') return null;
    const contexto = contextoDe({ janela: globalThis, local: globalThis.location });
    if (!contexto) return null;
    const noContentScript = contexto === 'pagina';
    return criar({
      contexto,
      janela: globalThis,
      idDaExtensao: chrome.runtime.id,
      relogio: { depois: (fazer, ms) => setTimeout(fazer, ms), cancelar: marca => clearTimeout(marca) },
      armazenamento: noContentScript ? null : chrome.storage.local,
      travar: (nome, fazer) => navigator.locks.request(nome, fazer),
      enviar: pedido => chrome.runtime.sendMessage(pedido),
    });
  }

  const SEM_REGISTRO = Object.freeze({
    contexto: null, tela: semEfeito, mensagem: semEfeito, acao: semEfeito, visto: semEfeito,
    descarregar: () => Promise.resolve(), receber: () => Promise.resolve(false), ler: () => Promise.resolve(vazio()),
  });

  raiz.LogRecenteDoContexto = Object.freeze({
    MENSAGEM_PARA_O_SERVICE_WORKER, criar, contextoDe,
    ...(iniciar() || SEM_REGISTRO),
  });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
