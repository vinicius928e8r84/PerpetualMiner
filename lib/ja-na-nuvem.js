'use strict';

(function (raiz) {
  const CHAVE = 'pm_ja_na_nuvem';
  const TRANCA = 'pm-ja-na-nuvem';

  const idDe = frase => String(frase.id);

  function criar({ local, uid, aviso }) {
    async function ler() {
      const { [CHAVE]: porConta } = await local.get({ [CHAVE]: {} });
      return new Set(porConta[uid]);
    }

    function anotar(naNuvem) {
      const novas = naNuvem.map(idDe);
      return globalThis.navigator.locks.request(TRANCA, async () => {
        const { [CHAVE]: antes, frases } = await local.get({ [CHAVE]: {}, frases: [] });
        const daqui = new Set(frases.map(idDe));
        const juntas = { ...antes, [uid]: [...new Set([...(antes[uid] || []), ...novas])] };
        const depois = Object.fromEntries(Object.entries(juntas).map(([conta, ids]) => [conta, ids.filter(id => daqui.has(id))]));
        if (JSON.stringify(depois) !== JSON.stringify(antes)) await local.set({ [CHAVE]: depois });
      }).catch(erro => aviso('guardar quais Frases já estão na Nuvem falhou', erro));
    }

    return { ler, anotar };
  }

  async function subirNova({ nuvem, frase, local, aviso }) {
    const criada = await nuvem.gravarFrase(frase);
    if (criada) await criar({ local, uid: nuvem.uid, aviso }).anotar([frase]);
  }

  raiz.JaNaNuvem = Object.freeze({ criar, subirNova });
  if (typeof module !== 'undefined') module.exports = raiz.JaNaNuvem;
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
