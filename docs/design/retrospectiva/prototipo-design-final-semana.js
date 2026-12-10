'use strict';
const ROTULOS_DAS_PERGUNTAS = ['Seus números', 'A língua'];
const NOTA_DA_RESPOSTA = '<span class="selo-dado">resposta fixa do protótipo, sem IA</span>';
const semanaAtual = () => (document.documentElement.dataset.semana === 'parada' ? SEMANA_PARADA : SEMANA);
const semanaParada = (S) => !S.frases && !S.cartoes;

function diferencaDaSemana(S) {
  const delta = S.frases - S.anterior;
  if (semanaParada(S)) return `<span class="veio-selo">na passada foram ${S.anterior}</span>`;
  if (!delta) return '<span class="veio-selo">igual à semana passada</span>';
  if (delta > 0) return `<span class="veio-selo veio-selo--ok">${delta} a mais que na semana passada</span>`;
  return `<span class="veio-selo">${-delta} a menos que na semana passada</span>`;
}

const porIdioma = (S, coluna) => S.idiomas.map((idioma) => `${idioma[0]} ${idioma[coluna]}`).join(' · ');
const numeroDaSemana = ([numero, rotulo, apoio, selo = '']) => `<div class="semana-numero"><span class="semana-numero__linha"><b class="num">${fmt(numero)}</b>${selo}</span>
  <span>${rotulo}</span><small>${apoio}</small></div>`;

function numerosDaSemana(S) {
  const parada = semanaParada(S);
  return [
    [S.frases, 'Frases mineradas', parada ? 'nenhuma nesta semana' : porIdioma(S, 1), diferencaDaSemana(S)],
    [S.cartoes, 'Cartões chegaram ao Anki', parada ? 'nenhum nesta semana' : porIdioma(S, 2)],
    [S.maduras, 'palavras Maduras hoje', porIdioma(S, 3)],
  ].map(numeroDaSemana).join('');
}

const maisMineradosDaSemana = (S) => `<div class="veio-azulejo"><span class="veio-azulejo__legenda">Mais minerados na semana</span>${ranque(S.titulos)}</div>`;
const nichoDaSemana = (n) => `<div class="veio-azulejo nicho"><span class="veio-azulejo__legenda">Seu nicho ${SELO_DO_ASSUNTO}</span>
  <div class="nicho-cab"><span><b class="nicho-nome">${n.nome}</b><small>o assunto em que você mais entende palavras</small></span>
    <span class="nicho-conta"><b class="num ouro">${n.maduros}</b> de <b class="num">${n.termos}</b> Termos já Maduros</span></div>
  <span class="veio-medidor"><i style="width:${(n.maduros / n.termos * 100).toFixed(0)}%"></i></span>
  <div class="nicho-termos">${n.exemplos.map((termo) => `<span class="veio-chip-palavra">${termo}</span>`).join('')}<small>quase todos de ${n.de}</small></div></div>`;

function perguntasProntas() {
  const pergunta = (g) => ([texto], i) => `<button class="veio-botao veio-botao--secundario veio-botao--compacto" data-pergunta="${g}:${i}">${texto}</button>`;
  return PERGUNTAS.map(([, lista], g) => `<div class="tutor-grupo"><span>${ROTULOS_DAS_PERGUNTAS[g]}</span>${lista.map(pergunta(g)).join('')}</div>`).join('');
}

const tutorDaSemana = () => `<section class="tutor" aria-labelledby="tutor-titulo">
  <div class="tutor-cab"><span class="semana-icone">${desenho('ia')}</span><h3 id="tutor-titulo">Pergunte ao tutor</h3><span class="mudo">sobre os seus números ou sobre a língua</span></div>
  <div class="tutor-fio" aria-live="polite"></div>${perguntasProntas()}
  <form class="tutor-form"><input class="veio-campo" type="text" placeholder="Escreva a sua pergunta" aria-label="Pergunte ao tutor"><button class="veio-botao veio-botao--contorno">Perguntar</button></form></section>`;

function cartaoDaSemana(S) {
  const parada = semanaParada(S);
  const aviso = parada ? '<p class="semana-parada">Semana parada: nenhuma Frase e nenhum Cartão. O que você já aprendeu continua com você.</p>' : '';
  return `<section class="semana" aria-labelledby="semana-titulo">
    <header class="semana-cab"><span class="semana-icone">${desenho('picareta')}</span><h2 id="semana-titulo">Sua semana</h2><span class="semana-periodo">${S.periodo}</span>
      <button class="veio-botao veio-botao--link" data-finge="No protótipo: aqui abre a retrospectiva de novembro.">Ver novembro inteiro</button>
      <button class="veio-botao-icone" data-semana-fecha aria-label="Fechar o relatório da semana" title="Fechar">${desenho('fechar')}</button></header>
    ${aviso}<div class="semana-numeros">${numerosDaSemana(S)}</div>
    <div class="semana-dois${parada ? ' semana-dois--um' : ''}">${parada ? '' : maisMineradosDaSemana(S)}${nichoDaSemana(S.nicho)}</div>
    <div class="veio-aviso veio-aviso--info"><p class="veio-aviso__texto">${desenho('info')}<b>Sugestão:</b> ${S.sugestao}</p></div>
    ${tutorDaSemana()}</section>`;
}

const conviteDoAno = () => `<section class="convite" aria-labelledby="convite-titulo" style="--corte:var(--veio-bg)">${cristal(40)}
  <div class="convite-texto"><h2 id="convite-titulo">Seu ano minerado está pronto</h2><p>O seu ${D.ano} em nove quadros, com uma imagem para guardar no fim.</p></div>
  <div class="convite-acoes"><button class="veio-botao veio-botao--fantasma" data-convite-fecha>Agora não</button><button class="veio-botao veio-botao--primario" data-ano-abre>Ver meu ano</button></div></section>`;

function responderPergunta(botao) {
  const [g, i] = botao.dataset.pergunta.split(':').map(Number);
  const [pergunta, resposta] = PERGUNTAS[g][1][i];
  $('.tutor-fio', botao.closest('.tutor')).insertAdjacentHTML('beforeend',
    `<p class="tutor-pessoa">${pergunta}</p><div class="tutor-resposta"><span class="semana-icone">${desenho('ia')}</span><p>${resposta} ${NOTA_DA_RESPOSTA}</p></div>`);
  botao.remove();
}

document.addEventListener('click', (e) => {
  const pergunta = e.target.closest('[data-pergunta]');
  const finge = e.target.closest('[data-finge]');
  if (pergunta) responderPergunta(pergunta);
  if (finge) avisar(finge.dataset.finge);
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  avisar('No protótipo só as perguntas prontas respondem (textos fixos, sem IA).');
});
