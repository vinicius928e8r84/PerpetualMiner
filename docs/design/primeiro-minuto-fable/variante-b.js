'use strict';

const B = { conversa: null, miolo: null, trilho: null, secao: 'anki' };

const B_SECOES = {
  frases: { rotulo: 'Frases', icone: 'frases', montar: () => secaoMoldura('Frases', '', secaoFrases()) },
  anki: { rotulo: 'Conexão com o Anki', icone: 'anki', montar: bMapa },
  configuracoes: { rotulo: 'Configurações', icone: 'configuracoes', montar: secaoConfiguracoes },
};

function bEstacao(rotulo, conteudo) {
  return el('div', 'b__estacao', conteudo, el('span', 'b__rotulo', rotulo));
}

function bNavegador() {
  const titulo = el('span', 'b__navegador-titulo', icone('youtube'), Proto.dados.video.titulo);
  return el('div', 'b__navegador', cenaMontar(Proto.dados.frases[0].plano), titulo);
}

function bSeloDaConexao() {
  return Proto.estado.anki ? selo('ok', 'Ligado') : el('span', 'veio-selo', 'Desligado');
}

function bMapa() {
  const mapa = el('div', 'b__mapa', bEstacao('Navegador', bNavegador()), el('span', 'b__fio'),
    bEstacao('Anki', ankiJanela()), el('span', 'b__fio'), bEstacao('Celular', ankiCelular()));
  mapa.dataset.ligado = String(Proto.estado.anki);
  return secaoMoldura('Conexão com o Anki', bSeloDaConexao(), mapa);
}

function bMostrarSecao(chave) {
  B.secao = chave;
  B.miolo.replaceChildren(B_SECOES[chave].montar());
  B.trilho.querySelectorAll('.b__item').forEach(item => item.setAttribute('aria-current', String(item.dataset.secao === chave)));
}

function bItem(chave) {
  const no = el('button', 'b__item', icone(B_SECOES[chave].icone), B_SECOES[chave].rotulo);
  no.type = 'button';
  no.dataset.secao = chave;
  no.addEventListener('click', () => bMostrarSecao(chave));
  return no;
}

function bAnkiLigado() {
  bMostrarSecao(B.secao);
  conversaDizer(B.conversa, 'Ligado. Agora aperte {atalho} numa Frase do vídeo.', { botoes: [fluxoVoltarAoVideo()], rodape: Proto.dados.aceite });
}

function bLigarAnki() {
  conversaDizer(B.conversa, 'Ligando o seu Anki…', { extra: ankiLigar(bAnkiLigado) });
}

function bPedirAnki() {
  const ligar = { rotulo: 'Ligar o Anki', variante: 'primario', icone: 'anki', eco: true, aoClicar: bLigarAnki };
  conversaDizer(B.conversa, 'Antes do primeiro Cartão, eu ligo o seu Anki.', { botoes: [ligar] });
}

function bFechar() {
  conversaDizer(B.conversa, 'É isso: {atalho} em cada Frase e ela cai direto no Anki.', { botoes: [fluxoVoltarAoVideo()] });
}

function bDepoisDoNivel(resposta) {
  conversaDizer(B.conversa, resposta.fala, fluxoMudouDeNivel() ? { botoes: [fluxoBotaoDeDesfazer()] } : {});
  depois(1300, bFechar);
}

function bChegou() {
  bMostrarSecao('anki');
  if (ankiCartoesNoAnki().length > 1) return;
  conversaDizer(B.conversa, 'Seu primeiro Cartão já está no Anki. No celular também.');
  depois(1200, () => fluxoPerguntarNivel(B.conversa, bDepoisDoNivel));
}

function bAoMinerar(frase) {
  if (Proto.estado.anki) return fluxoMandarAoAnki(frase, bChegou);
  return fluxoFaltaAnki('Ligue o Anki para fazer Cartões', 'Abrir o Painel');
}

function bMontar(pagina) {
  B.conversa = conversaCriar(el('div', 'b__falas'));
  B.miolo = el('section', 'b__miolo');
  B.trilho = el('nav', 'b__trilho', el('div', 'b__marca', marca('b__marca-icone'), 'PerpetualMiner'), ...Object.keys(B_SECOES).map(bItem));
  const ia = el('aside', 'b__ia', el('div', 'b__ia-cabeca', icone('ia'), 'IA do PerpetualMiner'), B.conversa.raiz);
  pagina.replaceChildren(el('div', 'b', B.trilho, B.miolo, ia));
  bMostrarSecao('anki');
  conversaDizer(B.conversa, 'Achei o seu vídeo. A legenda está em inglês.');
  depois(1100, bPedirAnki);
}

Proto.variantes.b = {
  nome: 'Painel',
  titulo: 'Painel · PerpetualMiner',
  montar: bMontar,
  aoMinerar: bAoMinerar,
  aoMudarNivel: () => bMostrarSecao(B.secao),
  aoMostrarAba: () => conversaRolar(B.conversa),
};
