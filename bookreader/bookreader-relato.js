'use strict';

(function (raiz) {
  const { textoDaVoz, Atalhos, Veio, CaixinhaDeRelato, RelatoGravado, RelatoMontagem, RelatoCaptura, RelatoEnvio, RelatoFila, FotosDaPagina, LogRecenteDoContexto } = raiz;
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

  async function montarORelato(descricao, { fotos, por, captura }) {
    return RelatoMontagem.montar({
      instalacao: await gravado.instalacao(),
      descricao,
      origem: { tela: 'minerar-foto', por },
      ambiente: ambienteDaPagina(),
      fontes: {
        armazenamento: await chrome.storage.local.get(RelatoMontagem.CHAVES_DO_ARMAZENAMENTO),
        log: await LogRecenteDoContexto.ler(),
      },
      fotos,
      captura,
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

  async function enviar(descricao, { captura, ...deOnde }) {
    try {
      const relato = await montarORelato(descricao, { ...deOnde, captura: await captura.imagem });
      const resposta = await chrome.runtime.sendMessage({ type: MENSAGEM.ENVIAR, relato });
      avisarDoResultado((resposta?.ok === true && resposta.desfecho) || { resultado: RESULTADO.INDISPONIVEL });
    } catch {
      avisarDoResultado({ resultado: RESULTADO.INDISPONIVEL });
    }
  }

  async function abrir({ por = 'lugar-fixo' } = {}) {
    const deOnde = { fotos: FotosDaPagina.paraORelato(), por };
    const captura = await RelatoCaptura.capturar();
    CaixinhaDeRelato.abrir({
      textos: CaixinhaDeRelato.textosDaVoz(textoDaVoz),
      consentido: await gravado.consentiu(),
      aoConsentir: () => gravado.consentir(),
      aoEnviar: descricao => enviar(descricao, { ...deOnde, captura }),
    });
  }

  const semModalAberto = () => !document.querySelector('.veio-scrim:not([hidden])');

  document.getElementById('foto-relato').addEventListener('click', () => abrir());
  Atalhos.ouvirOAtalho(Atalhos.ACOES.REPORTAR, () => abrir({ por: 'atalho' }), { quando: semModalAberto });

  raiz.RelatoDaFoto = Object.freeze({ abrir });
})(globalThis.PerpetualMiner);
