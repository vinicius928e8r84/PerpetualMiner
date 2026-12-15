'use strict';

const A = { conversa: null, palco: null, cartao: null, montagem: null, anki: null };

const A_REACOES = {
  primeiro: aMinerarOPrimeiro,
  semAnki: () => fluxoFaltaAnki('O próximo Cartão precisa do Anki', 'Ligar o Anki'),
  comAnki: frase => fluxoMandarAoAnki(frase, () => {}),
};

function aVideoAchado() {
  const { titulo, site, legenda } = Proto.dados.video;
  const frase = Proto.dados.frases[0];
  const quadro = el('span', 'a__achado-quadro', cenaMontar(frase.plano), el('span', 'a__achado-legenda', frase.texto), el('span', 'a__achado-tocar', '▶'));
  const meta = el('span', 'a__achado-meta', icone('youtube'), el('b', '', titulo), site, selo('info', legenda));
  const no = el('button', 'a__achado', quadro, meta);
  no.type = 'button';
  no.addEventListener('click', () => mostrarAba('video'));
  return no;
}

function aConvidar() {
  conversaDizer(A.conversa, 'Aperte {atalho} numa Frase e eu faço o Cartão.', { botoes: [fluxoVoltarAoVideo()], rodape: Proto.dados.aceite });
}

function aMontar(pagina) {
  const linhas = el('div', 'a__linhas');
  A.conversa = conversaCriar(linhas);
  A.palco = el('div', 'a__palco', aVideoAchado());
  const fala = el('div', 'a__fala', el('div', 'a__marca', marca('a__marca-icone'), 'PerpetualMiner'), linhas);
  pagina.replaceChildren(el('div', 'a', fala, A.palco));
  conversaDizer(A.conversa, 'Achei o seu vídeo. A legenda está em inglês.');
  depois(1100, aConvidar);
}

function aEstacao(nome, rotulo, conteudo) {
  return el('div', `a__estacao a__estacao--${nome}`, conteudo, el('span', 'a__rotulo', rotulo));
}

function aQuadro(frase) {
  return el('div', 'a__quadro', cenaMontar(frase.plano), el('span', 'a__quadro-legenda', frase.texto), el('span', 'a__quadro-pausa', '❚❚'));
}

function aAnkiPendente() {
  return el('div', 'a__anki', icone('anki'), 'Falta ligar');
}

function aAnkiLigadoNoPalco() {
  return el('div', 'a__anki a__anki--ligado', icone('certo'), el('small', '', Proto.dados.baralho), ankiContagem());
}

function aPasso(fala, parte) {
  conversaDizer(A.conversa, fala);
  cartaoRevelar(A.cartao, parte);
}

function aPassoDaVoz(frase) {
  aPasso('E gravei a voz.', 'som');
  cartaoFalarDoCartao(A.cartao, frase);
}

function aPedirAnki() {
  if (Proto.estado.anki) return;
  const ligar = { rotulo: 'Ligar o Anki', variante: 'primario', icone: 'anki', eco: true, aoClicar: aLigarAnki };
  conversaDizer(A.conversa, 'Ele ainda só existe nesta aba. Para guardar, falta o Anki.', { botoes: [ligar] });
}

function aDepoisDoNivel(resposta) {
  conversaDizer(A.conversa, resposta.fala, fluxoMudouDeNivel() ? { botoes: [fluxoBotaoDeDesfazer()] } : {});
  depois(1300, aPedirAnki);
}

function aTerminarMontagem() {
  Proto.estado.cartoes[0].estado = 'pronto';
  A.montagem.classList.add('a__montagem--caminho');
  fluxoPerguntarNivel(A.conversa, aDepoisDoNivel);
}

function aComecarMontagem() {
  const { frase } = Proto.estado.cartoes[0];
  A.cartao = cartaoMontar(frase, Proto.estado.nivel, CARTAO_PARTES);
  A.anki = aEstacao('anki', 'Anki', aAnkiPendente());
  A.montagem = el('div', 'a__montagem', aEstacao('legenda', 'Legenda', aQuadro(frase)), el('span', 'a__seta'),
    aEstacao('cartao', 'Cartão', A.cartao), el('span', 'a__seta a__seta--anki'), A.anki);
  A.palco.replaceChildren(A.montagem);
  A.conversa.raiz.replaceChildren();
  mostrarAba('pm');
  roteiro([
    [300, () => aPasso('Peguei a Frase.', 'frase')],
    [2300, () => aPasso(`O Termo é «${frase.termo}».`, 'termo')],
    [4300, () => aPasso('Expliquei em português.', 'campos')],
    [6300, () => aPasso('A foto é a cena do vídeo.', 'foto')],
    [8300, () => aPassoDaVoz(frase)],
    [10300, aTerminarMontagem],
  ]);
}

function aMinerarOPrimeiro(frase) {
  fluxoFazer(frase);
  videoPausar();
  videoPilula({ texto: 'Frase minerada', tom: 'ok' });
  depois(900, aComecarMontagem);
}

function aLigarAnki() {
  conversaDizer(A.conversa, 'Ligando o seu Anki…', { extra: ankiLigar(aAnkiLigado) });
}

function aAnkiLigado() {
  A.anki.firstElementChild.replaceWith(aAnkiLigadoNoPalco());
  conversaDizer(A.conversa, 'Guardado no Anki. Agora é só {atalho} em cada Frase.', { botoes: [fluxoVoltarAoVideo()] });
}

function aAoMudarNivel() {
  const novo = cartaoMontar(Proto.estado.cartoes[0].frase, Proto.estado.nivel);
  A.cartao.replaceWith(novo);
  A.cartao = novo;
}

Proto.variantes.a = {
  nome: 'Aba da instalação',
  titulo: 'PerpetualMiner',
  montar: aMontar,
  aoMinerar: frase => A_REACOES[fluxoSituacao()](frase),
  aoMudarNivel: aAoMudarNivel,
  aoMostrarAba: () => {},
};
