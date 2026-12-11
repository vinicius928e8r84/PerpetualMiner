'use strict';

(function (raiz) {
  const hora = quando => new Date(quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

  function textoDoGuardado(desfecho, textoDaVoz) {
    return Number.isFinite(desfecho?.esperarAte)
      ? textoDaVoz('REL-04.limite', { hora: hora(desfecho.esperarAte) })
      : textoDaVoz('REL-04.guardado');
  }

  raiz.RelatoGuardado = Object.freeze({ textoDoGuardado });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
