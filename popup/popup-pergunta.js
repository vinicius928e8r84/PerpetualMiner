'use strict';

(function (raiz) {
  const { PerguntaDoIdioma, PerguntaNaTela, candidatosDoIdioma, codigoDoIdioma } = raiz;
  const { criar } = raiz.Veio;
  const lugar = document.getElementById('pergunta-do-idioma');
  let naTela = null;

  function citacaoDe(frase, provavel) {
    const citacao = criar('p', 'pm-pergunta__citacao', frase.texto);
    if (provavel) citacao.lang = codigoDoIdioma(provavel);
    return citacao;
  }

  function blocoDe(frase) {
    const candidatos = candidatosDoIdioma(frase.texto);
    const pergunta = PerguntaNaTela.montar({
      candidatos,
      confirmacao: 'MIN-13.guardada',
      aoEscolher: idioma => PerguntaNaTela.gravar(frase.id, idioma),
    });
    return [citacaoDe(frase, candidatos[0]), criar('p', 'pm-pergunta__apoio', linhaDoContexto(frase)), pergunta];
  }

  const continuaNaTela = frases => frases.some(f => f.id === naTela);

  function mostrar(frases) {
    if (continuaNaTela(frases)) return;
    const frase = frases.find(f => PerguntaDoIdioma.espera(f));
    naTela = frase?.id;
    lugar.hidden = !frase;
    lugar.replaceChildren(...(frase ? blocoDe(frase) : []));
  }

  chrome.storage.local.get({ frases: [] }, ({ frases }) => mostrar(frases));
  chrome.storage.onChanged.addListener((mudancas, area) => {
    if (area === 'local' && mudancas.frases) mostrar(mudancas.frases.newValue || []);
  });
})(globalThis.PerpetualMiner);
