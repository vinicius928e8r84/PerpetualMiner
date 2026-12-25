'use strict';

const assert = require('assert');
const { prepararAPagina } = require('./painel_de_mentira.js');
const { desenho } = require('./apoio-do-desenho.js');

const { documento, raiz } = prepararAPagina();

const mundo = { guardado: {}, gravacoes: [], aoMudarOArmazenamento: [], atrasarALeitura: false, leituras: [] };
globalThis.chrome = {
  storage: {
    local: {
      get: (padroes, responder) => {
        const ler = () => responder({ ...padroes, ...mundo.guardado });
        if (mundo.atrasarALeitura) mundo.leituras.push(ler);
        else ler();
      },
      set: async valores => { mundo.gravacoes.push(valores); Object.assign(mundo.guardado, valores); },
    },
    onChanged: { addListener: ouvinte => mundo.aoMudarOArmazenamento.push(ouvinte) },
  },
};

const daJanela = [];
const mesmoOuvinte = (a, tipo, funcao, captura) => a.tipo === tipo && a.funcao === funcao && a.captura === Boolean(captura);
globalThis.window = {
  addEventListener: (tipo, funcao, captura) => {
    if (!daJanela.some(o => mesmoOuvinte(o, tipo, funcao, captura))) daJanela.push({ tipo, funcao, captura: Boolean(captura) });
  },
  removeEventListener: (tipo, funcao, captura) => {
    const indice = daJanela.findIndex(o => mesmoOuvinte(o, tipo, funcao, captura));
    if (indice >= 0) daJanela.splice(indice, 1);
  },
};
const observadores = [];
globalThis.MutationObserver = class {
  constructor(aoMudar) { this.aoMudar = aoMudar; }
  observe(alvo, opcoes) { observadores.push({ alvo, opcoes, aoMudar: this.aoMudar }); }
};

require('../lib/atalhos.js');
require('../painel/painel-atalhos.js');
const { textoDaVoz, Atalhos } = raiz;

const elementoFalso = Object.getPrototypeOf(documento.createElement('div'));
const { querySelector } = elementoFalso;
elementoFalso.querySelector = function comoNoNavegador(seletor) {
  if (!seletor) throw new SyntaxError('seletor vazio');
  return querySelector.call(this, seletor);
};

const ouvintesDe = tipo => daJanela.filter(o => o.tipo === tipo);

function eventoDe(dados) {
  return {
    altKey: false, ctrlKey: false, shiftKey: false, metaKey: false, impedido: false, parado: false,
    preventDefault() { this.impedido = true; },
    stopImmediatePropagation() { this.parado = true; },
    ...dados,
  };
}

function naJanela(dados) {
  const evento = eventoDe(dados);
  for (const { funcao } of ouvintesDe(dados.type)) funcao(evento);
  return evento;
}

const tecla = (letra, modificadores = { altKey: true }) => naJanela({ type: 'keydown', key: letra.toLowerCase(), code: `Key${letra}`, ...modificadores });
const esc = (modificadores = {}) => naJanela({ type: 'keydown', key: 'Escape', code: 'Escape', ...modificadores });
const botaoDoMouse = (button, modificadores = {}) => naJanela({ type: 'mousedown', button, ...modificadores });

function soltar(button, type = 'mouseup') {
  const evento = eventoDe({ type, button });
  for (const { funcao } of documento.ouvintes.filter(o => o.tipo === type)) funcao(evento);
  return [evento.impedido, evento.parado];
}

const PADRAO_S = Atalhos.ATALHOS_PADRAO.legenda;
const teclado = (letra, rotulo = `Alt+${letra}`) => ({ type: 'keyboard', button: null, code: `Key${letra}`, altKey: true, ctrlKey: false, shiftKey: false, label: rotulo });

function montar({ guardado = {}, comReportar, comLugar = false, atrasar = false } = {}) {
  Object.assign(mundo, { guardado: { ...guardado }, gravacoes: [], aoMudarOArmazenamento: [], atrasarALeitura: atrasar, leituras: [] });
  daJanela.length = 0;
  observadores.length = 0;
  documento.body.replaceChildren();
  const corpo = documento.createElement('div');
  corpo.id = 'cfg-atalhos-corpo';
  const lugar = documento.createElement('section');
  documento.body.append(lugar, corpo);
  raiz.GravadorDeAtalhos.montar(corpo, { prefixo: 'x', ...(comReportar !== undefined && { comReportar }), ...(comLugar && { lugar }) });
  const linhas = () => corpo.querySelectorAll('.cfg-atalho').filter(no => no.getAttribute('role') === 'group');
  const da = indice => {
    const linha = linhas()[indice];
    const [antigo] = linha.querySelectorAll('.cfg-atalho__texto .cfg-nota').slice(1);
    return {
      botao: linha.querySelector('button'),
      tecla: linha.querySelector('.cfg-atalho__tecla'),
      anuncio: linha.querySelector('.cfg-atalho__anuncio'),
      aviso: linha.querySelector('.cfg-atalho__aviso'),
      antigo,
    };
  };
  const restaurar = () => corpo.querySelector('.cfg-atalho--restaurar');
  return { corpo, lugar, linhas, legenda: () => da(0), reportar: () => da(1), restaurar };
}

const clicar = botao => botao.disparar('click');
const vista = linha => ({
  tecla: linha.tecla.textContent, botao: linha.botao.textContent, desligado: Boolean(linha.botao.disabled),
  cancelar: linha.botao.classList.contains('cfg-atalho__cancelar'), anuncio: linha.anuncio.textContent,
  aviso: linha.aviso.hidden ? null : linha.aviso.textContent,
});
const parada = (rotulo, extra = {}) => ({ tecla: rotulo, botao: textoDaVoz('CFG-12.gravar'), desligado: false, cancelar: false, anuncio: '', aviso: null, ...extra });
const gravando = (extra = {}) => ({ tecla: textoDaVoz('CFG-13'), botao: textoDaVoz('CFG-12.cancelar'), desligado: false, cancelar: true, anuncio: textoDaVoz('CFG-13'), aviso: null, ...extra });

function linhaDesenhada(acao, parte, rotulo) {
  return [
    `  div.cfg-atalho @aria-labelledby=x-atalho-${acao}-nome @role=group`,
    '    div.cfg-atalho__texto',
    `      b#x-atalho-${acao}-nome.cfg-atalho__nome`,
    `        "${textoDaVoz(`CFG-11.${parte}`)}"`,
    '      span.cfg-nota',
    `        "${textoDaVoz(`CFG-34.${parte}`)}"`,
    ...(acao === 'legenda' ? ['      span.cfg-nota hidden'] : []),
    '    div.cfg-acoes',
    '      span.cfg-atalho__tecla',
    '        kbd.veio-kbd',
    `          "${rotulo}"`,
    `      button.veio-botao.veio-botao--contorno type=button @aria-describedby=x-atalho-${acao}-nome`,
    `        "${textoDaVoz('CFG-12.gravar')}"`,
    '    span.cfg-atalho__anuncio @role=status',
    '    p.cfg-atalho__aviso hidden @role=alert',
  ];
}

function restaurarDesenhado(voz) {
  return [
    '  div.cfg-atalho.cfg-atalho--restaurar hidden',
    '    span.cfg-nota',
    `      "${textoDaVoz(voz)}"`,
    '    button.veio-botao.veio-botao--fantasma type=button',
    `      "${textoDaVoz('CFG-21')}"`,
  ];
}

function desenhaSoALegendaPorPadrao() {
  const { corpo } = montar();
  assert.deepStrictEqual(desenho(corpo).slice(1), [...linhaDesenhada('legenda', 'minerar', 'Alt+S'), ...restaurarDesenhado('CFG-22.minerar')]);
}

function asConfiguracoesGanhamAsDuasLinhas() {
  montar();
  documento.body.replaceChildren();
  daJanela.length = 0;
  const corpo = documento.createElement('div');
  corpo.id = 'cfg-atalhos-corpo';
  documento.body.append(corpo);
  documento.disparar('DOMContentLoaded');
  const desenhado = desenho(corpo).slice(1).map(linha => linha.replace(/cfg-atalho-(\w+)-nome/g, 'x-atalho-$1-nome'));
  assert.deepStrictEqual(desenhado, [
    ...linhaDesenhada('legenda', 'minerar', 'Alt+S'), ...linhaDesenhada('reportar', 'reportar', 'Alt+R'),
    ...restaurarDesenhado('CFG-22.comReportar'),
  ]);
}

function antesDaLeituraMostraOPadrao() {
  const tela = montar({ comReportar: true, atrasar: true });
  clicar(tela.legenda().botao);
  assert.deepStrictEqual(vista(tela.reportar()), parada('Alt+R', { desligado: true }));
}

function semAtalhoGravadoDizQueNaoHa() {
  const tela = montar({ guardado: { pm_atalho_legenda: null } });
  assert.strictEqual(tela.legenda().tecla.textContent, textoDaVoz('CFG-12.semAtalho'));
}

function gravarMostraOEstadoEGuardaAsSolturas() {
  const tela = montar({ comReportar: true });
  clicar(tela.legenda().botao);
  assert.deepStrictEqual(vista(tela.legenda()), gravando());
  assert.deepStrictEqual(vista(tela.reportar()), parada('Alt+R', { desligado: true }));
  assert.deepStrictEqual(desenho(tela.legenda().tecla).slice(1), ['  span.cfg-gravando @aria-hidden=true', `    "${textoDaVoz('CFG-13')}"`]);
  assert.strictEqual(tela.restaurar().querySelector('button').disabled, true);
  assert.deepStrictEqual([ouvintesDe('keydown').map(o => o.captura), ouvintesDe('mousedown').map(o => o.captura)], [[true], [true]]);
  assert.deepStrictEqual(soltar(3), [true, true]);

  clicar(tela.legenda().botao);
  assert.deepStrictEqual(vista(tela.legenda()), parada('Alt+S'));
  assert.deepStrictEqual(vista(tela.reportar()), parada('Alt+R'));
  assert.strictEqual(tela.restaurar().querySelector('button').disabled, false);
  assert.deepStrictEqual([ouvintesDe('keydown'), ouvintesDe('mousedown')], [[], []]);
  assert.deepStrictEqual(soltar(3), [false, false]);
}

function oEscSozinhoCancelaEDevolveOFoco() {
  const tela = montar();
  clicar(tela.legenda().botao);
  const evento = esc();
  assert.deepStrictEqual([evento.impedido, evento.parado], [true, true]);
  assert.deepStrictEqual(vista(tela.legenda()), parada('Alt+S'));
  assert.ok(documento.activeElement === tela.legenda().botao);
  assert.deepStrictEqual(mundo.gravacoes, []);
}

function oEscComModificadorEUmAtalho() {
  for (const modificador of ['altKey', 'ctrlKey', 'shiftKey']) {
    const tela = montar();
    clicar(tela.legenda().botao);
    esc({ [modificador]: true });
    assert.strictEqual(mundo.gravacoes[0].pm_atalho_legenda.code, 'Escape', modificador);
  }
  const tela = montar();
  clicar(tela.legenda().botao);
  const comMeta = esc({ metaKey: true });
  assert.strictEqual(comMeta.impedido, false);
  assert.deepStrictEqual(vista(tela.legenda()), gravando());
}

function teclaSemModificadorPassaDireto() {
  const tela = montar();
  clicar(tela.legenda().botao);
  const evento = tecla('K', {});
  assert.deepStrictEqual([evento.impedido, evento.parado], [false, false]);
  assert.deepStrictEqual(vista(tela.legenda()), gravando());
}

function gravaATeclaNovaPiscaEDevolveOFoco() {
  const tela = montar();
  clicar(tela.legenda().botao);
  const evento = tecla('K');
  assert.deepStrictEqual([evento.impedido, evento.parado], [true, true]);
  assert.deepStrictEqual(mundo.gravacoes, [{ pm_atalho_legenda: teclado('K') }]);
  assert.deepStrictEqual(vista(tela.legenda()), parada('Alt+K'));
  assert.strictEqual(tela.legenda().tecla.querySelector('kbd').className, 'veio-kbd cfg-atalho__tecla--nova');
  assert.ok(documento.activeElement === tela.legenda().botao);
  assert.strictEqual(tela.restaurar().hidden, false);
  assert.deepStrictEqual(soltar(3), [false, false]);
}

function oBotaoDoMouseGravadoNaoAgeAoSoltar() {
  const tela = montar();
  clicar(tela.legenda().botao);
  botaoDoMouse(4);
  assert.strictEqual(mundo.gravacoes[0].pm_atalho_legenda.button, 4);
  assert.deepStrictEqual(soltar(3), [false, false]);
  assert.deepStrictEqual(soltar(4), [true, true]);
  assert.deepStrictEqual(soltar(4, 'auxclick'), [true, true]);
  assert.deepStrictEqual(soltar(4), [false, false]);
}

function gravarUmaTeclaNaoEsqueceOBotaoAindaApertado() {
  const tela = montar({ comReportar: true });
  clicar(tela.legenda().botao);
  botaoDoMouse(4);
  clicar(tela.reportar().botao);
  tecla('K');
  assert.deepStrictEqual(soltar(4, 'auxclick'), [true, true]);
}

function oAtalhoDeOutraAcaoERecusadoEContinuaGravando() {
  const tela = montar({ comReportar: true });
  clicar(tela.legenda().botao);
  const evento = tecla('R');
  assert.deepStrictEqual([evento.impedido, evento.parado], [true, true]);
  const recusa = textoDaVoz('CFG-19', { acao: textoDaVoz('CFG-11.reportar') });
  assert.deepStrictEqual(vista(tela.legenda()), gravando({ aviso: recusa }));
  assert.deepStrictEqual(vista(tela.reportar()), parada('Alt+R', { desligado: true }));
  assert.deepStrictEqual(mundo.gravacoes, []);

  clicar(tela.legenda().botao);
  assert.deepStrictEqual(vista(tela.legenda()), parada('Alt+S'));

  clicar(tela.legenda().botao);
  tecla('R');
  clicar(tela.legenda().botao);
  clicar(tela.legenda().botao);
  assert.deepStrictEqual(vista(tela.legenda()), gravando(), 'recomeçar apaga a recusa');

  clicar(tela.legenda().botao);
  clicar(tela.reportar().botao);
  tecla('S');
  assert.strictEqual(tela.reportar().aviso.textContent, textoDaVoz('CFG-19', { acao: textoDaVoz('CFG-11.minerar') }));
}

function avisaQuandoOReportarDivideOAtalhoComMinerar() {
  const tela = montar({ comReportar: true, guardado: { pm_atalho_reportar: PADRAO_S } });
  assert.strictEqual(vista(tela.reportar()).aviso, textoDaVoz('CFG-47', { acao: textoDaVoz('CFG-11.minerar') }));
  assert.strictEqual(vista(tela.legenda()).aviso, null);
  const comSelecao = montar({ comReportar: true, guardado: { pm_atalho: teclado('J'), pm_atalho_reportar: teclado('J') } });
  assert.strictEqual(vista(comSelecao.reportar()).aviso, textoDaVoz('CFG-47', { acao: textoDaVoz('CFG-11.minerar') }));
}

function oAtalhoAntigoDeSelecaoApareceNaLinhaDeMinerar() {
  const tela = montar({ guardado: { pm_atalho: teclado('J') } });
  assert.strictEqual(tela.legenda().antigo.hidden, false);
  assert.strictEqual(tela.legenda().antigo.textContent, textoDaVoz('CFG-34.minerarAntigo', { atalho: 'Alt+J' }));
  const igual = montar({ guardado: { pm_atalho: PADRAO_S } });
  assert.strictEqual(igual.legenda().antigo.hidden, true);
  assert.strictEqual(igual.legenda().antigo.textContent, '');
}

function restaurarVoltaAoPadraoEDevolveOFocoAPrimeiraLinha() {
  const tela = montar({ comReportar: true, guardado: { pm_atalho_legenda: teclado('K'), pm_atalho_reportar: teclado('L'), pm_atalho: teclado('J') } });
  assert.strictEqual(tela.restaurar().hidden, false);
  clicar(tela.restaurar().querySelector('button'));
  assert.deepStrictEqual(mundo.gravacoes, [{ pm_atalho_legenda: PADRAO_S, pm_atalho: null, pm_atalho_reportar: Atalhos.ATALHOS_PADRAO.reportar }]);
  assert.deepStrictEqual([vista(tela.legenda()).tecla, vista(tela.reportar()).tecla], ['Alt+S', 'Alt+R']);
  assert.strictEqual(tela.legenda().antigo.hidden, true);
  assert.strictEqual(tela.restaurar().hidden, true);
  assert.ok(documento.activeElement === tela.legenda().botao);
}

function soComMinerarORestaurarDeixaOReportarEmPaz() {
  const tela = montar({ guardado: { pm_atalho_reportar: teclado('L') } });
  assert.strictEqual(tela.restaurar().hidden, true);
  const mexido = montar({ guardado: { pm_atalho_legenda: teclado('K'), pm_atalho_reportar: teclado('L') } });
  clicar(mexido.restaurar().querySelector('button'));
  assert.deepStrictEqual(mundo.gravacoes, [{ pm_atalho_legenda: PADRAO_S, pm_atalho: null }]);
}

function mudarDeTelaCancelaAGravacao() {
  const tela = montar();
  clicar(tela.legenda().botao);
  naJanela({ type: 'hashchange' });
  assert.deepStrictEqual(vista(tela.legenda()), parada('Alt+S'));

  clicar(tela.legenda().botao);
  tecla('K');
  const kbd = tela.legenda().tecla.querySelector('kbd');
  naJanela({ type: 'hashchange' });
  assert.ok(tela.legenda().tecla.querySelector('kbd') === kbd, 'sem gravação, mudar de tela não redesenha');
}

function esconderOLugarCancelaAGravacao() {
  for (const comLugar of [false, true]) {
    const tela = montar({ comLugar });
    const [observador] = observadores;
    assert.ok(observador.alvo === (comLugar ? tela.lugar : tela.corpo));
    assert.deepStrictEqual(observador.opcoes, { attributes: true, attributeFilter: ['hidden'] });
    clicar(tela.legenda().botao);
    observador.alvo.hidden = false;
    observador.aoMudar();
    assert.deepStrictEqual(vista(tela.legenda()), gravando());
    observador.alvo.hidden = true;
    observador.aoMudar();
    assert.deepStrictEqual(vista(tela.legenda()), parada('Alt+S'));
  }
}

function oAtalhoMudadoEmOutroLugarRedesenha() {
  const tela = montar();
  mundo.guardado.pm_atalho_legenda = teclado('K');
  for (const ouvinte of mundo.aoMudarOArmazenamento) ouvinte({ pm_atalho_legenda: {} }, 'local');
  assert.strictEqual(tela.legenda().tecla.textContent, 'Alt+K');
}

desenhaSoALegendaPorPadrao();
asConfiguracoesGanhamAsDuasLinhas();
antesDaLeituraMostraOPadrao();
semAtalhoGravadoDizQueNaoHa();
gravarMostraOEstadoEGuardaAsSolturas();
oEscSozinhoCancelaEDevolveOFoco();
oEscComModificadorEUmAtalho();
teclaSemModificadorPassaDireto();
gravaATeclaNovaPiscaEDevolveOFoco();
oBotaoDoMouseGravadoNaoAgeAoSoltar();
gravarUmaTeclaNaoEsqueceOBotaoAindaApertado();
oAtalhoDeOutraAcaoERecusadoEContinuaGravando();
avisaQuandoOReportarDivideOAtalhoComMinerar();
oAtalhoAntigoDeSelecaoApareceNaLinhaDeMinerar();
restaurarVoltaAoPadraoEDevolveOFocoAPrimeiraLinha();
soComMinerarORestaurarDeixaOReportarEmPaz();
mudarDeTelaCancelaAGravacao();
esconderOLugarCancelaAGravacao();
oAtalhoMudadoEmOutroLugarRedesenha();
console.log('gravador de atalhos tests passed');
