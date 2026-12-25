'use strict';

(function (raiz) {
  const LINGUAS = Object.freeze({ PORTUGUES: 'pt', INGLES: 'en' });
  const CHAVE = 'pm_lingua';
  const PRIMEIRA_VERSAO_BILINGUE = null;
  const AUTOMATICA = 'auto';
  const NOMES = Object.freeze({ [LINGUAS.PORTUGUES]: 'Português', [LINGUAS.INGLES]: 'English' });

  const linguaDoNavegador = idioma => (/^pt(?:-|$)/i.test(idioma ?? '') ? LINGUAS.PORTUGUES : LINGUAS.INGLES);

  const linguaValida = valor => (Object.values(LINGUAS).includes(valor) ? valor : null);

  function ehAnterior(versao, referencia) {
    const [esta, aquela] = [versao, referencia].map(texto => texto.split('.').map(Number));
    for (let i = 0; i < Math.max(esta.length, aquela.length); i++) {
      const diferenca = (esta[i] ?? 0) - (aquela[i] ?? 0);
      if (diferenca !== 0) return diferenca < 0;
    }
    return false;
  }

  const escolhaValida = valor => linguaValida(valor) ?? AUTOMATICA;

  function veioDeVersaoSoEmPortugues(evento, primeiraBilingue) {
    const atualizacao = evento?.reason === 'update' && evento.previousVersion;
    if (!primeiraBilingue || !atualizacao) return false;
    return ehAnterior(evento.previousVersion, primeiraBilingue);
  }

  async function lerDaArea(area) {
    const lido = await area.get(CHAVE).catch(() => null);
    return lido?.[CHAVE];
  }

  function criar({ primeiraBilingue = PRIMEIRA_VERSAO_BILINGUE, navegador, area, espelho }) {
    const bilingue = Boolean(primeiraBilingue);
    let guardada = linguaValida(espelho?.getItem(CHAVE));

    const atual = () => (bilingue ? guardada ?? linguaDoNavegador(navegador()) : LINGUAS.PORTUGUES);
    const escolha = () => guardada ?? AUTOMATICA;

    function lembrar(valor) {
      guardada = linguaValida(valor);
      espelho?.setItem(CHAVE, valor);
    }

    async function carregar() {
      if (!bilingue) return atual();
      const valor = await lerDaArea(area);
      if (valor !== undefined) lembrar(valor);
      return atual();
    }

    async function escolher(valor) {
      const escolhida = escolhaValida(valor);
      lembrar(escolhida);
      await area.set({ [CHAVE]: escolhida });
    }

    async function aoInstalar(evento) {
      if (veioDeVersaoSoEmPortugues(evento, primeiraBilingue)) await escolher(LINGUAS.PORTUGUES);
    }

    return { bilingue, atual, escolha, carregar, escolher, aoInstalar };
  }

  const emPaginaDaExtensao = globalThis.location?.protocol === 'chrome-extension:';
  const daExtensao = criar({
    navegador: () => chrome.i18n.getUILanguage(),
    area: { get: async chave => chrome.storage.local.get(chave), set: async valores => chrome.storage.local.set(valores) },
    espelho: emPaginaDaExtensao ? globalThis.localStorage : undefined,
  });
  const pintada = daExtensao.atual();
  daExtensao.carregar().then(lida => {
    if (emPaginaDaExtensao && lida !== pintada) globalThis.location.reload();
  });

  raiz.LinguaDaInterface = Object.freeze({ LINGUAS, NOMES, AUTOMATICA, CHAVE, PRIMEIRA_VERSAO_BILINGUE, criar, ...daExtensao });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
