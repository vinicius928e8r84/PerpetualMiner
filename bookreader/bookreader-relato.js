'use strict';

(function (raiz) {
  const { textoDaVoz, Atalhos, Veio, CaixinhaDeRelato, RelatoGravado, RelatoMontagem, RelatoEnvio, RelatoFila, RelatoGuardado, RelatoCaptura, FotosDaPagina, LogRecenteDoContexto } = raiz;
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

  async function montarORelato(descricao, { fotos, por, codigo, anexos, captura, cliqueEm }) {
    return RelatoMontagem.montar({
      instalacao: await gravado.instalacao(),
      descricao,
      origem: { tela: 'minerar-foto', por, codigo },
      ambiente: ambienteDaPagina(),
      fontes: {
        armazenamento: await chrome.storage.local.get(RelatoMontagem.CHAVES_DO_ARMAZENAMENTO),
        log: await LogRecenteDoContexto.ler(),
      },
      fotos,
      anexos,
      captura,
      agora: Date.now(),
      cliqueEm,
    });
  }

  function avisarDoResultado(resposta) {
    if (resposta.resultado === RESULTADO.ENVIADO) {
      const ligacao = resposta.url ? { rotulo: textoDaVoz('REL-04.ver'), href: resposta.url } : null;
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.enviado'), { ligacao });
    } else if (resposta.resultado === RESULTADO.EM_REVISAO) {
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.enviado'));
    } else if (resposta.resultado === RelatoFila.GUARDADO) {
      Veio.mostrarToastDeSucesso(RelatoGuardado.textoDoGuardado(resposta, textoDaVoz));
    } else {
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.naoDeu'), { tom: 'erro' });
    }
  }

  async function enviar(descricao, deOnde) {
    try {
      const resposta = await chrome.runtime.sendMessage({ type: MENSAGEM.ENVIAR, relato: await montarORelato(descricao, deOnde) });
      avisarDoResultado((resposta?.ok === true && resposta.desfecho) || { resultado: RESULTADO.INDISPONIVEL });
    } catch {
      avisarDoResultado({ resultado: RESULTADO.INDISPONIVEL });
    }
  }

  async function abrirDepoisDaCaptura({ por = 'lugar-fixo', codigo = null } = {}) {
    const cliqueEm = Date.now();
    const captura = await RelatoCaptura.pedir();
    const deOnde = { fotos: FotosDaPagina.paraORelato(), por, codigo, captura, cliqueEm };
    CaixinhaDeRelato.abrir({
      textos: CaixinhaDeRelato.textosDaVoz(textoDaVoz),
      consentido: await gravado.consentiu(),
      aoConsentir: () => gravado.consentir(),
      aoEnviar: (descricao, anexos) => enviar(descricao, { ...deOnde, anexos }),
    });
  }

  const abrir = RelatoCaptura.umPedidoPorVez(abrirDepoisDaCaptura);

  const semModalAberto = () => !document.querySelector('.veio-scrim:not([hidden])');

  document.getElementById('foto-relato').addEventListener('click', () => abrir());
  Veio.reportarNosAvisos({
    rotulo: textoDaVoz('REL-06.reportar'),
    titulo: textoDaVoz('REL-01.nome'),
    aoReportar: ({ codigo }) => abrir({ por: 'aviso-de-erro', codigo }),
  });
  Atalhos.ouvirOAtalho(Atalhos.ACOES.REPORTAR, () => abrir({ por: 'atalho' }), { quando: semModalAberto });

  raiz.RelatoDaFoto = Object.freeze({ abrir });
})(globalThis.PerpetualMiner);
