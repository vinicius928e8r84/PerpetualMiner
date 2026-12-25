'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FONTE = fs.readFileSync(path.join(__dirname, '..', 'lib', 'atalhos.js'), 'utf8');
const plano = valor => (valor === undefined ? undefined : JSON.parse(JSON.stringify(valor)));
const igual = (obtido, esperado, mensagem) => assert.deepStrictEqual(plano(obtido), plano(esperado), mensagem);

function carregar(armazenado = {}, { demora = false } = {}) {
  class Element {
    constructor(localName, extra = {}) { Object.assign(this, { localName, isContentEditable: false }, extra); }
  }
  const armazenamento = { ...armazenado };
  const mundo = { armazenamento, ouvintes: {}, capturas: {}, aoMudar: null, leituras: 0 };
  const contexto = vm.createContext({
    Element,
    document: {
      addEventListener(tipo, fazer, captura) {
        (mundo.ouvintes[tipo] ??= []).push(fazer);
        mundo.capturas[tipo] = captura;
      },
    },
    chrome: {
      storage: {
        local: {
          get(padrao, responder) {
            mundo.leituras++;
            if (demora) return;
            responder(Object.fromEntries(Object.entries(padrao).map(([chave, valor]) => [chave, chave in armazenamento ? armazenamento[chave] : valor])));
          },
          set(valores) { Object.assign(armazenamento, valores); return Promise.resolve(); },
        },
        onChanged: { addListener: ouvinte => { mundo.aoMudar = ouvinte; } },
      },
      dom: {
        openOrClosedShadowRoot(elemento) {
          if (!(elemento instanceof Element)) throw new TypeError('só elemento tem sombra');
          return elemento.sombra ?? null;
        },
      },
    },
    PerpetualMiner: { textoDaVoz: (id, campos) => (campos ? `${id}:${campos.n}` : id) },
  });
  contexto.globalThis = contexto;
  vm.runInContext(FONTE, contexto);
  mundo.Atalhos = contexto.PerpetualMiner.Atalhos;
  mundo.Element = Element;
  return mundo;
}

const tecla = (code, extra = {}) => ({ type: 'keydown', code, key: code, altKey: false, ctrlKey: false, shiftKey: false, metaKey: false, ...extra });
const mouse = (button, extra = {}) => ({ type: 'mousedown', button, altKey: false, ctrlKey: false, shiftKey: false, metaKey: false, ...extra });

function apertar(mundo, evento) {
  const feito = { barrado: 0, parado: 0 };
  const completo = {
    isTrusted: true, target: new mundo.Element('body'), ...evento,
    preventDefault: () => { feito.barrado++; },
    stopImmediatePropagation: () => { feito.parado++; },
  };
  for (const ouvinte of mundo.ouvintes[evento.type] || []) ouvinte(completo);
  return feito;
}

const ALT_S = { type: 'keyboard', button: null, code: 'KeyS', altKey: true, ctrlKey: false, shiftKey: false, label: 'Alt+S' };
const ALT_R = { ...ALT_S, code: 'KeyR', label: 'Alt+R' };
const ALT_X = { ...ALT_S, code: 'KeyX', label: 'Alt+X' };
const VOLTAR = { type: 'mouse', button: 3, code: null, altKey: false, ctrlKey: false, shiftKey: false, label: 'voltar' };

function asChavesGravadasEOPadrao() {
  const { Atalhos } = carregar();
  igual(Atalhos.ACOES, { LEGENDA: 'legenda', SELECAO: 'selecao', REPORTAR: 'reportar' });
  igual(Atalhos.DE_MINERAR, ['legenda', 'selecao']);
  igual(Atalhos.ATALHOS_PADRAO, { legenda: ALT_S, selecao: null, reportar: ALT_R });
}

function aLeituraUsaOGravadoEOPadraoNoQueFalta() {
  const mundo = carregar({ pm_atalho: VOLTAR, pm_atalho_reportar: null });
  const lidos = [];
  mundo.Atalhos.acompanharAtalhos(atalhos => lidos.push(atalhos));
  igual(lidos, [{ legenda: ALT_S, selecao: VOLTAR, reportar: null }]);

  mundo.aoMudar({ outra_coisa: {} }, 'local');
  mundo.aoMudar({ pm_atalho: {} }, 'sync');
  assert.strictEqual(mundo.leituras, 1, 'só relê quando um atalho local muda');
  for (const chave of ['pm_atalho', 'pm_atalho_legenda', 'pm_atalho_reportar']) mundo.aoMudar({ [chave]: {} }, 'local');
  assert.strictEqual(mundo.leituras, 4);
}

function gravarJuntaComOAntigoDeSelecao() {
  const mundo = carregar();
  const { Atalhos } = mundo;
  const atuais = { legenda: ALT_S, selecao: ALT_X, reportar: ALT_R };

  igual(Atalhos.gravarAtalho(atuais, 'legenda', ALT_X), { legenda: ALT_X, selecao: null, reportar: ALT_R });
  igual(mundo.armazenamento, { pm_atalho_legenda: ALT_X, pm_atalho: null }, 'grava só o que mudou');

  const semJuntar = carregar();
  igual(semJuntar.Atalhos.gravarAtalho(atuais, 'reportar', ALT_X), { legenda: ALT_S, selecao: ALT_X, reportar: ALT_X });
  igual(semJuntar.armazenamento, { pm_atalho_reportar: ALT_X });
  igual(semJuntar.Atalhos.gravarAtalho(atuais, 'legenda', VOLTAR), { legenda: VOLTAR, selecao: ALT_X, reportar: ALT_R });

  assert.strictEqual(Atalhos.quemJaTemOAtalho(atuais, 'legenda', ALT_X), null, 'vai juntar, não é conflito');
  assert.strictEqual(Atalhos.quemJaTemOAtalho(atuais, 'reportar', ALT_X), 'selecao');
  assert.strictEqual(Atalhos.quemJaTemOAtalho(atuais, 'selecao', ALT_S), 'legenda');
  assert.strictEqual(Atalhos.quemJaTemOAtalho(atuais, 'legenda', ALT_S), null, 'a própria ação não conta');
  assert.strictEqual(Atalhos.quemJaTemOAtalho(atuais, 'legenda', VOLTAR), null);
}

function oAntigoDeSelecaoERestaurarOPadrao() {
  const mundo = carregar({ pm_atalho: VOLTAR, pm_atalho_legenda: null });
  const { Atalhos } = mundo;
  igual(Atalhos.atalhoAntigoDeSelecao({ legenda: ALT_S, selecao: VOLTAR }), VOLTAR);
  igual(Atalhos.atalhoAntigoDeSelecao({ legenda: ALT_S, selecao: ALT_S }), null);

  Atalhos.restaurarAtalhosPadrao(['legenda']);
  igual(mundo.armazenamento, { pm_atalho: VOLTAR, pm_atalho_legenda: ALT_S });
  Atalhos.restaurarAtalhosPadrao();
  igual(mundo.armazenamento, { pm_atalho: null, pm_atalho_legenda: ALT_S, pm_atalho_reportar: ALT_R });

  const padrao = { legenda: ALT_S, selecao: null, reportar: ALT_R };
  assert.strictEqual(Atalhos.estaNoPadrao(padrao), true);
  assert.strictEqual(Atalhos.estaNoPadrao({ ...padrao, selecao: ALT_X }), false);
  assert.strictEqual(Atalhos.estaNoPadrao({ ...padrao, selecao: ALT_X }, ['legenda', 'reportar']), true);
}

function quandoDoisAtalhosSaoOMesmo() {
  const { Atalhos: { mesmoAtalho, correspondeAoAtalho } } = carregar();
  assert.strictEqual(mesmoAtalho(null, null), true);
  assert.strictEqual(mesmoAtalho(null, ALT_S), false);
  assert.strictEqual(mesmoAtalho(ALT_S, null), false);
  assert.strictEqual(mesmoAtalho(ALT_S, { ...ALT_S, label: 'outro' }), true);
  for (const modificador of ['altKey', 'ctrlKey', 'shiftKey']) {
    assert.strictEqual(mesmoAtalho(ALT_S, { ...ALT_S, [modificador]: !ALT_S[modificador] }), false, modificador);
  }
  assert.strictEqual(mesmoAtalho(ALT_S, ALT_R), false);
  assert.strictEqual(mesmoAtalho(VOLTAR, { ...VOLTAR, button: 4 }), false);
  assert.strictEqual(mesmoAtalho(VOLTAR, { ...VOLTAR, code: 'KeyA' }), true, 'no mouse vale o botão');
  assert.strictEqual(mesmoAtalho(ALT_S, { ...ALT_S, type: 'mouse' }), false);

  assert.strictEqual(correspondeAoAtalho(ALT_S, tecla('KeyS', { altKey: true })), true);
  assert.strictEqual(correspondeAoAtalho(ALT_S, tecla('KeyS')), false);
  assert.strictEqual(correspondeAoAtalho(ALT_S, tecla('KeyS', { altKey: true, metaKey: true })), false);
  assert.strictEqual(correspondeAoAtalho(ALT_S, { ...tecla('KeyS', { altKey: true }), type: 'keyup' }), false);
  assert.strictEqual(correspondeAoAtalho(VOLTAR, mouse(3)), true);
  assert.strictEqual(correspondeAoAtalho(VOLTAR, { ...mouse(3), type: 'mouseup' }), false);
  assert.strictEqual(correspondeAoAtalho(null, tecla('KeyS')), false);
}

function oAtalhoQueAPessoaAperta() {
  const { Atalhos: { atalhoDoEvento } } = carregar();
  igual(atalhoDoEvento(tecla('KeyS', { altKey: true })), ALT_S);
  igual(atalhoDoEvento(tecla('Digit5', { ctrlKey: true, shiftKey: true })).label, 'Ctrl+Shift+5');
  assert.strictEqual(atalhoDoEvento(tecla('KeyS')), null, 'tecla sozinha não vira atalho');
  for (const modificador of ['altKey', 'ctrlKey', 'shiftKey']) assert.ok(atalhoDoEvento(tecla('KeyS', { [modificador]: true })), modificador);
  assert.strictEqual(atalhoDoEvento(tecla('KeyS', { altKey: true, metaKey: true })), null);
  for (const key of ['Control', 'Shift', 'Alt', 'Meta']) {
    assert.strictEqual(atalhoDoEvento(tecla('AltLeft', { key, altKey: true })), null, key);
  }
  for (const botao of [0, 2]) assert.strictEqual(atalhoDoEvento(mouse(botao)), null, `botão ${botao}`);
  igual(atalhoDoEvento(mouse(3)), { ...VOLTAR, label: 'CFG-14.botaoVoltar' });
  assert.strictEqual(atalhoDoEvento(mouse(1)).label, 'CFG-14.botaoDoMeio');
  assert.strictEqual(atalhoDoEvento(mouse(4, { ctrlKey: true })).label, 'Ctrl+CFG-14.botaoAvancar');
  assert.strictEqual(atalhoDoEvento(mouse(7)).label, 'CFG-14.outro:7');
}

function oRotuloDoGravado() {
  const { Atalhos: { rotuloDoAtalho } } = carregar();
  assert.strictEqual(rotuloDoAtalho(null), '');
  assert.strictEqual(rotuloDoAtalho({ type: 'keyboard', label: 'Alt+Q' }), 'Alt+Q', 'gravação antiga sem o código da tecla');
  assert.strictEqual(rotuloDoAtalho({ type: 'keyboard' }), '');
  assert.strictEqual(rotuloDoAtalho({ ...ALT_S, code: 'F2' }), 'Alt+F2');
  assert.strictEqual(rotuloDoAtalho({ ...ALT_S, code: 'NumpadDigit' }), 'Alt+NumpadDigit', 'só o começo do código sai');
}

function ouvindo(armazenado, opcoes) {
  const mundo = carregar(armazenado);
  mundo.usos = 0;
  mundo.Atalhos.ouvirOAtalho(opcoes?.acao || 'legenda', () => { mundo.usos++; }, opcoes);
  return mundo;
}

function oAtalhoOuvidoNaPagina() {
  const mundo = ouvindo();
  igual(mundo.capturas, { keydown: true, mousedown: true }, 'ouve antes da página');
  const altS = tecla('KeyS', { altKey: true });
  igual(apertar(mundo, altS), { barrado: 1, parado: 1 });
  assert.strictEqual(mundo.usos, 1);
  igual(apertar(mundo, { ...altS, repeat: true }), { barrado: 1, parado: 1 }, 'a repetição não chega à página nem dispara de novo');
  assert.strictEqual(mundo.usos, 1);
  igual(apertar(mundo, { ...altS, isTrusted: false }), { barrado: 0, parado: 0 }, 'a página não finge o atalho');
  igual(apertar(mundo, tecla('KeyZ', { altKey: true })), { barrado: 0, parado: 0 });

  const calado = ouvindo({}, { quando: () => false });
  igual(apertar(calado, altS), { barrado: 0, parado: 0 });
  assert.strictEqual(calado.usos, 0);

  const trocado = ouvindo({ pm_atalho_legenda: ALT_X });
  apertar(trocado, altS);
  apertar(trocado, tecla('KeyX', { altKey: true }));
  assert.strictEqual(trocado.usos, 1);
}

function oAtalhoDeOutraAcaoNaoRoubaODeMinerar() {
  const { Atalhos } = carregar();
  const iguais = { legenda: ALT_S, selecao: ALT_X, reportar: ALT_X };
  assert.strictEqual(Atalhos.quemMineraComOAtalho(iguais, 'reportar'), 'selecao');
  assert.strictEqual(Atalhos.quemMineraComOAtalho({ ...iguais, selecao: null }, 'reportar'), null);
  assert.strictEqual(Atalhos.quemMineraComOAtalho({ legenda: ALT_S, selecao: ALT_S }, 'legenda'), null);
  assert.strictEqual(Atalhos.quemMineraComOAtalho({ legenda: null, selecao: null, reportar: null }, 'reportar'), null);

  const mundo = ouvindo({ pm_atalho_reportar: ALT_S }, { acao: 'reportar' });
  apertar(mundo, tecla('KeyS', { altKey: true }));
  assert.strictEqual(mundo.usos, 0);
}

function quemEstaDigitandoNaoDispara() {
  const mundo = ouvindo();
  const { Element, Atalhos } = mundo;
  const digitando = alvo => Atalhos.digitandoNumCampo({ target: alvo });
  for (const campo of [new Element('textarea'), new Element('select'), new Element('input', { type: 'text' }), new Element('div', { isContentEditable: true })]) {
    assert.strictEqual(digitando(campo), true, campo.localName);
  }
  for (const type of ['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit']) {
    assert.strictEqual(digitando(new Element('input', { type })), false, type);
  }
  assert.strictEqual(digitando(new Element('div')), false);
  assert.strictEqual(digitando({ localName: 'textarea' }), false, 'o que não é elemento não é campo');

  const dentro = new Element('div', { sombra: { activeElement: new Element('div', { sombra: { activeElement: new Element('textarea') } }) } });
  assert.strictEqual(digitando(dentro), true, 'o campo pode estar dentro de sombras');
  assert.strictEqual(Atalhos.digitandoNumCampo({ target: new Element('div'), composedPath: () => [new Element('textarea')] }), true);

  assert.strictEqual(digitando({ nodeName: '#document' }), false, 'não pede a sombra do que não é elemento');

  apertar(mundo, { ...tecla('KeyS', { altKey: true }), target: new Element('textarea') });
  assert.strictEqual(mundo.usos, 0);
}

function aSolturaDoBotaoDoMouseNaoChegaNaPagina() {
  const mundo = ouvindo({ pm_atalho_legenda: VOLTAR });
  const soltar = (type, button) => apertar(mundo, { type, button });
  apertar(mundo, mouse(3));
  assert.strictEqual(mundo.usos, 1);
  igual(mundo.capturas, { keydown: true, mousedown: true, mouseup: true, auxclick: true });
  igual(soltar('mouseup', 4), { barrado: 0, parado: 0 }, 'outro botão passa');
  igual(soltar('mouseup', 3), { barrado: 1, parado: 1 });
  igual(soltar('auxclick', 3), { barrado: 1, parado: 1 });
  igual(soltar('auxclick', 3), { barrado: 0, parado: 0 }, 'uma soltura por aperto');

  apertar(mundo, mouse(3));
  assert.strictEqual(mundo.ouvintes.mouseup.length, 1, 'a guarda entra uma vez só');

  mundo.Atalhos.guardarTodasAsSolturas(true);
  igual(soltar('mouseup', 4), { barrado: 1, parado: 1 });
  igual(soltar('mouseup', 0), { barrado: 0, parado: 0 });
  igual(soltar('auxclick', 2), { barrado: 0, parado: 0 });
  mundo.Atalhos.guardarTodasAsSolturas(false);
  igual(soltar('mouseup', 4), { barrado: 0, parado: 0 });

  const todas = carregar();
  todas.Atalhos.guardarTodasAsSolturas(true);
  igual(apertar(todas, { type: 'mouseup', button: 4 }), { barrado: 1, parado: 1 });

  const comOsDois = ouvindo({ pm_atalho_legenda: VOLTAR });
  comOsDois.Atalhos.ouvirOAtalho('reportar', () => {});
  apertar(comOsDois, mouse(3));
  apertar(comOsDois, tecla('KeyR', { altKey: true }));
  igual(apertar(comOsDois, { type: 'mouseup', button: 3 }), { barrado: 1, parado: 1 }, 'o atalho de teclado não desarma a guarda do botão segurado');

  const direto = carregar();
  direto.Atalhos.guardarSolturaDoBotao(1);
  igual(apertar(direto, { type: 'auxclick', button: 1 }), { barrado: 1, parado: 1 });
}

function antesDeLerOGravadoValeOPadrao() {
  const mundo = carregar({}, { demora: true });
  let usos = 0;
  mundo.Atalhos.ouvirOAtalho('legenda', () => { usos++; });
  apertar(mundo, tecla('KeyS', { altKey: true }));
  assert.strictEqual(usos, 1);
}

for (const caso of [
  asChavesGravadasEOPadrao, aLeituraUsaOGravadoEOPadraoNoQueFalta, gravarJuntaComOAntigoDeSelecao, oAntigoDeSelecaoERestaurarOPadrao,
  quandoDoisAtalhosSaoOMesmo, oAtalhoQueAPessoaAperta, oRotuloDoGravado, oAtalhoOuvidoNaPagina, oAtalhoDeOutraAcaoNaoRoubaODeMinerar,
  quemEstaDigitandoNaoDispara, aSolturaDoBotaoDoMouseNaoChegaNaPagina,
  antesDeLerOGravadoValeOPadrao,
]) caso();
console.log('test_atalhos: ok');
