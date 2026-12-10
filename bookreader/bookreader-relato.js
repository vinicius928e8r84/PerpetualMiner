'use strict';

(function (raiz) {
  const { textoDaVoz, Veio, CaixinhaDeRelato, RelatoGravado, RelatoMontagem, RelatoEnvio, RelatoFila, FotosDaPagina, LogRecenteDoContexto } = raiz;
  const { RESULTADO } = RelatoEnvio;
  const { MENSAGEM } = RelatoFila;

  const gravado = RelatoGravado.criar(chrome.storage.local);

  function ambienteDaPagina() {
    return {
      versao: chrome.runtime.getManifest().version,
      agente: navigator.userAgent,
      idioma: navigator.language,
      janela: { largura: window.innerWidth, altura: window.innerHeight },
      tema: document.documentElement.getAttribute('data-tema'),
    };
  }

  async function montarORelato(descricao, fotos) {
    return RelatoMontagem.montar({
      instalacao: await gravado.instalacao(),
      descricao,
      origem: { tela: 'minerar-foto', por: 'lugar-fixo' },
      ambiente: ambienteDaPagina(),
      fontes: {
        armazenamento: await chrome.storage.local.get(RelatoMontagem.CHAVES_DO_ARMAZENAMENTO),
        log: await LogRecenteDoContexto.ler(),
      },
      fotos,
      agora: Date.now(),
    });
  }

  function avisarDoResultado(resposta) {
    if (resposta.resultado === RESULTADO.ENVIADO) {
      const ligacao = resposta.url ? { rotulo: textoDaVoz('REL-04.ver'), href: resposta.url } : null;
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.enviado'), { ligacao });
    } else if (resposta.resultado === RESULTADO.EM_REVISAO) {
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.enviado'));
    } else if (resposta.resultado === RelatoFila.GUARDADO) {
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.guardado'));
    } else {
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.naoDeu'), { tom: 'erro' });
    }
  }

  async function enviar(descricao, fotos) {
    try {
      const resposta = await chrome.runtime.sendMessage({ type: MENSAGEM.ENVIAR, relato: await montarORelato(descricao, fotos) });
      avisarDoResultado((resposta?.ok === true && resposta.desfecho) || { resultado: RESULTADO.INDISPONIVEL });
    } catch {
      avisarDoResultado({ resultado: RESULTADO.INDISPONIVEL });
    }
  }

  async function abrir() {
    const fotos = FotosDaPagina.paraORelato();
    CaixinhaDeRelato.abrir({
      textos: CaixinhaDeRelato.textosDaVoz(textoDaVoz),
      consentido: await gravado.consentiu(),
      aoConsentir: () => gravado.consentir(),
      aoEnviar: descricao => enviar(descricao, fotos),
    });
  }

  document.getElementById('foto-relato').addEventListener('click', abrir);

  raiz.RelatoDaFoto = Object.freeze({ abrir });
})(globalThis.PerpetualMiner);
