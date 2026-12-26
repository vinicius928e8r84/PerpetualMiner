if (document.querySelector('meta[name="pm-assistente-exemplo"]')) {
  const { FALAS, Respostas, Assistente } = globalThis;
  Assistente.ligar({
    video: document.querySelector('video'),
    perguntas: Respostas.perguntas,
    servidor: location.protocol === 'file:' ? null : location.origin,
    lerFala() {
      const legenda = lerLegenda();
      if (!legenda?.texto) return null;
      const daFala = FALAS.find(([, , texto]) => texto === legenda.texto);
      return { texto: legenda.texto, de: daFala?.[0], topo: legenda.elementos?.[0]?.getBoundingClientRect().top };
    },
    async guardar(texto) {
      const resposta = await Mineracao.minerar({ texto, origem: origemDaPagina(), contexto: extrairContexto(), idioma: detectarIdioma(texto) });
      return resposta?.ok ? 'Frase guardada na sua lista do PerpetualMiner.' : 'Não deu para guardar esta Frase agora.';
    },
  });
}
