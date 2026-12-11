'use strict';

(function (raiz) {
  const hora = quando => new Date(quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const data = quando => new Date(quando).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
  const diaDe = quando => { const d = new Date(quando); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const diasAte = (quando, agora) => Math.round((diaDe(quando) - diaDe(agora)) / 86_400_000);

  function textoDoLimite(esperarAte, textoDaVoz, agora) {
    const dias = diasAte(esperarAte, agora);
    if (dias <= 0) return textoDaVoz('REL-04.limite', { hora: hora(esperarAte) });
    if (dias === 1) return textoDaVoz('REL-04.limiteAmanha', { hora: hora(esperarAte) });
    return textoDaVoz('REL-04.limiteDia', { data: data(esperarAte), hora: hora(esperarAte) });
  }

  function textoDoGuardado(desfecho, textoDaVoz, agora = Date.now()) {
    return Number.isFinite(desfecho?.esperarAte)
      ? textoDoLimite(desfecho.esperarAte, textoDaVoz, agora)
      : textoDaVoz('REL-04.guardado');
  }

  raiz.RelatoGuardado = Object.freeze({ textoDoGuardado });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
