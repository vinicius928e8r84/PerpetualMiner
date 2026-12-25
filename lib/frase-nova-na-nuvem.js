'use strict';

(function (raiz) {
  const CHAVE = 'pm_frases_sem_confirmar';
  const TRANCA = 'pm-frases-sem-confirmar';
  const SO_SE_NOVA = Object.freeze({ soSeNova: true });

  const idDe = frase => String(frase.id);
  const textosPorId = frases => Object.fromEntries(frases.map(frase => [idDe(frase), frase.texto]));

  function criar({ nuvem, historico, armazenamento, aviso }) {
    const lerSemConfirmar = async () => (await armazenamento.get({ [CHAVE]: {} }))[CHAVE] || {};

    const mudarSemConfirmar = mudar => globalThis.navigator.locks.request(TRANCA, async () => {
      const antes = await lerSemConfirmar();
      const depois = mudar(antes);
      if (depois !== antes) await armazenamento.set({ [CHAVE]: depois });
    }).catch(erro => aviso('guardar as Frases sem confirmação falhou', erro));

    const anotar = frases => mudarSemConfirmar(textos => ({ ...textos, ...textosPorId(frases) }));

    const confirmar = ids => mudarSemConfirmar(textos => {
      const saem = new Set(ids);
      const ficam = Object.entries(textos).filter(([id]) => !saem.has(id));
      return ficam.length === Object.keys(textos).length ? textos : Object.fromEntries(ficam);
    });

    async function textosDaqui(id) {
      const { frases = [] } = await armazenamento.get({ frases: [] });
      const daqui = frases.find(frase => idDe(frase) === id);
      return [daqui?.texto, (await lerSemConfirmar())[id]];
    }

    async function trocarOId(id) {
      const trocada = await historico.trocarId(id);
      if (trocada) await anotar([trocada]);
      await confirmar([id]);
      return trocada;
    }

    async function gravar(frase) {
      const id = idDe(frase);
      const naNuvem = await nuvem.gravarFrase(frase, null, SO_SE_NOVA);
      if (naNuvem && ![frase.texto, ...await textosDaqui(id)].includes(naNuvem.texto)) {
        const trocada = await trocarOId(id);
        return trocada && gravar(trocada);
      }
      await confirmar([id]);
      return frase;
    }

    async function subir(frase) {
      await anotar([frase]);
      return gravar(frase);
    }

    async function subirVarias(frases) {
      await anotar(frases);
      const recusadas = await nuvem.gravarFrases(frases, SO_SE_NOVA) || [];
      const comRecusa = new Set(recusadas.map(idDe));
      await confirmar(frases.map(idDe).filter(id => !comRecusa.has(id)));
      const falha = (await Promise.allSettled(recusadas.map(gravar))).find(({ status }) => status === 'rejected');
      if (falha) throw falha.reason;
    }

    async function esquecerAsApagadas() {
      const { frases = [] } = await armazenamento.get({ frases: [] });
      const daqui = new Set(frases.map(idDe));
      await confirmar(Object.keys(await lerSemConfirmar()).filter(id => !daqui.has(id)));
    }

    async function trocarAsQueColidiram(frasesDaNuvem) {
      await esquecerAsApagadas();
      const semConfirmar = await lerSemConfirmar();
      for (const naNuvem of frasesDaNuvem) {
        const id = idDe(naNuvem);
        if (!(id in semConfirmar)) continue;
        if ((await textosDaqui(id)).includes(naNuvem.texto)) await confirmar([id]);
        else await trocarOId(id);
      }
    }

    return Object.freeze({ gravar, subir, subirVarias, trocarAsQueColidiram });
  }

  raiz.FraseNovaNaNuvem = Object.freeze({ criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
