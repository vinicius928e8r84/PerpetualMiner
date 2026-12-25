'use strict';

(function (raiz) {
  const IDS_DA_OPERACAO = {
    apagar: ids => ids,
    editar: id => [id],
    editarVarias: edicoes => [...edicoes].map(([id]) => id),
    marcarEnviadas: ids => ids,
  };

  function semAtingirQuemGravou(aplicar) {
    try {
      aplicar();
    } catch (erro) {
      reportError(erro);
    }
  }

  function contarPorFrase() {
    const gravacoes = new Map();
    const somar = (id, quantas) => {
      const total = (gravacoes.get(id) || 0) + quantas;
      if (total > 0) gravacoes.set(id, total);
      else gravacoes.delete(id);
    };
    return {
      comecou: ids => ids.forEach(id => somar(String(id), 1)),
      terminou: ids => ids.forEach(id => somar(String(id), -1)),
      ids: () => new Set(gravacoes.keys()),
    };
  }

  function acompanhar(historico) {
    const emAndamento = contarPorFrase();
    let ultimoAviso = null;

    function aplicarOUltimoAviso() {
      if (!ultimoAviso) return;
      const aplicar = ultimoAviso;
      const emGravacao = emAndamento.ids();
      if (emGravacao.size === 0) ultimoAviso = null;
      semAtingirQuemGravou(() => aplicar(emGravacao));
    }

    const acompanhada = operacao => (...args) => {
      const ids = IDS_DA_OPERACAO[operacao](...args);
      emAndamento.comecou(ids);
      return historico[operacao](...args).finally(() => {
        emAndamento.terminou(ids);
        aplicarOUltimoAviso();
      });
    };

    return {
      historico: {
        apagar: acompanhada('apagar'),
        editar: acompanhada('editar'),
        editarVarias: acompanhada('editarVarias'),
        marcarEnviadas: acompanhada('marcarEnviadas'),
      },
      chegouAviso(aplicar) {
        ultimoAviso = aplicar;
        aplicarOUltimoAviso();
      },
    };
  }

  raiz.GravacoesDasFrases = { acompanhar };
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
