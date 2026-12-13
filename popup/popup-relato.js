'use strict';

(function (raiz) {
  const { textoDaVoz, Veio, CaixinhaDeRelato, RelatoGravado, RelatoMontagem, RelatoEnvio, RelatoFila, RelatoGuardado, ConexaoAnki, LogRecenteDoContexto } = raiz;
  const { RESULTADO } = RelatoEnvio;
  const { MENSAGEM } = RelatoFila;
  const { SITUACAO } = ConexaoAnki;

  const porId = id => document.getElementById(id);
  const gravado = RelatoGravado.criar(chrome.storage.local);
  const IDIOMAS_DOS_QUADROS = ['en', 'ru'];
  const POR_SITE_SEM_SUPORTE = 'site-sem-suporte';

  function ambienteDoPopup() {
    return {
      versao: chrome.runtime.getManifest().version,
      agente: navigator.userAgent,
      idioma: navigator.language,
      janela: { largura: window.innerWidth, altura: window.innerHeight },
      tema: document.documentElement.getAttribute('data-tema'),
    };
  }

  function daConexao() {
    const saude = ConexaoAnki.saude();
    const pareamento = ConexaoAnki.pareamento();
    const situacao = ConexaoAnki.situacao();
    return {
      respondeu: situacao === SITUACAO.CONECTANDO ? null : situacao === SITUACAO.LIGADA,
      versao: saude?.versao ?? null,
      pareada: pareamento === null ? null : pareamento === 'pareada',
      perfilEscolhido: saude ? Boolean(saude.perfil) : null,
      outrasCopias: saude ? saude.outrasCopias : null,
    };
  }

  function estadoDoQuadroMostrado(azulejo) {
    if (azulejo.querySelector('.popup-azulejo__espera:not([hidden])')) return 'esperando_o_anki';
    if (azulejo.querySelector('.popup-azulejo__no-limite')) return 'no_limite';
    return azulejo.querySelector('input[role="switch"]').checked ? 'ligada' : 'desligada';
  }

  function estadoDoQuadro(azulejos, idioma) {
    if (azulejos.getAttribute('aria-busy') === 'true') return 'carregando';
    const azulejo = azulejos.querySelector(`.popup-azulejo[data-idioma="${idioma}"]`);
    if (azulejo) return estadoDoQuadroMostrado(azulejo);
    return azulejos.querySelector('.popup-azulejos__falha') ? 'falhou' : null;
  }

  function avisoDeLinha() {
    if (porId('azulejos').querySelector('.popup-azulejos__falha')) return 'POP-16';
    return porId('selo-vocabulario').hidden ? null : 'POP-17';
  }

  function oQueOPopupMostra() {
    const azulejos = porId('azulejos');
    return {
      quadrosDaMineracao: Object.fromEntries(IDIOMAS_DOS_QUADROS.map(idioma => [idioma, estadoDoQuadro(azulejos, idioma)])),
      aviso: avisoDeLinha(),
    };
  }

  async function montarORelato(descricao, popup, { video, anexos, cliqueEm }) {
    return RelatoMontagem.montar({
      instalacao: await gravado.instalacao(),
      descricao,
      origem: { tela: 'popup', por: video ? POR_SITE_SEM_SUPORTE : 'lugar-fixo' },
      ambiente: ambienteDoPopup(),
      fontes: {
        armazenamento: await chrome.storage.local.get(RelatoMontagem.CHAVES_DO_ARMAZENAMENTO),
        conexao: daConexao(),
        log: await LogRecenteDoContexto.ler(),
      },
      popup,
      video,
      anexos,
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

  async function pedirAoFundo(pedido) {
    try {
      const resposta = await chrome.runtime.sendMessage(pedido);
      return resposta?.ok === true ? resposta : null;
    } catch {
      return null;
    }
  }

  async function enviar(descricao, popup, extras) {
    try {
      const resposta = await pedirAoFundo({ type: MENSAGEM.ENVIAR, relato: await montarORelato(descricao, popup, extras) });
      avisarDoResultado(resposta?.desfecho ?? { resultado: RESULTADO.INDISPONIVEL });
    } catch {
      avisarDoResultado({ resultado: RESULTADO.INDISPONIVEL });
    }
  }

  async function abrir({ video = null } = {}) {
    const cliqueEm = Date.now();
    const popup = oQueOPopupMostra();
    CaixinhaDeRelato.abrir({
      textos: video ? CaixinhaDeRelato.textosDoSiteSemSuporte(textoDaVoz) : CaixinhaDeRelato.textosDaVoz(textoDaVoz),
      consentido: await gravado.consentiu(),
      aoConsentir: () => gravado.consentir(),
      aoEnviar: (descricao, anexos) => enviar(descricao, popup, { video, anexos, cliqueEm }),
    });
  }

  async function siteSemSuporteDaAba() {
    try {
      const [aba] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!aba?.id) return null;
      const resposta = await chrome.tabs.sendMessage(aba.id, { type: 'SITE_SEM_SUPORTE' });
      return resposta?.semSuporte === true ? resposta : null;
    } catch {
      return null;
    }
  }

  async function avisarDoSiteSemSuporte() {
    const resposta = await siteSemSuporteDaAba();
    if (!resposta) return;
    const aviso = Veio.montarAviso({
      abertura: textoDaVoz('REL-08.aviso'),
      texto: textoDaVoz('REL-08.apoio'),
      icone: 'info',
      tom: 'info',
      acao: { rotulo: textoDaVoz('REL-08.enviar'), aoUsar: () => abrir({ video: resposta.video }) },
      fechavel: false,
    });
    aviso.id = 'sem-suporte';
    porId('relato-abrir').hidden = true;
    document.querySelector('.popup-corpo').prepend(aviso);
  }

  let guardados = 0;

  function desenharAFila() {
    porId('relato-selo').hidden = guardados === 0;
    porId('relato-selo').textContent = guardados || '';
    porId('relatos-guardados').hidden = guardados === 0;
    porId('relatos-guardados-texto').textContent = guardados ? textoDaVoz('REL-05.guardados', { n: guardados }) : '';
  }

  function guardarAContagem(valor) {
    const novo = RelatoFila.quantos(valor);
    if (novo === guardados) return;
    guardados = novo;
    desenharAFila();
  }

  function acompanharAFila() {
    chrome.storage.local.get({ [RelatoFila.CHAVE]: null }).then(lido => guardarAContagem(lido[RelatoFila.CHAVE]));
    chrome.storage.onChanged.addListener((mudancas, area) => {
      if (area === 'local' && RelatoFila.CHAVE in mudancas) guardarAContagem(mudancas[RelatoFila.CHAVE].newValue);
    });
  }

  function iniciar() {
    const botao = porId('relato-abrir');
    botao.prepend(Veio.iconeVeio('relato'), textoDaVoz('REL-06.reportar'));
    botao.addEventListener('click', () => abrir());
    const tentarAgora = porId('relatos-tentar-agora');
    tentarAgora.textContent = textoDaVoz('REL-05.tentarAgora');
    tentarAgora.addEventListener('click', () => pedirAoFundo({ type: MENSAGEM.TENTAR_AGORA }));
    acompanharAFila();
    avisarDoSiteSemSuporte();
  }

  document.addEventListener('DOMContentLoaded', iniciar);

  raiz.RelatoDoPopup = Object.freeze({ abrir });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
