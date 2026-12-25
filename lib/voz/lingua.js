'use strict';

(function (raiz) {
  const LINGUAS = Object.freeze({ PORTUGUES: 'pt', INGLES: 'en' });
  const CHAVE = 'pm_lingua';
  const PRIMEIRA_VERSAO_BILINGUE = null;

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

  function criar({ primeiraBilingue = PRIMEIRA_VERSAO_BILINGUE, navegador, area }) {
    let guardada = null;

    function atual() {
      if (!primeiraBilingue) return LINGUAS.PORTUGUES;
      return guardada ?? linguaDoNavegador(navegador());
    }

    async function carregar() {
      if (!primeiraBilingue) return atual();
      const lido = await area.get(CHAVE).catch(() => null);
      guardada = linguaValida(lido?.[CHAVE]) ?? guardada;
      return atual();
    }

    const jaUsavaEmPortugues = evento => Boolean(primeiraBilingue && evento?.reason === 'update' && evento.previousVersion)
      && ehAnterior(evento.previousVersion, primeiraBilingue);

    async function aoInstalar(evento) {
      if (!jaUsavaEmPortugues(evento)) return;
      guardada = LINGUAS.PORTUGUES;
      await area.set({ [CHAVE]: guardada });
    }

    return { atual, carregar, aoInstalar };
  }

  const daExtensao = criar({
    navegador: () => chrome.i18n.getUILanguage(),
    area: { get: async chave => chrome.storage.local.get(chave), set: async valores => chrome.storage.local.set(valores) },
  });
  daExtensao.carregar();

  raiz.LinguaDaInterface = Object.freeze({ LINGUAS, CHAVE, PRIMEIRA_VERSAO_BILINGUE, criar, ...daExtensao });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
