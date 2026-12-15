'use strict';

(function (raiz) {
  const { elemento } = raiz.Veio;
  const { textoDaVoz } = raiz;

  function cristal(marca) {
    const no = elemento('span', 'quiz__cristal');
    no.dataset.marca = marca;
    return no;
  }

  function desenharATrilha(trilha, marcas) {
    while (trilha.children.length > marcas.length) trilha.children[trilha.children.length - 1].remove();
    marcas.forEach((marca, i) => {
      const feito = trilha.children[i];
      if (!feito) trilha.append(cristal(marca));
      else if (feito.dataset.marca !== marca) feito.dataset.marca = marca;
    });
  }

  function escreverONumero(no, { voz, n }) {
    const antes = Number(no.dataset.n ?? n);
    no.dataset.n = String(n);
    no.textContent = textoDaVoz(voz, { n });
    if (n > antes) raiz.FestaNaTela.saltar(no);
  }

  function montar() {
    const progresso = elemento('span', 'quiz__progresso');
    const trilha = elemento('span', 'quiz__trilha');
    trilha.setAttribute('aria-hidden', 'true');
    const sequencia = elemento('span', 'quiz__sequencia');
    const placar = elemento('span', 'quiz__placar');
    const no = elemento('div', 'quiz__painel', trilha, sequencia, placar);
    no.hidden = true;

    function mostrar({ numero, total, desfechos, sequencia: seguidas, pontos }) {
      no.hidden = false;
      progresso.textContent = textoDaVoz('ONB-21.progresso', { n: numero, total });
      desenharATrilha(trilha, raiz.FestaDoQuiz.trilha(desfechos, total, numero - 1));
      escreverONumero(sequencia, { voz: 'ONB-21.sequencia', n: seguidas });
      sequencia.dataset.calor = String(raiz.FestaDoQuiz.calor(seguidas));
      escreverONumero(placar, { voz: 'ONB-21.pontos', n: pontos });
    }

    function esconder() {
      no.hidden = true;
      progresso.textContent = '';
      trilha.replaceChildren();
      for (const numero of [sequencia, placar]) {
        numero.textContent = '';
        delete numero.dataset.n;
      }
      delete sequencia.dataset.calor;
    }

    return { no, progresso, mostrar, esconder };
  }

  raiz.PlacarDoQuiz = Object.freeze({ montar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
