'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const { DocumentoFalso } = require('./dom-falso');

const RAIZ = path.join(__dirname, '..');
const ARQUIVOS_DE_VERDADE = ['lib/voz/catalogo.js', 'lib/voz/catalogo-configuracoes.js', 'lib/voz/catalogo-anki.js', 'lib/voz/catalogo-boas-vindas.js', 'lib/voz/catalogo-envio.js', 'lib/voz/texto.js', 'veio/componentes.js', 'lib/idioma.js', 'lib/contexto.js'];
const ESTADO_PUBLICADO = 'pm_auto_miner_state_view';
const CHAVES_DO_VOCABULARIO = { en: 'pm_vocab_en', ru: 'pm_vocab_ru' };

const PAGINA = [
  ['button', 'abrir-painel'], ['button', 'lembrete'], ['span', 'lembrete-anel', 'lembrete'], ['b', 'lembrete-titulo', 'lembrete'],
  ['span', 'lembrete-corpo', 'lembrete'], ['span', 'lembrete-continuar', 'lembrete'], ['span', 'titulo-automatica-texto'],
  ['span', 'automatica-por-dia'], ['div', 'azulejos'], ['p', 'ultima-legenda'], ['p', 'selo-vocabulario'], ['span', 'selo-vocabulario-texto', 'selo-vocabulario'],
  ['form', 'mineracao-rapida'], ['textarea', 'frase-rapida', 'mineracao-rapida'], ['button', 'minerar-rapida', 'mineracao-rapida'],
  ['div', 'erro-rapida'], ['span', 'titulo-ultimas-texto'], ['button', 'ver-todas'], ['div', 'ultimas'], ['footer', 'rodape'],
];

const deixarAndar = () => new Promise(resolver => setImmediate(resolver));

function montarPagina(documento) {
  for (const [tag, id, pai] of PAGINA) {
    const no = documento.createElement(tag);
    no.id = id;
    (pai ? documento.getElementById(pai) : documento.body).append(no);
  }
  documento.getElementById('selo-vocabulario').hidden = true;
}

class PopupDeTeste {
  constructor({ leituras = null, situacao = 'ligada', mineracao = null } = {}) {
    this.mineracao = mineracao;
    this.documento = new DocumentoFalso();
    montarPagina(this.documento);
    this.leituras = leituras;
    this.situacao = situacao;
    this.chamadasDoAbrirOAnki = [];
    this.mineradas = [];
    this.leiturasPedidas = 0;
    this.ouvintes = {};
    this.contexto = vm.createContext({ document: this.documento, chrome: this.chrome(), console, setTimeout, clearTimeout, Intl, Date });
    this.contexto.globalThis = this.contexto;
    for (const arquivo of ARQUIVOS_DE_VERDADE) this.rodar(arquivo);
    Object.assign(this.contexto.PerpetualMiner, this.portas());
    this.rodar('popup/popup.js');
  }

  rodar(arquivo) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, arquivo), 'utf8'), this.contexto, { filename: arquivo });
  }

  chrome() {
    return {
      storage: {
        local: { get: (padrao, devolver) => (devolver ? void (this.ouvintes.frases = devolver) : Promise.resolve(padrao)) },
        onChanged: { addListener: ouvinte => { this.ouvintes.storage = ouvinte; } },
      },
      runtime: { getURL: caminho => `chrome-extension://pm/${caminho}` },
    };
  }

  portas() {
    const popup = this;
    return {
      Atalhos: { ATALHOS_PADRAO: { legenda: 'Alt+S' }, acompanharAtalhos: ouvinte => { popup.ouvintes.atalhos = ouvinte; }, rotuloDoAtalho: atalho => atalho },
      Configuracao: { acompanhar() {} },
      ConexaoAnki: {
        SITUACAO: { LIGADA: 'ligada', DESLIGADA: 'desligada' },
        situacao: () => popup.situacao,
        acompanhar: ouvinte => { popup.ouvintes.conexao = ouvinte; },
        iniciar() {},
      },
      AbrirOAnki: { montarSeJaConectou: (no, classes) => popup.chamadasDoAbrirOAnki.push([popup.nomeDoLugar(no), classes]) },
      MineracaoAutomatica: popup.mineracao || {
        lerEstado: () => new Promise(() => {}),
        salvarAjustes: () => new Promise(() => {}),
        ligarCampoDoLimite() {},
      },
      MineracaoDoDia: { CHAVES: { estadoPublicado: ESTADO_PUBLICADO, ultimoEvento: 'pm_ultimo_evento' }, ultimaLegendaRaraParaOIniciante: () => false },
      AjustesDeEnvio: { CHAVE: 'pm_ajustes_de_envio', ler: () => Promise.resolve({ en: {}, ru: {} }) },
      VocabularioDaMineracao: {
        CHAVES: CHAVES_DO_VOCABULARIO,
        lerLeituras: () => {
          popup.leiturasPedidas++;
          return popup.leituras ? Promise.resolve(popup.leituras) : Promise.reject(new Error('sem leitura'));
        },
      },
      minerarFraseManual: texto => { popup.mineradas.push(texto); return Promise.resolve(null); },
    };
  }

  nomeDoLugar(no) {
    if (!no) return null;
    if (no.id) return no.id;
    return `espera-${no.closest('.popup-azulejo').dataset.idioma}`;
  }

  abrir() {
    this.documento.disparar('DOMContentLoaded');
    return this;
  }

  porId(id) {
    return this.documento.getElementById(id);
  }

  publicar(estado) {
    this.ouvintes.storage({ [ESTADO_PUBLICADO]: { newValue: estado } }, 'local');
  }

  trocarAsFrases(frases) {
    this.ouvintes.storage({ frases: { newValue: frases } }, 'local');
  }

  async mudarAConexao(situacao) {
    await deixarAndar();
    this.situacao = situacao;
    this.chamadasDoAbrirOAnki = [];
    this.ouvintes.conexao(situacao);
  }

  azulejo(chave) {
    return this.documento.querySelector(`.popup-azulejo[data-idioma="${chave}"]`);
  }

  focar(chave, seletor) {
    this.azulejo(chave).querySelector(seletor).focus();
  }

  diaEHora(quando) {
    return this.contexto.PerpetualMiner.Contexto.diaEHora(quando);
  }

  textoDaVoz(id, valores) {
    return this.contexto.PerpetualMiner.textoDaVoz(id, valores);
  }
}

function estado(ajustes, contagens = {}) {
  const settings = {};
  const daily = {};
  for (const [chave, [enabled, dailyLimit]] of Object.entries(ajustes)) settings[chave] = { enabled, dailyLimit };
  for (const [chave, count] of Object.entries(contagens)) daily[chave] = { count };
  return { settings, daily };
}

function retratoDoVocabulario(popup) {
  const selo = popup.porId('selo-vocabulario');
  const espera = chave => popup.azulejo(chave).querySelector('.popup-azulejo__espera').hidden;
  return {
    selo: selo.hidden ? null : popup.porId('selo-vocabulario-texto').textContent,
    esperando: ['en', 'ru'].filter(chave => !espera(chave)),
    abrirOAnki: popup.chamadasDoAbrirOAnki,
  };
}

function mineracaoPedida() {
  const pedidos = [];
  const mineracao = {
    lerEstado: () => new Promise((ok, falha) => pedidos.push({ tipo: 'ler', ok, falha })),
    salvarAjustes: mudanca => new Promise((ok, falha) => pedidos.push({ tipo: 'salvar', mudanca, ok, falha })),
    ligarCampoDoLimite() {},
  };
  return { pedidos, mineracao };
}

const contadorDe = (popup, chave) => popup.azulejo(chave).querySelector('.popup-azulejo__contador b').textContent;

async function provarALeituraVelha() {
  const { pedidos, mineracao } = mineracaoPedida();
  const popup = new PopupDeTeste({ mineracao }).abrir();
  popup.publicar(estado({ en: [true, 20], ru: [true, 10] }, { en: 7 }));
  pedidos[0].ok(estado({ en: [true, 20], ru: [true, 10] }, { en: 5 }));
  await deixarAndar();
  assert.strictEqual(contadorDe(popup, 'en'), '7', 'a leitura velha não pode apagar o estado publicado');
}

async function provarARevertidaDaGravacao() {
  const { pedidos, mineracao } = mineracaoPedida();
  const popup = new PopupDeTeste({ mineracao }).abrir();
  pedidos[0].ok(estado({ en: [false, 20], ru: [true, 10] }));
  await deixarAndar();
  const caixa = popup.azulejo('en').querySelector('input[type="checkbox"]');
  caixa.checked = true;
  caixa.disparar('change');
  assert.strictEqual(pedidos[1].tipo, 'salvar');
  pedidos[1].falha(new Error('fora'));
  await deixarAndar();
  assert.strictEqual(popup.azulejo('en').querySelector('input[type="checkbox"]').checked, false, 'a falha desfaz o interruptor');
  assert.ok(popup.porId('azulejos').querySelector('.popup-azulejos__falha'), 'a falha aparece');
}

async function provarARespostaDaGravacaoQueChegaDepoisDoEstadoNovo() {
  const { pedidos, mineracao } = mineracaoPedida();
  const popup = new PopupDeTeste({ mineracao }).abrir();
  pedidos[0].ok(estado({ en: [false, 20], ru: [true, 10] }, { en: 5 }));
  await deixarAndar();
  const caixa = popup.azulejo('en').querySelector('input[type="checkbox"]');
  caixa.checked = true;
  caixa.disparar('change');
  popup.publicar(estado({ en: [true, 20], ru: [true, 10] }, { en: 6 }));
  popup.publicar(estado({ en: [true, 20], ru: [true, 10] }, { en: 7 }));
  pedidos[1].ok(estado({ en: [true, 20], ru: [true, 10] }, { en: 6 }));
  await deixarAndar();
  assert.strictEqual(contadorDe(popup, 'en'), '7', 'a resposta da gravação, mais velha, não pode voltar a contagem');
}

async function provarARespostaDaGravacaoSemPublicacaoNoMeio() {
  const { pedidos, mineracao } = mineracaoPedida();
  const popup = new PopupDeTeste({ mineracao }).abrir();
  pedidos[0].ok(estado({ en: [false, 20], ru: [true, 10] }, { en: 5 }));
  await deixarAndar();
  const caixa = popup.azulejo('en').querySelector('input[type="checkbox"]');
  caixa.checked = true;
  caixa.disparar('change');
  pedidos[1].ok(estado({ en: [true, 20], ru: [true, 10] }, { en: 8 }));
  await deixarAndar();
  assert.strictEqual(contadorDe(popup, 'en'), '8', 'sem estado publicado no meio, a resposta da gravação aparece');
}

async function main() {
  await provarALeituraVelha();
  await provarARevertidaDaGravacao();
  await provarARespostaDaGravacaoQueChegaDepoisDoEstadoNovo();
  await provarARespostaDaGravacaoSemPublicacaoNoMeio();
  console.log('corrida da mineração automática passed');
}

main().catch(erro => { console.error(erro); process.exit(1); });
