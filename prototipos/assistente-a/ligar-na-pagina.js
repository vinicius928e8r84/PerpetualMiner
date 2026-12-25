{
  const { FALAS, Respostas, Assistente } = globalThis;
  const video = document.getElementById('video'), legenda = document.getElementById('legenda');
  const CHAVE = 'assistente-a:frases';
  const guardadas = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch { return []; } };

  Assistente.ligar({
    video,
    perguntas: Respostas.perguntas,
    servidor: location.protocol === 'file:' ? null : location.origin,
    lerFala() {
      const fala = FALAS.find(([, , texto]) => texto === legenda.textContent);
      return fala ? { texto: fala[2], de: fala[0], topo: legenda.getBoundingClientRect().top } : null;
    },
    guardar(frase) {
      const antes = guardadas();
      if (antes.includes(frase)) return 'Esta Frase já estava guardada neste navegador.';
      try { localStorage.setItem(CHAVE, JSON.stringify([...antes, frase])); } catch { return 'Este navegador não deixou guardar.'; }
      return 'Frase guardada neste navegador.';
    },
  });
}
