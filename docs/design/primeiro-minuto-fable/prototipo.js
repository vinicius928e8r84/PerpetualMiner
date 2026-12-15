'use strict';

const PROTOTIPO_VARIANTES = ['a', 'b', 'c'];

const PROTOTIPO_AO_MOSTRAR = {
  video: () => {
    if (!videoTemSobre()) videoTocar();
  },
  pm: () => {
    videoPausar();
    videoLimparPilula();
  },
};

const PROTOTIPO_TECLAS = {
  ArrowLeft: () => prototipoMontar(prototipoVizinha(-1)),
  ArrowRight: () => prototipoMontar(prototipoVizinha(1)),
};

function prototipoVarianteDaUrl() {
  const pedida = String(new URLSearchParams(location.search).get('variant')).toLowerCase();
  return PROTOTIPO_VARIANTES.includes(pedida) ? pedida : 'a';
}

function prototipoVizinha(passo) {
  const total = PROTOTIPO_VARIANTES.length;
  return PROTOTIPO_VARIANTES[(PROTOTIPO_VARIANTES.indexOf(Proto.chave) + passo + total) % total];
}

function mostrarAba(aba) {
  Proto.estado.aba = aba;
  document.querySelectorAll('.nav__aba').forEach(no => no.setAttribute('aria-selected', String(no.dataset.aba === aba)));
  document.getElementById('pagina-video').hidden = aba !== 'video';
  document.getElementById('pagina-pm').hidden = aba !== 'pm';
  PROTOTIPO_AO_MOSTRAR[aba]();
  Proto.variante.aoMostrarAba(aba);
}

function prototipoMontar(chave) {
  pararRelogios();
  if (window.speechSynthesis) speechSynthesis.cancel();
  Proto.chave = chave;
  Proto.variante = Proto.variantes[chave];
  Proto.estado = { anki: false, nivel: 'intermediario', cartoes: [], aba: 'pm' };
  videoMontar(document.getElementById('pagina-video'));
  Proto.variante.montar(document.getElementById('pagina-pm'));
  document.getElementById('titulo-da-aba-pm').textContent = Proto.variante.titulo;
  document.getElementById('troca-rotulo').textContent = `${chave.toUpperCase()} · ${Proto.variante.nome}`;
  mostrarAba('pm');
  history.replaceState(null, '', `?variant=${chave}`);
}

function prototipoSeta(sinal, rotulo, passo) {
  const no = el('button', 'troca__seta', sinal);
  no.type = 'button';
  no.setAttribute('aria-label', rotulo);
  no.addEventListener('click', () => prototipoMontar(prototipoVizinha(passo)));
  return no;
}

function prototipoTroca() {
  const rotulo = el('span', 'troca__rotulo');
  rotulo.id = 'troca-rotulo';
  const recomecar = el('button', 'troca__recomecar', 'Recomeçar');
  recomecar.type = 'button';
  recomecar.addEventListener('click', () => prototipoMontar(Proto.chave));
  document.getElementById('troca').replaceChildren(el('span', 'troca__marca', 'Protótipo #1051'),
    prototipoSeta('‹', 'Variante anterior', -1), rotulo, prototipoSeta('›', 'Próxima variante', 1), recomecar);
}

function prototipoAoTeclar(evento) {
  if (evento.altKey) return prototipoAtalho(evento);
  const acao = PROTOTIPO_TECLAS[evento.key];
  if (acao) acao();
  return undefined;
}

function prototipoAtalho(evento) {
  if (evento.code !== 'KeyS') return;
  evento.preventDefault();
  if (Proto.estado.aba === 'video') videoMinerar();
}

function prototipoLigar() {
  document.getElementById('icone-da-aba-do-video').append(icone('youtube'));
  document.getElementById('titulo-da-aba-do-video').textContent = `${Proto.dados.video.titulo} · ${Proto.dados.video.site}`;
  document.querySelectorAll('.nav__aba').forEach(no => no.addEventListener('click', () => mostrarAba(no.dataset.aba)));
  document.addEventListener('keydown', prototipoAoTeclar);
  prototipoTroca();
  prototipoMontar(prototipoVarianteDaUrl());
}

prototipoLigar();
