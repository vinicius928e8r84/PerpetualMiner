'use strict';
const NOTA_DA_IMAGEM = 'Feita neste computador, só com números e Idiomas. Nenhuma Frase sua vai nela.';
const quadro = (legenda, corpo, apoio) => `<section class="quadro"><p class="veio-azulejo__legenda">${legenda}</p><div class="quadro-corpo">${corpo}</div><p class="quadro-apoio">${apoio}</p></section>`;
const numerao = (numero, rotulo) => `<div class="numerao">${numero}</div><h2>${rotulo}</h2>`;

function colunasDosMeses() {
  const maior = Math.max(...D.meses);
  const coluna = (n, i) => `<div class="mes${i === melhorMes ? ' mes--melhor' : ''}"><span><i style="height:${(n / maior * 100).toFixed(0)}%"></i></span>${D.nomesDosMeses[i][0].toUpperCase()}</div>`;
  return `<div class="meses">${D.meses.map(coluna).join('')}</div>`;
}

const capaDoAno = () => `<section class="quadro quadro--capa" style="--corte:var(--veio-surface)">${cristal(132)}<p class="capa-ano num">${D.ano}</p><h2 id="ano-titulo">Seu ano minerado</h2>
  <p class="quadro-apoio">Nove quadros e, no fim, uma imagem para guardar.</p><button class="veio-botao veio-botao--primario" data-passo="1" data-foco-seguro>Começar</button></section>`;
const imagemDoAno = () => `<section class="quadro quadro--imagem"><p class="veio-azulejo__legenda">Para guardar e mostrar</p><div class="quadro-corpo">${moldeDaImagem('retro-ab')}</div>
  <p class="quadro-apoio">${NOTA_DA_IMAGEM} ${D.desde}</p></section>`;

function apoioDoTotal() {
  if (comTotal()) return `Com <b>${fmt(D.termosNovos)}</b> Termos novos, em <b>${D.diasAtivos}</b> dias diferentes. A primeira foi em 3 de janeiro.`;
  return `Em <b>${D.diasAtivos}</b> dias diferentes. O primeiro foi em 3 de janeiro.`;
}

function quadrosDoAno() {
  const [numero, rotulo] = total(D.frases, D.termosNovos);
  const estudo = D.doEstudo;
  return [
    capaDoAno(),
    quadro('Você minerou', numerao(fmt(numero), `${rotulo} em ${D.ano}`), apoioDoTotal()),
    quadro('Seus Idiomas', `<h2>Dois Idiomas, um na frente</h2>${ranque(idiomasEmBarras())}`, 'O russo foi o que mais cresceu: de <b>9</b> Frases em janeiro para <b>61</b> em novembro.'),
    quadro('O que você mais minerou', `<h2>Uma série ficou na frente</h2>${ranque(D.titulos)}`, 'Séries, filmes e canais. Na imagem do fim, o nome só aparece se você deixar.'),
    quadro('Como você minerou', `${numerao(`${porCento(D.comoMinerou)}%`, 'das Frases foram escolha sua')}<div>${pilhaDeComoMinerou(D.comoMinerou)}</div>`, 'O resto a Mineração automática trouxe enquanto você assistia.'),
    quadro('Seu mês mais forte', `<h2>Novembro: <span class="ouro num">${D.meses[melhorMes]}</span> Frases</h2>${colunasDosMeses()}`,
      `<b>${ANO.sequencia}</b> dias seguidos minerando, de 1 a 23 de novembro. O dia mais forte: ${D.melhorDia.quando}, <b>${D.melhorDia.frases}</b> Frases.`),
    quadro('E virou memória', `${numerao(fmt(D.cartoes), 'Cartões no Anki')}<div>${pilhaAnki()}</div>`, `<b>${D.anki.maduro}</b> já são palavras Maduras: você lembra delas por 21 dias ou mais.`),
    quadro('Seu estudo no Anki', numerao(estudo.amadureceram, `palavras amadureceram em ${D.ano}`),
      `Em <b>${estudo.diasDeEstudo}</b> dias de estudo e <b>${fmt(estudo.revisoes)}</b> revisões. ${SELO_DAS_REVISOES}`),
    imagemDoAno(),
  ];
}

let quadroAtual = 0;
let modalDoAno = null;
const ACOES_DO_MEIO = (ultimo) => `<button class="veio-botao veio-botao--fantasma veio-botao--compacto" data-quadro="${ultimo}">Pular para a imagem</button>`;
const ACOES_DO_FIM = `<button class="veio-botao veio-botao--fantasma veio-botao--compacto" data-quadro="0">Ver de novo</button>
  <button class="veio-botao veio-botao--primario" data-baixar="#ano-scrim">${iconeVeio('arquivo').outerHTML}Baixar imagem</button>`;

function mostrarQuadro(i) {
  const lista = [...document.querySelectorAll('#ano-quadros .quadro')];
  const ultimo = lista.length - 1;
  quadroAtual = Math.max(0, Math.min(ultimo, i));
  const fim = quadroAtual === ultimo;
  lista.forEach((q, n) => q.classList.toggle('ativo', n === quadroAtual));
  [...document.querySelectorAll('.ano-veio i')].forEach((p, n) => p.classList.toggle('visto', n <= quadroAtual));
  $('.ano-conta').textContent = `${quadroAtual + 1}/${lista.length}`;
  $('.ano-acoes').innerHTML = fim ? ACOES_DO_FIM : ACOES_DO_MEIO(ultimo);
  $('.ano-seta[data-passo="-1"]').disabled = quadroAtual === 0;
  $('.ano-seta[data-passo="1"]').disabled = fim;
  if (fim) pintarImagem($('#ano-quadros canvas'));
}

function montarQuadrosDoAno() {
  const quadros = quadrosDoAno();
  $('#ano-quadros').innerHTML = quadros.join('');
  $('.ano-veio').innerHTML = quadros.map(() => '<i></i>').join('');
}

function abrirAno() {
  if (modalDoAno) return;
  montarQuadrosDoAno();
  mostrarQuadro(0);
  modalDoAno = abrirModal($('#ano-scrim'), { aoFechar: () => { modalDoAno = null; } });
  $('.proto').removeAttribute('inert');
}

function fecharAno() {
  if (modalDoAno) modalDoAno.fechar();
}

function redesenharAno() {
  if (!modalDoAno) return;
  montarQuadrosDoAno();
  mostrarQuadro(quadroAtual);
}

function tocarNoQuadro(e) {
  const palco = e.target.closest('#ano-quadros');
  if (!palco || e.target.closest('button,label,input,canvas')) return;
  const { left, width } = palco.getBoundingClientRect();
  mostrarQuadro(quadroAtual + (e.clientX - left < width / 3 ? -1 : 1));
}

$('#ano-scrim').addEventListener('click', (e) => {
  const salto = e.target.closest('[data-quadro]');
  const passo = e.target.closest('[data-passo]');
  if (e.target.closest('[data-fechar-ano]')) fecharAno();
  else if (salto) mostrarQuadro(Number(salto.dataset.quadro));
  else if (passo) mostrarQuadro(quadroAtual + Number(passo.dataset.passo));
  else tocarNoQuadro(e);
});
document.addEventListener('keydown', (e) => {
  if (!modalDoAno) return;
  if (e.key === 'ArrowRight') mostrarQuadro(quadroAtual + 1);
  if (e.key === 'ArrowLeft') mostrarQuadro(quadroAtual - 1);
});
