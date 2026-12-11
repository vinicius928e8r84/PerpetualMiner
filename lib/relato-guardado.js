'use strict';

(function (raiz) {
  const hora = quando => new Date(quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

  // O relato guardado por um 429 não espera pela internet: espera o limite do servidor.
  // Só a fila sabe quando ela volta a tentar, e ela o diz em `esperarAte`.
  function textoDoGuardado(desfecho, textoDaVoz) {
    return Number.isFinite(desfecho?.esperarAte)
      ? textoDaVoz('REL-04.limite', { hora: hora(desfecho.esperarAte) })
      : textoDaVoz('REL-04.guardado');
  }

  raiz.RelatoGuardado = Object.freeze({ textoDoGuardado });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
