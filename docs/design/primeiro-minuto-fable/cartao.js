'use strict';

const CARTAO_PARTES = ['frase', 'termo', 'campos', 'foto', 'som'];

function cartaoTextoDoCampo(frase, campo) {
  return campo === 'termo' ? `${frase.termo}  ${frase.ipa}` : frase[campo];
}

function cartaoCampos(frase, nivel) {
  const campos = Proto.dados.niveis[nivel].campos
    .map(campo => el('p', `cartao__campo cartao__campo--${campo}`, cartaoTextoDoCampo(frase, campo)));
  return el('div', 'cartao__campos', ...campos);
}

function cartaoFalar(frase, botaoDoSom) {
  botaoDoSom.classList.add('cartao__som--tocando');
  depois(1900, () => botaoDoSom.classList.remove('cartao__som--tocando'));
  if (!window.speechSynthesis) return;
  const voz = new SpeechSynthesisUtterance(frase.texto);
  voz.lang = 'en-US';
  voz.rate = 0.92;
  speechSynthesis.cancel();
  speechSynthesis.speak(voz);
}

function cartaoSom(frase) {
  const no = el('button', 'cartao__som', el('span', 'cartao__tocar'), el('span', 'cartao__onda'), el('span', 'cartao__onda'), el('span', 'cartao__onda'));
  no.type = 'button';
  no.setAttribute('aria-label', 'Ouvir a Frase');
  no.addEventListener('click', evento => {
    evento.stopPropagation();
    cartaoFalar(frase, no);
  });
  return no;
}

function cartaoFrase(frase) {
  const texto = el('p', 'cartao__frase');
  PerpetualMiner.Veio.escreverFrase(texto, frase.texto, frase.termo);
  return el('div', 'cartao__cabeca', texto, cartaoSom(frase));
}

function cartaoMontar(frase, nivel, falta = []) {
  const no = el('article', 'cartao', el('div', 'cartao__foto', cenaMontar(frase.plano)), cartaoFrase(frase), cartaoCampos(frase, nivel));
  no.dataset.falta = falta.join(' ');
  no.dataset.nivel = nivel;
  return no;
}

function cartaoRevelar(cartao, parte) {
  cartao.dataset.falta = cartao.dataset.falta.split(' ').filter(falta => falta !== parte).join(' ');
}

function cartaoFalarDoCartao(cartao, frase) {
  cartaoFalar(frase, cartao.querySelector('.cartao__som'));
}
