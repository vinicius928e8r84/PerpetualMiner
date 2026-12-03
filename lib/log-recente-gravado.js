'use strict';

(function (raiz) {
  const { LogRecente } = raiz;
  const { CHAVES } = LogRecente;
  const TRAVA = 'pm-log-recente';

  const semTrava = (nome, fazer) => fazer();

  function criar({ armazenamento, travar = semTrava }) {
    async function ler() {
      const gravado = await armazenamento.get([CHAVES.erros, CHAVES.trilha]);
      return { erros: LogRecente.lerAnel(gravado[CHAVES.erros]), trilha: LogRecente.lerTrilha(gravado[CHAVES.trilha]) };
    }

    async function somar(lote) {
      const depois = LogRecente.aplicar(await ler(), lote);
      await armazenamento.set({
        ...(lote.erros?.length && { [CHAVES.erros]: depois.erros }),
        ...(lote.trilha?.length && { [CHAVES.trilha]: depois.trilha }),
      });
    }

    async function gravar(lote) {
      try {
        await travar(TRAVA, () => somar(lote));
        return true;
      } catch {
        return false;
      }
    }

    async function lerSemFalhar() {
      try {
        return await travar(TRAVA, ler);
      } catch {
        return { erros: [], trilha: [] };
      }
    }

    return { gravar, ler: lerSemFalhar };
  }

  raiz.LogRecenteGravado = Object.freeze({ TRAVA, criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
