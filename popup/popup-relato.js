'use strict';

(function (raiz) {
  const { textoDaVoz, Veio, Reportar, ConexaoAnki, Atalhos } = raiz;
  const { SITUACAO } = ConexaoAnki;

  const porId = id => document.getElementById(id);
  const reportar = Reportar.criar();
  const IDIOMAS_DOS_QUADROS = ['en', 'ru'];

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

  function abrir({ video = null } = {}) {
    return reportar.abrir({
      por: video ? Reportar.POR_SITE_SEM_SUPORTE : 'lugar-fixo',
      tela: 'popup',
      campos: () => ({ popup: oQueOPopupMostra(), video }),
      fontes: () => ({ conexao: daConexao() }),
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

  const lerOAtalhoDeMinerar = () => new Promise(aoLer => Atalhos.acompanharAtalhos(({ legenda }) => aoLer(legenda)));

  async function comoMinerarOTexto() {
    const atalho = Atalhos.rotuloDoAtalho(await lerOAtalhoDeMinerar());
    return atalho ? textoDaVoz('REL-08.apoio', { atalho }) : textoDaVoz('REL-08.apoioSemAtalho');
  }

  async function avisarDoSiteSemSuporte() {
    const resposta = await siteSemSuporteDaAba();
    if (!resposta) return;
    const aviso = Veio.montarAviso({
      abertura: textoDaVoz('REL-08.aviso'),
      texto: await comoMinerarOTexto(),
      icone: 'info',
      tom: 'info',
      acao: { rotulo: textoDaVoz('REL-08.enviar'), aoUsar: () => abrir({ video: resposta.video }) },
      fechavel: false,
    });
    aviso.id = 'sem-suporte';
    aviso.classList.add('popup-sem-suporte');
    porId('relato-abrir').hidden = true;
    document.querySelector('.popup-corpo').prepend(aviso);
  }

  function desenharAFila(guardados) {
    porId('relato-selo').hidden = guardados === 0;
    porId('relato-selo').textContent = guardados || '';
    porId('relatos-guardados').hidden = guardados === 0;
    porId('relatos-guardados-texto').textContent = guardados ? textoDaVoz('REL-05.guardados', { n: guardados }) : '';
  }

  function iniciar() {
    const botao = porId('relato-abrir');
    botao.prepend(Veio.iconeVeio('relato'), textoDaVoz('REL-06.reportar'));
    botao.addEventListener('click', () => abrir());
    const tentarAgora = porId('relatos-tentar-agora');
    tentarAgora.textContent = textoDaVoz('REL-05.tentarAgora');
    tentarAgora.addEventListener('click', () => reportar.tentarAgora());
    reportar.acompanharAFila(desenharAFila);
    avisarDoSiteSemSuporte();
  }

  document.addEventListener('DOMContentLoaded', iniciar);

  raiz.RelatoDoPopup = Object.freeze({ abrir });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
