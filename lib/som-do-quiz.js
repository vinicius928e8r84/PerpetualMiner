'use strict';

(function (raiz) {
  const SEQUENCIA_QUE_BRILHA = 3;
  const BRILHO = Object.freeze([1046.5, 1318.51, 1567.98, 2093]);

  function criar() {
    let contexto = null;
    let ligado = true;

    function ouvir() {
      if (!ligado) return null;
      const Contexto = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Contexto) return null;
      contexto ||= new Contexto();
      if (contexto.state === 'suspended') contexto.resume?.();
      return contexto;
    }

    function nota(hz, { depois = 0, duracao = 0.18, volume = 0.16, tipo = 'sine' } = {}) {
      const c = ouvir();
      if (!c) return;
      const inicio = c.currentTime + depois;
      const oscilador = c.createOscillator();
      const ganho = c.createGain();
      oscilador.type = tipo;
      oscilador.frequency.value = hz;
      ganho.gain.setValueAtTime(0.0001, inicio);
      ganho.gain.exponentialRampToValueAtTime(volume, inicio + 0.015);
      ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);
      oscilador.connect(ganho);
      ganho.connect(c.destination);
      oscilador.start(inicio);
      oscilador.stop(inicio + duracao + 0.02);
    }

    return {
      ligado: () => ligado,
      alternar() { ligado = !ligado; return ligado; },
      acerto(hz, sequencia = 1) {
        nota(hz, { duracao: 0.14 });
        nota(hz * 2, { depois: 0.07, duracao: 0.18, volume: 0.09 });
        if (sequencia >= SEQUENCIA_QUE_BRILHA) nota(hz * 3, { depois: 0.14, duracao: 0.24, volume: 0.05 });
      },
      naoSei() { nota(330, { duracao: 0.16, volume: 0.08, tipo: 'triangle' }); },
      rufar(batidas, duracao) {
        for (let i = 0; i < batidas; i++) nota(160 + i * 6, { depois: (i / batidas) ** 0.8 * duracao, duracao: 0.07, volume: 0.1, tipo: 'triangle' });
      },
      acorde(depois) { [523.25, 659.25, 783.99, 1046.5].forEach(hz => nota(hz, { depois, duracao: 0.9, volume: 0.1 })); },
      brilho(depois) { BRILHO.forEach((hz, i) => nota(hz, { depois: depois + 0.18 + i * 0.08, duracao: 0.32, volume: 0.05 })); },
    };
  }

  raiz.SomDoQuiz = Object.freeze({ criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
