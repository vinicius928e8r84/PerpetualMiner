'use strict';

const C = { conversa: null, centro: null, nav: null, secao: 'frases', escolhido: 0, respondeu: false, ligando: false };

const C_TEMPO_DO_CARTAO = 3200;

const C_SECOES = {
  frases: { rotulo: 'Frases', montar: cFrases },
  anki: { rotulo: 'Conexão com o Anki', montar: cAnki },
  configuracoes: { rotulo: 'Configurações', montar: secaoConfiguracoes },
};

const C_REACOES = {
  primeiro: cFazer,
  semAnki: () => fluxoFaltaAnki('O próximo Cartão precisa do Anki', 'Abrir o Painel'),
  comAnki: cFazer,
};

function cVaga() {
  const { titulo, legenda } = Proto.dados.video;
  const foto = el('span', 'c__vaga-foto', cenaMontar(1), el('span', 'c__vaga-teclas', teclas()));
  const riscos = ['c__risco', 'c__risco c__risco--curto'].map(classe => el('span', classe));
  const no = el('button', 'c__vaga', foto, ...riscos, el('span', 'c__vaga-meta', icone('youtube'), titulo, selo('info', legenda)));
  no.type = 'button';
  no.addEventListener('click', () => mostrarAba('video'));
  return no;
}

function cMostrarSecao(chave) {
  C.secao = chave;
  C.centro.replaceChildren(C_SECOES[chave].montar());
  C.nav.querySelectorAll('.c__item').forEach(item => item.setAttribute('aria-current', String(item.dataset.secao === chave)));
}

function cItem(chave) {
  const no = el('button', 'c__item', C_SECOES[chave].rotulo);
  no.type = 'button';
  no.dataset.secao = chave;
  no.addEventListener('click', () => cMostrarSecao(chave));
  return no;
}

function cEscolher(posicao) {
  C.escolhido = posicao;
  cMostrarSecao('frases');
}

function cFrases() {
  const cartao = Proto.estado.cartoes[C.escolhido];
  const heroi = el('div', 'c__heroi', cartaoMontar(cartao.frase, Proto.estado.nivel), secaoSeloDoCartao(cartao));
  const lista = secaoFrases(cEscolher);
  lista.children[C.escolhido].setAttribute('aria-current', 'true');
  return el('div', 'c__frases', heroi, lista);
}

function cAnki() {
  if (!Proto.estado.anki) {
    const ligar = botao({ rotulo: 'Ligar o Anki', variante: 'primario', icone: 'anki', aoClicar: cLigarAnki });
    return secaoMoldura('Conexão com o Anki', el('span', 'veio-selo', 'Desligado'), el('div', '', ligar));
  }
  const baralho = el('p', 'c__baralho', icone('anki'), el('b', '', Proto.dados.baralho), ankiContagem());
  return secaoMoldura('Conexão com o Anki', selo('ok', 'Ligado'), baralho);
}

function cFim(abertura) {
  conversaDizer(C.conversa, `${abertura} Agora é só {atalho} em cada Frase.`, { botoes: [fluxoVoltarAoVideo()] });
}

function cAnkiLigado() {
  cMostrarSecao(C.secao);
  if (!C.respondeu) return fluxoPerguntarNivel(C.conversa, cDepoisDoNivel);
  return cFim('Guardado no Anki.');
}

function cLigarAnki() {
  if (C.ligando) return;
  C.ligando = true;
  conversaDizer(C.conversa, 'Ligando o seu Anki…', { extra: ankiLigar(cAnkiLigado) });
}

function cDesfazer() {
  fluxoMudarNivel('intermediario');
  cPedirAnki('Desfeito: voltei para o Intermediário.', false);
}

function cPedirAnki(abertura, comDesfazer) {
  const botoes = [{ rotulo: 'Ligar o Anki', variante: 'primario', icone: 'anki', aoClicar: cLigarAnki }];
  if (comDesfazer) botoes.push({ rotulo: 'Desfazer', variante: 'link', aoClicar: cDesfazer });
  conversaDizer(C.conversa, `${abertura} Para guardar este Cartão, falta o Anki.`, { botoes });
}

function cDepoisDoNivel(resposta) {
  C.respondeu = true;
  if (Proto.estado.anki) return cFim(resposta.fala);
  return cPedirAnki(resposta.fala, fluxoMudouDeNivel());
}

function cFecharPronto() {
  videoLimparSobre();
  videoTocar();
}

function cPronto(cartao) {
  const no = cartaoMontar(cartao.frase, Proto.estado.nivel);
  const fechar = el('button', 'veio-botao-icone c__fechar', icone('fechar'));
  fechar.type = 'button';
  fechar.setAttribute('aria-label', 'Fechar');
  fechar.addEventListener('click', cFecharPronto);
  const abrir = botao({ rotulo: 'Abrir no Painel', variante: 'primario', aoClicar: () => mostrarAba('pm') });
  cartaoFalarDoCartao(no, cartao.frase);
  return el('div', 'c__pronto', fechar, no, el('div', 'c__pronto-rodape', secaoSeloDoCartao(cartao), abrir));
}

function cAbrirPainel() {
  C.nav.hidden = false;
  cMostrarSecao('frases');
  if (Proto.estado.cartoes.length === 1) fluxoPerguntarNivel(C.conversa, cDepoisDoNivel);
}

function cAparecer(cartao) {
  cartao.estado = Proto.estado.anki ? 'no-anki' : 'pronto';
  C.escolhido = Proto.estado.cartoes.indexOf(cartao);
  videoPausar();
  videoLimparPilula();
  videoSobrepor(cPronto(cartao));
  cAbrirPainel();
}

function cFazer(frase) {
  const cartao = fluxoFazer(frase);
  videoPilula({ texto: 'Fazendo o Cartão…', anel: true });
  depois(C_TEMPO_DO_CARTAO, () => cAparecer(cartao));
}

function cAoMostrarAba(aba) {
  if (aba === 'pm') videoLimparSobre();
}

function cMontar(pagina) {
  Object.assign(C, { secao: 'frases', escolhido: 0, respondeu: false, ligando: false });
  const falas = el('div', 'c__falas');
  C.conversa = conversaCriar(falas, true);
  C.centro = el('main', 'c__centro', cVaga());
  C.nav = el('nav', 'c__nav', ...Object.keys(C_SECOES).map(cItem));
  C.nav.hidden = true;
  const topo = el('header', 'c__topo', el('div', 'c__marca', marca('c__marca-icone'), 'PerpetualMiner'), C.nav);
  pagina.replaceChildren(el('div', 'c', topo, C.centro, el('div', 'c__barra', el('span', 'c__ia', icone('ia')), falas)));
  conversaDizer(C.conversa, 'Aperte {atalho} numa Frase do seu vídeo. O Cartão aparece na hora.',
    { botoes: [fluxoVoltarAoVideo()], rodape: Proto.dados.aceite });
}

Proto.variantes.c = {
  nome: 'Os dois',
  titulo: 'PerpetualMiner',
  montar: cMontar,
  aoMinerar: frase => C_REACOES[fluxoSituacao()](frase),
  aoMudarNivel: () => cMostrarSecao(C.secao),
  aoMostrarAba: cAoMostrarAba,
};
