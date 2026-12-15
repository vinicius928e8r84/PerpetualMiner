'use strict';

const Veio = window.PerpetualMiner.Veio;
const SVG_NS = 'http://www.w3.org/2000/svg';
const $ = (seletor, raiz = document) => raiz.querySelector(seletor);

const ESPECIAIS = {
  classe: (no, valor) => no.setAttribute('class', valor),
  aoClicar: (no, valor) => no.addEventListener('click', valor),
  aoMudar: (no, valor) => no.addEventListener('change', valor),
  estilo: (no, valor) => Object.entries(valor).forEach(([nome, medida]) => no.style.setProperty(nome, medida)),
};

function aplicar(no, nome, valor) {
  if (valor == null || valor === false) return;
  if (ESPECIAIS[nome]) ESPECIAIS[nome](no, valor);
  else no.setAttribute(nome, valor === true ? '' : valor);
}

function montar(no, atributos, filhos) {
  Object.entries(atributos || {}).forEach(([nome, valor]) => aplicar(no, nome, valor));
  no.append(...filhos.flat(Infinity).filter(Boolean));
  return no;
}

const h = (tag, atributos, ...filhos) => montar(document.createElement(tag), atributos, filhos);
const s = (tag, atributos, ...filhos) => montar(document.createElementNS(SVG_NS, tag), atributos, filhos);
const icone = (nome) => Veio.iconeVeio(nome);
const avisar = (texto) => Veio.mostrarToastDeSucesso(texto);

function trocar(no, ...filhos) {
  no.replaceChildren(...filhos.flat(Infinity).filter(Boolean));
  return no;
}

function marca(tamanho) {
  return s('svg', { classe: 'marca', viewBox: '0 0 128 128', width: tamanho, height: tamanho, 'aria-hidden': 'true' },
    s('rect', { classe: 'marca__fundo', width: 128, height: 128, rx: 28 }),
    s('polygon', { classe: 'marca__luz', points: '64,14 64,114 38,92 38,36' }),
    s('polygon', { classe: 'marca__sombra', points: '64,14 90,36 90,92 64,114' }),
    s('polygon', { classe: 'marca__topo', points: '64,14 90,36 64,46 38,36' }),
    s('rect', { classe: 'marca__fundo', x: 30, y: 68, width: 68, height: 10 }));
}

const nomeDaMarca = () => h('span', { classe: 'veio-nome' }, 'Perpetual', h('b', null, 'Miner'));
const sobre = (texto, ...resto) => h('p', { classe: 'sobre' }, texto, resto);
const selo = (texto, tipo) => h('span', { classe: `veio-selo veio-selo--${tipo}` }, texto);
const medidor = (parte, todo) => h('div', { classe: 'veio-medidor' }, h('i', { estilo: { width: `${Math.round(parte / todo * 100)}%` } }));
const plural = (n, um, varios) => `${numeroBr(n)} ${n === 1 ? um : varios}`;

function botao(variante, rotulo, aoClicar, desenho) {
  return h('button', { classe: `veio-botao veio-botao--${variante}`, type: 'button', aoClicar }, desenho && icone(desenho), rotulo);
}

function botaoDeIcone(desenho, rotulo, aoClicar) {
  return h('button', { classe: 'veio-botao-icone', type: 'button', 'aria-label': rotulo, title: rotulo, aoClicar }, icone(desenho));
}

function tintaDe(c) {
  const estilo = getComputedStyle(document.documentElement);
  return { c, cor: (nome) => estilo.getPropertyValue(nome).trim() };
}

function pintarTela(canvas, [largura, altura], pintar) {
  const naTela = canvas.clientWidth || largura;
  const escala = Math.min(3, window.devicePixelRatio || 1) * naTela / largura;
  canvas.width = Math.round(largura * escala);
  canvas.height = Math.round(altura * escala);
  const c = canvas.getContext('2d');
  c.setTransform(escala, 0, 0, escala, 0, 0);
  pintar(tintaDe(c));
}

function prepararFontes() {
  if (!document.fonts) return Promise.resolve(null);
  const letras = [ui(800, 40), ui(600, 40), mono(700, 40), mono(500, 40)];
  const pedidos = letras.flatMap((letra) => [document.fonts.load(letra, 'Aa1'), document.fonts.load(letra, 'Яя')]);
  return Promise.all(pedidos).catch(() => null);
}

const Entrega = {
  salvar(blob, nome) {
    const ligacao = h('a', { href: URL.createObjectURL(blob), download: nome, hidden: true });
    document.body.append(ligacao);
    ligacao.click();
    ligacao.remove();
    return Promise.resolve();
  },
};
