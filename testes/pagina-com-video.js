'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..');
const NAO_RODAM_AQUI = ['lib/atalhos.js', 'veio/componentes.js', 'veio/pergunta-do-idioma.js', 'veio/caixinha-de-relato.js', 'overlay/geometria-do-texto.js', 'overlay/overlay.js'];
const INICIO = 1_000_000;

const scriptsDeConteudo = () => JSON.parse(fs.readFileSync(path.join(RAIZ, 'manifest.json'), 'utf8')).content_scripts[0].js;
const plano = valor => JSON.parse(JSON.stringify(valor));

function videoDaPagina(pagina) {
  return {
    get paused() { return !pagina.tocando; },
    ended: false,
    pause: () => undefined,
    play: async () => undefined,
    get textTracks() { return pagina.faixas; },
    parentElement: { querySelectorAll: () => pagina.elementos },
    closest: () => null,
    getBoundingClientRect: () => ({ width: 640, height: 360, top: 0, left: 0, bottom: 360, right: 640 }),
  };
}

function documentoDaPagina(pagina) {
  const video = videoDaPagina(pagina);
  return {
    title: '',
    querySelectorAll: seletor => pagina.porSeletor[seletor] || (seletor === 'video' ? [video] : seletor === '.ytp-caption-segment' ? pagina.segmentos : seletor === 'span, div' ? pagina.elementos : seletor === '.caption-text' ? pagina.legendas : []),
    querySelector: seletor => (seletor === 'video' ? video : null),
    addEventListener: (tipo, ouvinte) => pagina.escutas.push({ tipo, ouvinte }),
    createRange: () => ({ setStartBefore: () => undefined, setEndAfter: () => undefined }),
  };
}

function chromeDaPagina(pagina, { estado, aoMandar }) {
  return {
    storage: { local: { get: async () => ({}), set: async () => undefined } },
    runtime: {
      id: 'extensao',
      lastError: undefined,
      sendMessage: (mensagem, aoResponder) => {
        pagina.mensagens.push(plano(mensagem));
        if (mensagem.type === 'MINERACAO_AUTOMATICA_GET_STATE') aoResponder?.({ state: estado });
        else aoResponder?.(aoMandar(mensagem));
      },
      onMessage: { addListener: ouvinte => pagina.ouvintes.push(ouvinte) },
    },
  };
}

function overlayDaPagina(pagina, { haBotao, falhaNaTela }) {
  return {
    aoClicar: minerar => { pagina.aoClicar = minerar; },
    ehOHost: () => false,
    aoReportar: reportar => { pagina.reportar = reportar; },
    relatando: () => false,
    abrirCaixinha: ({ aoEnviar }) => aoEnviar('', []),
    definirRotulo: () => undefined,
    mostrarBotao: () => undefined,
    mostrarSemSuporte: () => undefined,
    temBotao: () => haBotao,
    mostrandoFalha: () => falhaNaTela,
    mostrar: aviso => pagina.avisos.push(plano(aviso)),
    mostrarContador: contagem => pagina.contadores.push(plano(contagem)),
  };
}

const ATALHOS_DA_PAGINA = {
  ACOES: { LEGENDA: 'legenda', SELECAO: 'selecao', REPORTAR: 'reportar' },
  ATALHOS_PADRAO: { legenda: 'legenda', selecao: 'selecao', reportar: 'reportar' },
  acompanharAtalhos: () => undefined,
  ouvirOAtalho: () => undefined,
  rotuloDoAtalho: () => '',
  correspondeAoAtalho: (atalho, evento) => evento.atalho === atalho,
  digitandoNumCampo: () => false,
  guardarSolturaDoBotao: () => undefined,
};

function contextoDaPagina(pagina, hostname, portas) {
  const janela = { location: { hostname, href: `https://${hostname}/watch?v=1` }, getSelection: () => pagina.selecao, getComputedStyle: () => ({}), innerHeight: 800, innerWidth: 1200, frames: [] };
  janela.top = janela;
  class RelogioDaPagina extends Date { static now() { return pagina.agora; } }
  const contexto = {
    console: { ...console, debug: () => undefined },
    document: documentoDaPagina(pagina), window: janela, navigator: {}, chrome: chromeDaPagina(pagina, portas), Date: RelogioDaPagina,
    setTimeout, clearTimeout,
    setInterval: (funcao, ms) => pagina.intervalos.push({ funcao, ms }),
    PerpetualMiner: { Atalhos: ATALHOS_DA_PAGINA, CaixinhaDeRelato: { textosDaVoz: () => ({}) }, Overlay: overlayDaPagina(pagina, portas) },
  };
  contexto.globalThis = contexto;
  vm.createContext(contexto);
  for (const arquivo of scriptsDeConteudo().filter(a => !NAO_RODAM_AQUI.includes(a))) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, arquivo), 'utf8'), contexto, { filename: arquivo });
  }
  return contexto;
}

const CAIXA_EMBAIXO = { width: 300, height: 30, top: 300, bottom: 330, left: 200, right: 500 };
const elementoComTexto = texto => ({ innerText: texto, isConnected: true, localName: 'span', classList: [], getAttributeNames: () => [], children: [], closest: () => null, checkVisibility: () => true, getClientRects: () => [CAIXA_EMBAIXO], getBoundingClientRect: () => CAIXA_EMBAIXO });

function montarPagina({ hostname = 'www.youtube.com', estado = null, aoMandar = () => undefined, haBotao = true, falhaNaTela = false } = {}) {
  const pagina = { segmentos: [], elementos: [], legendas: [], porSeletor: {}, tocando: true, agora: INICIO, mensagens: [], avisos: [], contadores: [], intervalos: [], ouvintes: [], escutas: [], selecao: null };
  const contexto = contextoDaPagina(pagina, hostname, { estado, aoMandar, haBotao, falhaNaTela });
  const rodar = ms => pagina.intervalos.filter(i => i.ms === ms).forEach(i => i.funcao());
  return {
    ...pagina,
    pagina,
    voz: (id, dados) => contexto.PerpetualMiner.textoDaVoz(id, dados),
    legenda: (...textos) => { pagina.segmentos = textos.map(elementoComTexto); },
    textosEmbaixoDoVideo: (...textos) => { pagina.elementos = textos.map(elementoComTexto); },
    legendasNaPagina: (...textos) => { pagina.legendas = textos.map(elementoComTexto); },
    noSeletor: (seletor, ...textos) => { pagina.porSeletor[seletor] = textos.map(texto => ({ ...elementoComTexto(texto), querySelector: () => null })); },
    olhar: depoisDe => { pagina.agora = INICIO + depoisDe; rodar(700); },
    selo: () => rodar(1000),
    mudarEstado: novo => pagina.ouvintes.forEach(ouvinte => ouvinte({ type: contexto.PerpetualMiner.MineracaoDoDia.MENSAGEM_ESTADO_MUDOU, state: novo })),
    irPara: href => { contexto.window.location.href = href; },
    clicar: () => pagina.aoClicar({ isTrusted: true }),
    apertarOAtalhoDaSelecao: texto => {
      const faixa = { toString: () => texto };
      pagina.selecao = { ...faixa, rangeCount: 1, getRangeAt: () => ({ cloneRange: () => faixa }) };
      const tecla = { atalho: 'selecao', isTrusted: true, preventDefault: () => undefined };
      pagina.escutas.filter(({ tipo }) => tipo === 'keydown').forEach(({ ouvinte }) => ouvinte(tecla));
    },
    relatar: async () => {
      await pagina.reportar({ por: 'lugar-fixo' });
      for (let volta = 0; volta < 10; volta += 1) await new Promise(setImmediate);
      return pagina.mensagens.filter(m => m.type === 'RELATAR_DO_VIDEO').at(-1);
    },
    mineradas: () => pagina.mensagens.filter(m => m.type === 'MINERAR'),
    candidatas: () => pagina.mensagens.filter(m => m.type === 'MINERACAO_AUTOMATICA_CANDIDATE'),
  };
}

module.exports = { montarPagina };
