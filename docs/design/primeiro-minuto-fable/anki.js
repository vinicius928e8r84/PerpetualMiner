'use strict';

const ANKI_PASSO = 750;

function ankiPasso(texto) {
  return el('li', 'anki-passo', el('span', 'anki-passo__marca', icone('certo')), texto);
}

function ankiConcluir(aoTerminar) {
  Proto.estado.anki = true;
  Proto.estado.cartoes.forEach(cartao => { cartao.estado = 'no-anki'; });
  aoTerminar();
}

function ankiLigar(aoTerminar) {
  const passos = Proto.dados.passosDoAnki.map(ankiPasso);
  passos.forEach((passo, i) => depois(ANKI_PASSO * (i + 1), () => passo.classList.add('anki-passo--feito')));
  depois(ANKI_PASSO * (passos.length + 0.6), () => ankiConcluir(aoTerminar));
  return el('ol', 'anki-passos', ...passos);
}

function ankiCartoesNoAnki() {
  return Proto.estado.cartoes.filter(cartao => cartao.estado === 'no-anki');
}

function ankiVirar(revisao) {
  revisao.classList.remove('revisao--frente');
}

function ankiResponder(revisao) {
  revisao.classList.add('revisao--feita');
}

function ankiRever(revisao) {
  revisao.classList.remove('revisao--feita');
  revisao.classList.add('revisao--frente');
}

function ankiNotas(revisao) {
  const notas = ['De novo', 'Bom', 'Fácil'].map(rotulo => botao({ rotulo, variante: 'secundario veio-botao--compacto', aoClicar: () => ankiResponder(revisao) }));
  return el('div', 'revisao__notas', ...notas);
}

function ankiRevisao(frase) {
  const revisao = el('div', 'revisao revisao--frente', cartaoMontar(frase, Proto.estado.nivel));
  const mostrar = botao({ rotulo: 'Mostrar resposta', variante: 'secundario veio-botao--compacto', aoClicar: () => ankiVirar(revisao) });
  mostrar.classList.add('revisao__mostrar');
  const rever = botao({ rotulo: 'Ver de novo', variante: 'link', aoClicar: () => ankiRever(revisao) });
  const emDia = el('div', 'revisao__em-dia', el('p', 'revisao__parabens', 'Baralho em dia. Volta amanhã.'), rever);
  revisao.append(el('div', 'revisao__barra', mostrar, ankiNotas(revisao)), emDia);
  return revisao;
}

function ankiMiolo(vazio) {
  const noAnki = ankiCartoesNoAnki();
  if (!noAnki.length) return el('p', 'anki-vazio', vazio);
  return ankiRevisao(noAnki[noAnki.length - 1].frase);
}

function ankiContagem() {
  const total = ankiCartoesNoAnki().length;
  return total === 1 ? '1 Cartão' : `${total} Cartões`;
}

function ankiJanela() {
  const titulo = el('div', 'anki-janela__titulo', el('span', 'anki-janela__luzes'), 'Anki');
  const baralho = el('div', 'anki-janela__baralho', el('span', '', Proto.dados.baralho), el('span', 'anki-janela__conta', ankiContagem()));
  const corpo = Proto.estado.anki ? [baralho, ankiMiolo('Nenhum Cartão ainda')] : [el('p', 'anki-vazio', 'Desligado')];
  return el('div', 'anki-janela', titulo, ...corpo);
}

function ankiCelular() {
  const corpo = Proto.estado.anki ? ankiMiolo('Nenhum Cartão ainda') : el('p', 'anki-vazio', 'Desligado');
  return el('div', 'celular', el('span', 'celular__camera'), el('div', 'celular__tela', corpo));
}
