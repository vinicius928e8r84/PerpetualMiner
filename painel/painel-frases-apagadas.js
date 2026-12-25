'use strict';

(function (raiz) {
  const CHAVE_DAS_FRASES = 'frases';
  const CHAVE_DAS_MARCADAS = 'pm_deleted_ids';
  const idDe = frase => String(frase.id);

  function idsQueSairam({ oldValue = [], newValue = [] }) {
    const ficaram = new Set(newValue.map(idDe));
    return oldValue.map(idDe).filter(id => !ficaram.has(id));
  }

  function criar({ armazenamento: { local, sync }, lista }) {
    const tombstones = raiz.ListasPendentes.tombstonesDoSync({ sync, agora: Date.now });

    async function queExistem(frases) {
      const [guardado, apagadasNoSync] = await Promise.all([
        local.get({ [CHAVE_DAS_FRASES]: [], [CHAVE_DAS_MARCADAS]: [] }),
        tombstones.ler().catch(() => []),
      ]);
      const noComputador = new Set(guardado[CHAVE_DAS_FRASES].map(idDe));
      const marcadas = new Set([...guardado[CHAVE_DAS_MARCADAS].map(String), ...apagadasNoSync]);
      const existe = frase => noComputador.has(idDe(frase)) || !marcadas.has(idDe(frase));
      lista.tirarApagadas(frases.filter(frase => !existe(frase)).map(idDe));
      return frases.filter(existe);
    }

    async function aoMudarOArmazenamento(mudancas, area) {
      if (area !== 'local') return;
      if (mudancas[CHAVE_DAS_FRASES]) lista.tirarApagadas(idsQueSairam(mudancas[CHAVE_DAS_FRASES]));
      if (mudancas[CHAVE_DAS_MARCADAS]) await queExistem(lista.frases());
    }

    return Object.freeze({ queExistem, aoMudarOArmazenamento });
  }

  raiz.FrasesApagadas = Object.freeze({ criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
