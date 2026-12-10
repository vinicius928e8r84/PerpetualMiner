'use strict';
const semanaAtual = () => (document.documentElement.dataset.semana === 'parada' ? SEMANA_PARADA : SEMANA);
const semanaParada = (S) => !S.frases && !S.cartoes;

function deltaDaSemana(S, curto) {
  const delta = S.frases - S.anterior;
  const resto = curto ? '' : ` a ${delta > 0 ? 'mais' : 'menos'} que na semana passada`;
  if (!delta) return '<span class="delta delta--parado">igual à semana passada</span>';
  return delta > 0 ? `<span class="delta">▲ ${delta}${resto}</span>` : `<span class="delta delta--parado">▼ ${-delta}${resto}</span>`;
}

const maisMineradosDaSemana = (S) => (S.titulos.length ? barras(S.titulos) : '<p class="mudo">Nada minerado nesta semana.</p>');
const blocoDoNicho = (n) => `<p class="nicho-nome">${n.nome}</p>
  <span class="barra-trilho"><span class="barra-cheio" style="display:block;width:${(n.maduros / n.termos * 100).toFixed(0)}%"></span></span>
  <p><b class="ouro num">${n.maduros}</b> de <b class="num">${n.termos}</b> Termos já Maduros, quase todos de ${n.de}</p>
  <div class="semana-idiomas">${n.exemplos.map((termo) => `<span class="chip">${termo}</span>`).join('')}</div>${SELO_DO_ASSUNTO}`;
const sugestaoDaSemana = (S) => `<span><b>Sugestão:</b> ${S.sugestao}</span>`;

function cartaoDaSemana(S) {
  const porIdioma = S.idiomas.map(([idioma, frases, cartoes, maduras]) => `<span class="chip">${idioma} · <b>${frases}</b> Frases · <b>${cartoes}</b> Cartões · <b>${maduras}</b> Maduras</span>`).join('');
  return `<div class="semana">
    <div class="semana-cab"><span class="legenda">Sua semana · ${S.periodo}</span><button class="botao botao--fantasma botao--miudo" data-ir="retro-mes">Ver novembro inteiro</button></div>
    <div class="semana-tres">
      <span><b>${S.frases}</b>Frases mineradas<br>${deltaDaSemana(S)}</span>
      <span><b>${S.cartoes}</b>Cartões chegaram ao Anki</span>
      <span><b>${S.maduras}</b>palavras Maduras hoje</span></div>
    <div class="semana-idiomas">${porIdioma}</div>
    <div class="semana-dois">
      <div><h3>Mais minerados na semana</h3>${maisMineradosDaSemana(S)}</div>
      <div><h3>Seu nicho</h3>${blocoDoNicho(S.nicho)}</div></div>
    <div class="semana-pe">${sugestaoDaSemana(S)}</div>
  </div>`;
}

function falaDaSemana(S) {
  const nicho = `Seu nicho é <b>${S.nicho.nome}</b>: <b>${S.nicho.maduros}</b> dos <b>${S.nicho.termos}</b> Termos já são Maduros.`;
  if (semanaParada(S)) return `Semana parada: nenhuma Frase e nenhum Cartão. Na passada foram <b>${S.anterior}</b> Frases. Suas <b>${S.maduras}</b> palavras Maduras continuam com você. ${nicho}`;
  const [primeiro, segundo] = S.titulos;
  return `<b>${S.frases}</b> Frases, <b>${S.frases - S.anterior}</b> a mais que na semana passada. <b>${S.cartoes}</b> viraram Cartão no Anki, e você já tem <b>${S.maduras}</b> palavras Maduras.
    O que mais rendeu: <b>${primeiro[0]}</b> (<b>${primeiro[1]}</b> Frases) e <b>${segundo[0]}</b> (<b>${segundo[1]}</b>). ${nicho}`;
}

const falaDoTutor = (html) => `<div class="fala" style="--corte:var(--veio-bg)">${cristal(30)}<div class="balao">${html}</div></div>`;

function perguntasAoTutor() {
  const perguntas = PERGUNTAS.map(([grupo, lista], g) => `<div class="perguntas"><span class="legenda">${grupo}</span>
    ${lista.map(([pergunta], i) => `<button class="chip" data-pergunta="${g}:${i}">${pergunta}</button>`).join('')}</div>`).join('');
  return `<div class="respostas"></div>${perguntas}
    <form class="perguntar"><input type="text" placeholder="Pergunte ao tutor sobre os seus números ou sobre a língua" aria-label="Pergunte ao tutor"><button class="botao">Perguntar</button></form>`;
}

const conversaDaSemana = (S) => `<div class="conversa">
    ${falaDoTutor(`<span class="legenda rotulo-da-fala">Sua semana · ${S.periodo}</span>${falaDaSemana(S)}<span class="sugestao-da-fala">${sugestaoDaSemana(S)}</span>`)}
    ${perguntasAoTutor()}</div>`;
const cartaoComPerguntas = (S) => `${cartaoDaSemana(S)}<div class="conversa conversa--do-cartao">${perguntasAoTutor()}</div>`;

function faixaDaSemana(S) {
  const mais = S.titulos.map(([nome, n]) => `${nome} <b class="num">${n}</b>`).join(' · ') || 'nada nesta semana';
  return `<div class="faixa"><span class="legenda">Sua semana</span><span><b class="ouro num">${S.frases}</b> Frases ${deltaDaSemana(S, true)}</span><span><b class="num">${S.cartoes}</b> Cartões</span><span><b class="num">${S.maduras}</b> Maduras</span>
    <span>Nicho: <b>${S.nicho.nome}</b></span>
    <span class="faixa-botoes"><button class="botao" data-abre-mais aria-expanded="false">Ver mais</button><button class="botao botao--fantasma" aria-label="Fechar" data-fechar>✕</button></span>
    <div class="faixa-mais" hidden><p>${sugestaoDaSemana(S)}</p><p><b>Mais minerados:</b> ${mais}</p>
      <p><b>Seu nicho:</b> ${S.nicho.nome}, <b class="num">${S.nicho.maduros}</b> de <b class="num">${S.nicho.termos}</b> Termos já Maduros ${SELO_DO_ASSUNTO}</p></div></div>`;
}

const VARIANTES_DA_SEMANA = { 1: cartaoDaSemana, 12: cartaoComPerguntas, 2: conversaDaSemana, 3: faixaDaSemana };

function montarPainel(el) {
  el.innerHTML = `<aside class="painel-lado" style="--corte:var(--veio-surface)"><div class="painel-marca">${marca()}</div>
      <span class="item atual">Frases</span><span class="item">Conexão com o Anki</span><span class="item">Configurações</span></aside>
    <div class="painel-corpo"><h1>Frases</h1>${VARIANTES_DA_SEMANA[el.dataset.variante](semanaAtual())}
      ${FRASES_DE_TESTE.map(([frase, de]) => `<div class="frase"><span>${frase}</span><small>${de}</small></div>`).join('')}</div>`;
}

function responderPergunta(botao) {
  const [g, i] = botao.dataset.pergunta.split(':').map(Number);
  const [pergunta, resposta] = PERGUNTAS[g][1][i];
  $('.respostas', botao.closest('.conversa')).insertAdjacentHTML('beforeend',
    `<div class="fala fala--pessoa"><div class="balao">${pergunta}</div></div>
     ${falaDoTutor(`${resposta}<span class="fixo">resposta fixa do protótipo, sem IA</span>`)}`);
  botao.remove();
}

function montarChegada() {
  const S = semanaAtual();
  const parada = semanaParada(S);
  const titulo = parada ? 'Sua semana: nenhuma Frase' : `Sua semana: ${S.frases} Frases, ${S.cartoes} Cartões`;
  const corpo = parada
    ? `Na passada foram ${S.anterior}. Sugestão: ${S.sugestao}`
    : `${S.frases - S.anterior} Frases a mais que na semana passada. Seu nicho: ${S.nicho.nome}.`;
  $('#chega').innerHTML = `
    <div class="chega-passo"><span class="legenda">1 · Selo no ícone</span>
      <div class="barra-do-chrome"><span class="endereco">youtube.com/watch</span><span class="icone-selo">${cristal(18)}<b>1</b></span><span class="mudo">⋮</span></div>
      <p class="mudo">O ícone da extensão ganha o selo quando a semana fecha, e perde quando a pessoa abre o Painel.</p></div>
    <div class="chega-passo"><span class="legenda">2 · Notificação do Chrome</span>
      <div class="notificacao" style="--corte:var(--veio-surface-2)">${cristal(34)}<div><small>PerpetualMiner · agora</small><b>${titulo}</b><span>${corpo}</span>
        <div class="notificacao-botoes"><button data-ir="sem-1">Ver a semana</button><button data-finge="No protótipo: a notificação some e o selo continua no ícone.">Agora não</button></div></div></div>
      <p class="mudo">Uma por semana, com o botão que leva ao relatório.</p></div>
    <div class="chega-passo"><span class="legenda">3 · No Painel</span>
      <p>Na primeira abertura da semana, o relatório está no topo de Frases, numa destas formas:</p>
      <div class="botoes"><button class="botao" data-ir="sem-1">1 · Cartão no Painel</button><button class="botao" data-ir="sem-12">1 com as perguntas da 2</button><button class="botao" data-ir="sem-2">2 · O tutor conta</button><button class="botao" data-ir="sem-3">3 · Uma linha</button></div></div>
    <p class="mudo chega-email">E-mail: o dono disse “talvez, se for fazer implementação”. Não está desenhado; pede um servidor e números fora da máquina.</p>`;
}

function abrirMais(botao) {
  const mais = $('.faixa-mais', botao.closest('.faixa'));
  mais.hidden = !mais.hidden;
  botao.setAttribute('aria-expanded', String(!mais.hidden));
}

document.addEventListener('click', (e) => {
  const alvo = (seletor) => e.target.closest(seletor);
  if (alvo('[data-finge]')) avisar(alvo('[data-finge]').dataset.finge);
  if (alvo('[data-pergunta]')) responderPergunta(alvo('[data-pergunta]'));
  if (alvo('[data-fechar]')) alvo('.faixa').remove();
  if (alvo('[data-abre-mais]')) abrirMais(alvo('[data-abre-mais]'));
  if (alvo('[data-ir]')) abrir(alvo('[data-ir]').dataset.ir);
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  avisar('No protótipo só as perguntas prontas respondem (textos fixos, sem IA).');
});
