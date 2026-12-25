'use strict';

(function (raiz) {
  const { criar, iconeVeio } = raiz.Veio;
  const { textoDaVoz, IDIOMAS } = raiz;

  function botao(rotulo, classes, aoClicar) {
    const no = criar('button', classes, rotulo);
    no.type = 'button';
    no.addEventListener('click', aoClicar);
    return no;
  }

  const compacto = (rotulo, variante, aoClicar) => botao(rotulo, `veio-botao veio-botao--${variante} veio-botao--compacto`, aoClicar);

  function grade(marcado, aoEscolher) {
    const todos = Object.values(IDIOMAS);
    const naOrdem = [...todos.filter(i => i !== IDIOMAS.RUSSO), IDIOMAS.RUSSO];
    const grupo = criar('div', 'pm-idiomas');
    grupo.setAttribute('role', 'group');
    grupo.setAttribute('aria-label', textoDaVoz('MIN-13.grupo'));
    grupo.append(...naOrdem.map(idioma => {
      const no = botao(idioma, 'pm-idioma', () => aoEscolher(idioma));
      no.setAttribute('aria-pressed', String(idioma === marcado));
      return no;
    }));
    return grupo;
  }

  function trocar(idioma, aberto, aoClicar) {
    const no = botao(idioma, 'pm-trocar', aoClicar);
    no.append(iconeVeio('abaixo'));
    no.setAttribute('aria-expanded', String(aberto));
    no.setAttribute('aria-label', textoDaVoz('MIN-13.trocar', { idioma }));
    return no;
  }

  function certo(texto) {
    const no = criar('span', 'pm-certo');
    no.setAttribute('role', 'status');
    no.append(iconeVeio('certo'), texto);
    return no;
  }

  function montar({ candidatos, confirmacao, aoEscolher, apoio }) {
    const no = criar('div', 'pm-pergunta');
    let escolhido = null;
    let aberto = false;
    let falhou = false;

    async function escolher(idioma) {
      const gravou = await aoEscolher(idioma);
      falhou = !gravou;
      if (gravou) [escolhido, aberto] = [idioma, false];
      desenhar();
    }

    function abrirOuFechar() {
      aberto = !aberto;
      desenhar();
    }

    function respondida() {
      return [trocar(escolhido, aberto, abrirOuFechar), aberto ? grade(escolhido, escolher) : certo(textoDaVoz(confirmacao, { idioma: escolhido }))];
    }

    function porResponder() {
      const par = criar('div', 'pm-par');
      par.append(...candidatos.map(idioma => compacto(idioma, 'contorno', () => escolher(idioma))),
        compacto(textoDaVoz('MIN-13.outro'), 'fantasma', abrirOuFechar));
      const linhas = [criar('p', 'pm-pergunta__frase', textoDaVoz('MIN-13.pergunta')), aberto ? grade(null, escolher) : par];
      if (apoio) linhas.push(criar('p', 'pm-pergunta__apoio', textoDaVoz(apoio)));
      return linhas;
    }

    function desenhar() {
      no.replaceChildren(...(escolhido ? respondida() : porResponder()));
      if (falhou) no.append(criar('p', 'pm-pergunta__apoio', textoDaVoz('MIN-03.dica')));
    }

    desenhar();
    return no;
  }

  function gravar(id, idioma) {
    return new Promise(pronto => {
      try {
        chrome.runtime.sendMessage({ type: 'DEFINIR_IDIOMA_DA_FRASE', id, idioma }, resposta => {
          pronto(!chrome.runtime.lastError && resposta?.ok === true);
        });
      } catch {
        pronto(false);
      }
    });
  }

  function cartaoDoVideo(frase, { titulo, icone }) {
    const cartao = criar('section', 'pm-cartao-da-pergunta');
    const topo = criar('p', 'pm-cartao-da-pergunta__topo');
    topo.append(iconeVeio(icone), criar('b', null, titulo));
    cartao.append(topo, criar('p', 'pm-pergunta__citacao', frase.texto),
      montar({
        candidatos: raiz.candidatosDoIdioma(frase.texto),
        confirmacao: 'MIN-13.trocado',
        apoio: 'MIN-13.semResposta',
        aoEscolher: idioma => gravar(frase.id, idioma),
      }));
    return cartao;
  }

  raiz.PerguntaNaTela = { montar, gravar, cartaoDoVideo };
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
