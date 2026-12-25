'use strict';

(function (raiz) {
  const SO_SE_NOVA = Object.freeze({ soSeNova: true });

  const ehDeOutra = (daqui, naNuvem) => Boolean(daqui.nascimento) && daqui.nascimento !== naNuvem.nascimento;

  function criar({ nuvem, historico }) {
    async function gravar(frase) {
      const naNuvem = await nuvem.gravarFrase(frase, null, SO_SE_NOVA);
      if (!naNuvem || !ehDeOutra(frase, naNuvem)) return frase;
      const trocada = await historico.trocarId(frase.id);
      return trocada && gravar(trocada);
    }

    async function gravarARecusada(frase) {
      const gravada = await gravar(frase);
      if (gravada) await nuvem.gravarFrase(gravada);
    }

    async function gravarVarias(frases) {
      const recusadas = await nuvem.gravarFrases(frases, SO_SE_NOVA) || [];
      const falha = (await Promise.allSettled(recusadas.map(gravarARecusada))).find(({ status }) => status === 'rejected');
      if (falha) throw falha.reason;
    }

    async function trocarAsQueColidiram(locais, frasesDaNuvem) {
      const naNuvem = new Map(frasesDaNuvem.map(frase => [String(frase.id), frase]));
      for (const daqui of locais) {
        const outra = naNuvem.get(String(daqui.id));
        if (outra && ehDeOutra(daqui, outra)) await historico.trocarId(daqui.id);
      }
    }

    return Object.freeze({ gravar, gravarVarias, trocarAsQueColidiram });
  }

  raiz.FraseNovaNaNuvem = Object.freeze({ criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
