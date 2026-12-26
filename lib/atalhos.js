'use strict';

(function (raiz) {
  const ACOES = Object.freeze({ LEGENDA: 'legenda', SELECAO: 'selecao', REPORTAR: 'reportar' });
  const DE_MINERAR = Object.freeze([ACOES.LEGENDA, ACOES.SELECAO]);

  const CHAVES_DOS_ATALHOS = Object.freeze({
    [ACOES.LEGENDA]: 'pm_atalho_legenda',
    [ACOES.SELECAO]: 'pm_atalho',
    [ACOES.REPORTAR]: 'pm_atalho_reportar',
  });

  const ATALHOS_PADRAO = Object.freeze({
    [ACOES.LEGENDA]: Object.freeze({
      type: 'keyboard', button: null, code: 'KeyS', altKey: true, ctrlKey: false, shiftKey: false, label: 'Alt+S',
    }),
    [ACOES.SELECAO]: null,
    [ACOES.REPORTAR]: Object.freeze({
      type: 'keyboard', button: null, code: 'KeyR', altKey: true, ctrlKey: false, shiftKey: false, label: 'Alt+R',
    }),
  });

  const AVISO_DE_ATALHO_NOVO = 'ATALHOS_MUDARAM';

  const BOTOES_DO_MOUSE = { 1: 'CFG-14.botaoDoMeio', 3: 'CFG-14.botaoVoltar', 4: 'CFG-14.botaoAvancar' };
  const TECLAS_MODIFICADORAS = ['Control', 'Shift', 'Alt', 'Meta'];

  function lerAtalhos(aoLer) {
    chrome.storage.local.get(gravacaoDosAtalhos(ATALHOS_PADRAO), dados => aoLer(
      Object.fromEntries(Object.values(ACOES).map(acao => [acao, dados[CHAVES_DOS_ATALHOS[acao]] ?? null])),
    ));
  }

  const mudouUmAtalho = (mudancas, area) => area === 'local' && Object.values(CHAVES_DOS_ATALHOS).some(chave => chave in mudancas);

  function ouvirOArmazenamento(aoMudar) {
    chrome.storage.onChanged.addListener((mudancas, area) => {
      if (mudouUmAtalho(mudancas, area)) lerAtalhos(aoMudar);
    });
  }

  function ouvirOAvisoDoServiceWorker(aoMudar) {
    chrome.runtime.onMessage.addListener(mensagem => {
      if (mensagem?.type === AVISO_DE_ATALHO_NOVO) aoMudar(mensagem.atalhos);
    });
    globalThis.addEventListener('pageshow', evento => {
      if (evento.persisted) lerAtalhos(aoMudar);
    });
  }

  async function avisarAsAbas(atalhos) {
    const abas = await chrome.tabs.query({});
    for (const aba of abas) chrome.tabs.sendMessage(aba.id, { type: AVISO_DE_ATALHO_NOVO, atalhos }).catch(() => {});
  }

  const estaNaPaginaDoSite = () => !chrome.tabs;
  const estaNoServiceWorker = typeof importScripts === 'function';
  if (estaNoServiceWorker) ouvirOArmazenamento(avisarAsAbas);

  function acompanharAtalhos(aoMudar) {
    lerAtalhos(aoMudar);
    if (estaNaPaginaDoSite()) ouvirOAvisoDoServiceWorker(aoMudar);
    else ouvirOArmazenamento(aoMudar);
  }

  const juntaComAAntigaDeSelecao = (atalhos, acao, novo) => acao === ACOES.LEGENDA && mesmoAtalho(novo, atalhos[ACOES.SELECAO]);

  function gravarAtalho(atalhos, acao, novo) {
    const mudou = { [acao]: novo };
    if (juntaComAAntigaDeSelecao(atalhos, acao, novo)) mudou[ACOES.SELECAO] = null;
    chrome.storage.local.set(gravacaoDosAtalhos(mudou, Object.keys(mudou)));
    return { ...atalhos, ...mudou };
  }

  function quemJaTemOAtalho(atalhos, acao, novo) {
    if (juntaComAAntigaDeSelecao(atalhos, acao, novo)) return null;
    return Object.values(ACOES).find(dela => dela !== acao && mesmoAtalho(novo, atalhos[dela])) ?? null;
  }

  function atalhoAntigoDeSelecao(atalhos) {
    const antigo = atalhos[ACOES.SELECAO];
    return mesmoAtalho(antigo, atalhos[ACOES.LEGENDA]) ? null : antigo;
  }

  function restaurarAtalhosPadrao(acoes = Object.values(ACOES)) {
    return chrome.storage.local.set(gravacaoDosAtalhos(ATALHOS_PADRAO, acoes));
  }

  function gravacaoDosAtalhos(atalhos, acoes = Object.values(ACOES)) {
    return Object.fromEntries(acoes.map(acao => [CHAVES_DOS_ATALHOS[acao], atalhos[acao]]));
  }

  function estaNoPadrao(atalhos, acoes = Object.values(ACOES)) {
    return acoes.every(acao => mesmoAtalho(atalhos[acao], ATALHOS_PADRAO[acao]));
  }

  function quemMineraComOAtalho(atalhos, acao) {
    if (DE_MINERAR.includes(acao) || !atalhos[acao]) return null;
    return DE_MINERAR.find(deMinerar => mesmoAtalho(atalhos[acao], atalhos[deMinerar])) ?? null;
  }

  function ehOAtalhoParaUsar(atalhos, acao, evento) {
    if (!evento.isTrusted || quemMineraComOAtalho(atalhos, acao)) return false;
    return correspondeAoAtalho(atalhos[acao], evento) && !digitandoNumCampo(evento);
  }

  function ouvirOAtalho(acao, aoUsar, { quando = () => true } = {}) {
    let atalhos = { ...ATALHOS_PADRAO };
    acompanharAtalhos(lidos => { atalhos = lidos; });
    function aoApertar(evento) {
      if (!ehOAtalhoParaUsar(atalhos, acao, evento) || !quando()) return;
      evento.preventDefault();
      evento.stopImmediatePropagation();
      if (evento.type === 'mousedown') guardarSolturaDoBotao(evento.button);
      if (!evento.repeat) aoUsar();
    }
    for (const tipo of ['keydown', 'mousedown']) document.addEventListener(tipo, aoApertar, true);
  }

  const temModificador = modificadores => modificadores.altKey || modificadores.ctrlKey || modificadores.shiftKey;
  const ehBotaoPrincipalOuDeContexto = evento => evento.button === 0 || evento.button === 2;

  function atalhoDeTeclado(evento, modificadores) {
    if (TECLAS_MODIFICADORAS.includes(evento.key) || !temModificador(modificadores)) return null;
    return { type: 'keyboard', button: null, code: evento.code, ...modificadores };
  }

  function atalhoDeMouse(evento, modificadores) {
    if (ehBotaoPrincipalOuDeContexto(evento)) return null;
    return { type: 'mouse', button: evento.button, code: null, ...modificadores };
  }

  function atalhoDoEvento(evento) {
    if (evento.metaKey) return null;
    const modificadores = modificadoresDoEvento(evento);
    const atalho = evento.type === 'keydown' ? atalhoDeTeclado(evento, modificadores) : atalhoDeMouse(evento, modificadores);
    return atalho && { ...atalho, label: rotuloDoAtalho(atalho) };
  }

  const soltura = { botao: null, todas: false, guardaPosta: false };

  function guardarSolturaDoBotao(botao) {
    soltura.botao = botao;
    porAGuardaDaSoltura();
  }

  function guardarTodasAsSolturas(ligado) {
    soltura.todas = ligado;
    porAGuardaDaSoltura();
  }

  function porAGuardaDaSoltura() {
    if (soltura.guardaPosta) return;
    soltura.guardaPosta = true;
    for (const tipo of ['mouseup', 'auxclick']) document.addEventListener(tipo, aoSoltar, true);
  }

  function aoSoltar(evento) {
    if (evento.button === 0 || evento.button === 2) return;
    if (!soltura.todas && evento.button !== soltura.botao) return;
    evento.preventDefault();
    evento.stopImmediatePropagation();
    if (evento.type === 'auxclick' && evento.button === soltura.botao) soltura.botao = null;
  }

  const MODIFICADORES = ['altKey', 'ctrlKey', 'shiftKey'];
  const mesmosModificadores = (a, b) => MODIFICADORES.every(modificador => Boolean(a[modificador]) === Boolean(b[modificador]));
  const mesmaTecla = (a, b) => (a.type === 'mouse' ? a.button === b.button : a.code === b.code);

  function mesmoAtalho(a, b) {
    if (!a || !b) return !a && !b;
    return a.type === b.type && mesmosModificadores(a, b) && mesmaTecla(a, b);
  }

  function correspondeAoAtalho(atalho, evento) {
    if (!atalho || evento.metaKey) return false;
    if (atalho.type === 'keyboard' && evento.type !== 'keydown') return false;
    if (atalho.type === 'mouse' && evento.type !== 'mousedown') return false;
    return mesmoAtalho(atalho, {
      type: atalho.type, code: evento.code, button: evento.button, ...modificadoresDoEvento(evento),
    });
  }

  function modificadoresDoEvento(evento) {
    return { altKey: evento.altKey, ctrlKey: evento.ctrlKey, shiftKey: evento.shiftKey };
  }

  const QUE_NAO_SE_DIGITA = ['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit'];

  const CAMPOS_DE_DIGITAR = ['textarea', 'select'];

  const focoDentroDaSombra = alvo => (alvo instanceof Element ? globalThis.chrome?.dom?.openOrClosedShadowRoot?.(alvo)?.activeElement : null);

  function focoDeVerdade(evento) {
    let alvo = evento.composedPath?.()[0] || evento.target;
    for (let foco = focoDentroDaSombra(alvo); foco; foco = focoDentroDaSombra(alvo)) alvo = foco;
    return alvo;
  }

  const ehInputDeDigitar = alvo => alvo.localName === 'input' && !QUE_NAO_SE_DIGITA.includes(alvo.type);

  function ehCampoDeDigitar(alvo) {
    if (!(alvo instanceof Element)) return false;
    return alvo.isContentEditable || CAMPOS_DE_DIGITAR.includes(alvo.localName) || ehInputDeDigitar(alvo);
  }

  function digitandoNumCampo(evento) {
    return ehCampoDeDigitar(focoDeVerdade(evento));
  }

  const modificadoresDoRotulo = atalho => [atalho.ctrlKey && 'Ctrl', atalho.altKey && 'Alt', atalho.shiftKey && 'Shift'].filter(Boolean);

  function teclaDoMouse(atalho) {
    const botao = BOTOES_DO_MOUSE[atalho.button];
    return botao ? raiz.textoDaVoz(botao) : raiz.textoDaVoz('CFG-14.outro', { n: String(atalho.button) });
  }

  const teclaDoTeclado = atalho => atalho.code.replace(/^(Key|Digit)/, '');

  function rotuloDoAtalho(atalho) {
    if (!atalho) return '';
    if (atalho.type !== 'mouse' && !atalho.code) return atalho.label || '';
    const tecla = atalho.type === 'mouse' ? teclaDoMouse(atalho) : teclaDoTeclado(atalho);
    return [...modificadoresDoRotulo(atalho), tecla].join('+');
  }

  raiz.Atalhos = {
    ACOES,
    ATALHOS_PADRAO,
    DE_MINERAR,
    acompanharAtalhos,
    atalhoAntigoDeSelecao,
    atalhoDoEvento,
    correspondeAoAtalho,
    digitandoNumCampo,
    estaNoPadrao,
    gravarAtalho,
    guardarSolturaDoBotao,
    guardarTodasAsSolturas,
    mesmoAtalho,
    ouvirOAtalho,
    quemJaTemOAtalho,
    quemMineraComOAtalho,
    restaurarAtalhosPadrao,
    rotuloDoAtalho,
  };
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
