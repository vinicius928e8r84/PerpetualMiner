'use strict';

const VIDEO = { indice: 0, tocando: false, relogio: null, nos: {} };

const VIDEO_ICONES = { ok: 'certo', neutro: 'picareta', aviso: 'anki' };

const VIDEO_TROCA_DE_LEGENDA = 3600;

function videoFraseAtual() {
  return Proto.dados.frases[VIDEO.indice];
}

function videoEscrever() {
  const frase = videoFraseAtual();
  VIDEO.nos.legenda.textContent = frase.texto;
  VIDEO.nos.cena.dataset.plano = frase.plano;
  VIDEO.nos.avanco.style.width = `${38 + VIDEO.indice * 4}%`;
}

function videoAvancar() {
  if (!VIDEO.tocando) return;
  VIDEO.indice = (VIDEO.indice + 1) % Proto.dados.frases.length;
  videoEscrever();
}

function videoRefletir() {
  VIDEO.nos.tela.classList.toggle('video__tela--pausado', !VIDEO.tocando);
  VIDEO.nos.tocar.textContent = VIDEO.tocando ? '❚❚' : '▶';
  VIDEO.nos.tocar.setAttribute('aria-label', VIDEO.tocando ? 'Pausar' : 'Tocar');
}

function videoTocar() {
  VIDEO.tocando = true;
  videoRefletir();
}

function videoPausar() {
  VIDEO.tocando = false;
  videoRefletir();
}

function videoAlternar() {
  VIDEO.tocando = !VIDEO.tocando;
  videoRefletir();
}

function videoMinerar() {
  VIDEO.nos.legenda.classList.remove('video__legenda--minerada');
  VIDEO.nos.legenda.getBoundingClientRect();
  VIDEO.nos.legenda.classList.add('video__legenda--minerada');
  Proto.variante.aoMinerar(videoFraseAtual());
}

function videoAnel() {
  const anel = PerpetualMiner.Veio.montarAnelDeProgresso(1, 4);
  anel.classList.add('pilula__anel');
  return anel;
}

function videoPilula({ texto, tom = 'neutro', anel = false, acao }) {
  const no = el('div', `pilula pilula--${tom}`, anel ? videoAnel() : icone(VIDEO_ICONES[tom]), el('span', 'pilula__texto', texto));
  if (acao) no.append(botao({ rotulo: acao.rotulo, variante: 'primario veio-botao--compacto', aoClicar: acao.aoClicar }));
  VIDEO.nos.pilula.replaceChildren(no);
}

function videoLimparPilula() {
  VIDEO.nos.pilula.replaceChildren();
}

function videoSobrepor(no) {
  VIDEO.nos.sobre.replaceChildren(no);
}

function videoLimparSobre() {
  VIDEO.nos.sobre.replaceChildren();
}

function videoTemSobre() {
  return VIDEO.nos.sobre.childElementCount > 0;
}

function videoBotaoDeMinerar() {
  const no = botao({ rotulo: 'Minerar', variante: 'primario', icone: 'picareta', aoClicar: videoMinerar });
  no.classList.add('video__minerar');
  no.append(teclas());
  return no;
}

function videoControles() {
  const tocar = el('button', 'video__tocar');
  tocar.type = 'button';
  tocar.addEventListener('click', videoAlternar);
  const avanco = el('span', 'video__avanco');
  VIDEO.nos.tocar = tocar;
  VIDEO.nos.avanco = avanco;
  return el('div', 'video__controles', tocar, el('span', 'video__trilho', avanco), el('span', 'video__tempo', '12:41 / 23:10'));
}

function videoTela() {
  VIDEO.nos.cena = cenaMontar(0);
  VIDEO.nos.legenda = el('p', 'video__legenda');
  VIDEO.nos.sobre = el('div', 'video__sobre');
  VIDEO.nos.pilula = el('div', 'video__pilula');
  VIDEO.nos.pilula.setAttribute('role', 'status');
  VIDEO.nos.tela = el('div', 'video__tela', VIDEO.nos.cena, VIDEO.nos.legenda, videoControles(),
    videoBotaoDeMinerar(), VIDEO.nos.pilula, VIDEO.nos.sobre);
  return VIDEO.nos.tela;
}

function videoVizinhos() {
  const vizinhos = [0, 1, 2, 3].map(() => el('div', 'video__vizinho', el('span', 'video__miniatura'),
    el('span', 'video__risco'), el('span', 'video__risco video__risco--curto')));
  return el('div', 'video__lado', ...vizinhos);
}

function videoMontar(pagina) {
  clearInterval(VIDEO.relogio);
  VIDEO.indice = 0;
  VIDEO.nos = {};
  const { titulo, canal } = Proto.dados.video;
  const principal = el('div', 'video__principal', videoTela(), el('h1', 'video__titulo', titulo), el('p', 'video__canal', canal));
  const site = el('div', 'video__site', icone('youtube'), el('span', 'video__busca'));
  pagina.replaceChildren(el('div', 'video', site, el('div', 'video__corpo', principal, videoVizinhos())));
  videoEscrever();
  videoPausar();
  VIDEO.relogio = setInterval(videoAvancar, VIDEO_TROCA_DE_LEGENDA);
}
