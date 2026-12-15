'use strict';

(() => {
  const { D, fraseDe, el, trocar, textoDoCartao, nomeDaConfiguracao, dolar, cabecalhoDaFrase } = window.Pagina;
  const secao = document.getElementById('cartoes');
  const grade = el('div', {});
  const escolha = el('select', {}, D.frases.map(frase => el('option', { value: frase.id }, `${frase.id} · ${frase.termo} · ${frase.frase}`)));
  const revelar = el('button', {}, 'Revelar os modelos');
  const DITO = { ganhou: 'ganhou do de hoje', empatou: 'empatou com o de hoje', perdeu: 'perdeu do de hoje' };
  let revelado = false;

  function sorte(texto) {
    let soma = 7;
    for (const letra of texto) soma = (soma * 31 + letra.codePointAt(0)) % 1000003;
    return soma;
  }

  function cartoesDaFrase(id) {
    const daFrase = D.cartoes.filter(cartao => cartao.frase === id && cartao.tirada === 1);
    return daFrase.sort((um, outro) => sorte(id + um.config) - sorte(id + outro.config));
  }

  function ditoDoJuiz(cartao) {
    const veredito = D.vereditos.find(visto => visto.config === cartao.config && visto.frase === cartao.frase && (visto.tirada ?? 1) === cartao.tirada);
    if (!veredito) return 'sem veredito';
    const erro = veredito.erro ? `, erro de ${veredito.erro}` : '';
    return `${DITO[veredito.resultado] ?? veredito.resultado}${erro}`;
  }

  function segredo(cartao) {
    const validacao = cartao.falha ? `recusado pela validação do motor (${cartao.falha})` : 'aceito pela validação do motor';
    const repetiu = cartao.recusada_na_primeira ? ', depois de uma repetição' : '';
    const juiz = cartao.config === D.configuracoes.find(linha => linha.base).chave ? 'é o Cartão de hoje' : `juiz forte: ${ditoDoJuiz(cartao)}`;
    return el('div', { className: 'segredo' }, [
      el('b', {}, nomeDaConfiguracao(cartao.config)),
      el('div', {}, `${validacao}${repetiu} · ${cartao.pedidos} pedido(s) · US$ ${dolar(cartao.pago_usd * 100, 4)} por 100 · ${juiz}`),
    ]);
  }

  function cartaoDaGrade(cartao, posicao) {
    const classe = revelado && cartao.falha ? 'cartao recusado' : 'cartao';
    return el('div', { className: classe }, [
      el('h3', {}, `Cartão ${posicao + 1}`),
      textoDoCartao(cartao.texto),
      revelado ? segredo(cartao) : [],
    ].flat());
  }

  function desenhar() {
    const frase = fraseDe[escolha.value];
    revelar.textContent = revelado ? 'Esconder os modelos' : 'Revelar os modelos';
    trocar(grade, [cabecalhoDaFrase(frase), el('div', { className: 'grade' }, cartoesDaFrase(frase.id).map(cartaoDaGrade))]);
  }

  escolha.addEventListener('change', () => {
    revelado = false;
    desenhar();
  });
  revelar.addEventListener('click', () => {
    revelado = !revelado;
    desenhar();
  });

  trocar(secao, [
    el('h1', {}, 'Todos os Cartões, lado a lado e sem rótulo'),
    el('p', { className: 'sub' }, 'Cada Frase com o Cartão de todos os modelos, nas duas instruções, em ordem sorteada. Aqui o Cartão aparece inteiro, com a linha da foto e as buscas quando a instrução as escreve.'),
    el('div', { className: 'escolher' }, [escolha, revelar]),
    grade,
  ]);
  desenhar();
})();
