'use strict';

const TEMPO = { relogios: [] };

function el(tag, classe, ...filhos) {
  return PerpetualMiner.Veio.elemento(tag, classe, ...filhos);
}

function icone(nome) {
  return PerpetualMiner.Veio.iconeVeio(nome);
}

function teclas() {
  return PerpetualMiner.Veio.montarTeclas(Proto.dados.atalho);
}

function botao({ rotulo, variante = 'secundario', icone: nomeDoIcone, aoClicar }) {
  const no = PerpetualMiner.Veio.botao(`veio-botao--${variante}`);
  if (nomeDoIcone) no.append(icone(nomeDoIcone));
  no.append(rotulo);
  no.addEventListener('click', () => aoClicar(no));
  return no;
}

function selo(tom, texto) {
  return el('span', `veio-selo veio-selo--${tom}`, texto);
}

function marca(classe) {
  const no = el('img', classe);
  no.src = '../../../veio/icones/icone.svg';
  no.alt = '';
  return no;
}

function comAtalho(texto) {
  const [antes, depoisDoAtalho] = texto.split('{atalho}');
  if (depoisDoAtalho === undefined) return [antes];
  return [antes, teclas(), depoisDoAtalho];
}

function depois(ms, tarefa) {
  TEMPO.relogios.push(setTimeout(tarefa, ms));
}

function roteiro(passos) {
  passos.forEach(([ms, tarefa]) => depois(ms, tarefa));
}

function pararRelogios() {
  TEMPO.relogios.forEach(clearTimeout);
  TEMPO.relogios = [];
}
