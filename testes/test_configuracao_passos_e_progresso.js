'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const lerDaLib = arquivo => fs.readFileSync(path.join(__dirname, '..', 'lib', arquivo), 'utf8');
const FONTES = ['ajustes-de-envio.js', 'configuracao.js'].map(lerDaLib);
const plano = valor => JSON.parse(JSON.stringify(valor));
const igual = (obtido, esperado, mensagem) => assert.deepStrictEqual(plano(obtido), esperado, mensagem);

const CONEXAO = { CONECTANDO: 'conectando', LIGADA: 'ligada', DESLIGADA: 'desligada' };
const CHAVE = 'pm_boas_vindas';

function carregar(gravado = {}, { demoraOStorage = false, demoramOsAtalhos = false, pareamento = true } = {}) {
  const disco = { ...gravado };
  const mundo = { disco, retratos: [], situacao: CONEXAO.CONECTANDO, apresentada: CONEXAO.CONECTANDO, inscricoes: 0 };
  const ler = padroes => Object.fromEntries(Object.entries(padroes).map(([chave, padrao]) => [chave, chave in disco ? plano(disco[chave]) : padrao]));
  const contexto = vm.createContext({
    chrome: {
      storage: {
        local: {
          get(padroes, responder) {
            if (!responder) return Promise.resolve(ler(padroes));
            if (demoraOStorage) mundo.responderOStorage = () => responder(ler(padroes));
            else responder(ler(padroes));
          },
          set: async valores => { Object.assign(disco, plano(valores)); },
        },
        onChanged: { addListener: () => { mundo.inscricoes++; } },
      },
    },
  });
  contexto.globalThis = contexto;
  const PerpetualMiner = contexto.PerpetualMiner = {
    Atalhos: {
      ACOES: { LEGENDA: 'legenda' },
      acompanharAtalhos: ouvinte => {
        mundo.lerOsAtalhos = (label = 'Alt+M') => ouvinte({ legenda: label });
        if (!demoramOsAtalhos) mundo.lerOsAtalhos();
      },
    },
    ConexaoAnki: {
      SITUACAO: CONEXAO,
      acompanhar: ouvinte => { mundo.conexaoAvisa = ouvinte; ouvinte(mundo.situacao); },
      apresentada: () => mundo.apresentada,
      situacao: () => mundo.situacao,
    },
  };
  if (pareamento) PerpetualMiner.PareamentoComOAnki = { aoMudar: ouvinte => { mundo.pareamentoAvisa = ouvinte; } };
  for (const fonte of FONTES) vm.runInContext(fonte, contexto);
  mundo.Configuracao = contexto.PerpetualMiner.Configuracao;
  mundo.acompanhar = () => mundo.Configuracao.acompanhar(retrato => mundo.retratos.push(retrato));
  mundo.ultimo = () => mundo.retratos.at(-1);
  mundo.conectar = (situacao, apresentada = situacao) => {
    Object.assign(mundo, { situacao, apresentada });
    mundo.conexaoAvisa(situacao);
  };
  return mundo;
}

const AJUSTES = 'ankiBridgePresets';
const automatica = (en, ru) => ({ pm_auto_miner_settings: { en: { enabled: en }, ru: { enabled: ru } } });
const nivel = (en, ru) => ({ [AJUSTES]: { en: { versao: en }, ru: { versao: ru } } });

function osPassosNaOrdemEOsQueSaoOpcionais() {
  const { Configuracao } = carregar();
  igual(Configuracao.PASSOS.map(p => [p.id, p.opcional]), [
    ['minerar', false], ['atalho', false], ['conta', true], ['anki', false], ['ia', true],
    ['automatica', true], ['nivel', true], ['chave', true], ['envio', false],
  ]);
  igual(Configuracao.SITUACAO, { FEITO: 'feito', AGORA_NAO: 'agora-nao', FALTA: 'falta' });
}

function quandoCadaPassoEstaFeito() {
  const casos = [
    ['minerar', { frases: [{}] }, {}],
    ['conta', { pm_user_info: { uid: 'u' } }, {}],
    ['ia', { pm_chave_openai: { ultimos4: 'abcd' } }, {}],
    ['automatica', automatica(true, false), automatica(false, false)],
    ['automatica', automatica(false, true), {}],
    ['nivel', { ...automatica(true, false), ...nivel(1, 0) }, { ...automatica(false, false), ...nivel(1, 1) }],
    ['nivel', { ...automatica(true, true), ...nivel(1, 1) }, { ...automatica(true, true), ...nivel(1, 0) }],
    ['chave', { geminiApiKey: 'g' }, {}],
    ['envio', { [CHAVE]: { primeiroEnvio: { chegou: true } } }, { [CHAVE]: { primeiroEnvio: { chegou: 'quase' } } }],
  ];
  for (const [id, feito, falta] of casos) {
    for (const [gravado, esperado] of [[feito, 'feito'], [falta, 'falta']]) {
      const mundo = carregar(gravado);
      mundo.acompanhar();
      assert.strictEqual(mundo.ultimo().situacaoDo(id), esperado, `${id}: ${JSON.stringify(gravado)}`);
    }
  }
  const semAtalho = carregar({}, { demoramOsAtalhos: true });
  semAtalho.acompanhar();
  semAtalho.lerOsAtalhos(null);
  assert.strictEqual(semAtalho.ultimo().situacaoDo('atalho'), 'falta', 'sem atalho de minerar o passo falta');
  semAtalho.lerOsAtalhos('Alt+S');
  assert.strictEqual(semAtalho.ultimo().situacaoDo('atalho'), 'feito');
}

function oAnkiSoContaLigadoEPareado() {
  const mundo = carregar();
  mundo.acompanhar();
  const anki = () => [mundo.ultimo().estado.conexaoLigada, mundo.ultimo().estado.conexaoPareada, mundo.ultimo().situacaoDo('anki')];
  igual(anki(), [null, false, 'falta']);
  const avisos = () => mundo.retratos.length;

  let antes = avisos();
  mundo.conectar(CONEXAO.CONECTANDO);
  assert.strictEqual(avisos(), antes, 'sem mudança, sem aviso');

  mundo.conectar(CONEXAO.DESLIGADA, CONEXAO.LIGADA);
  igual(anki(), [false, false, 'falta']);
  mundo.conectar(CONEXAO.LIGADA, CONEXAO.DESLIGADA);
  igual(anki(), [true, false, 'falta'], 'ligada sem estar pareada');

  antes = avisos();
  mundo.apresentada = CONEXAO.LIGADA;
  mundo.pareamentoAvisa();
  assert.strictEqual(avisos(), antes + 1, 'só o pareamento mudou');
  igual(anki(), [true, true, 'feito']);

  carregar({}, { pareamento: false }).acompanhar();
}

function oRetratoContaOQueFalta() {
  const mundo = carregar({ frases: [{}], [CHAVE]: { agoraNao: ['conta'] } });
  mundo.acompanhar();
  const retrato = mundo.ultimo();
  assert.strictEqual(retrato.situacaoDo('conta'), 'agora-nao');
  assert.strictEqual(retrato.total, 9);
  assert.strictEqual(retrato.resolvidos, 3, 'minerar, atalho e a conta deixada para depois');
  assert.strictEqual(retrato.passoQueFalta, 'anki');

  const tudo = carregar({
    frases: [{}], pm_user_info: {}, pm_chave_openai: { ultimos4: 'abcd' }, geminiApiKey: 'g',
    ...automatica(true, true), ...nivel(1, 1), [CHAVE]: { primeiroEnvio: { chegou: true } },
  });
  tudo.acompanhar();
  tudo.conectar(CONEXAO.LIGADA);
  assert.strictEqual(tudo.ultimo().passoQueFalta, 'pronto');
  assert.strictEqual(tudo.ultimo().enderecoParaContinuar, '#boas-vindas/pronto');
  assert.strictEqual(tudo.ultimo().resolvidos, 9);
}

function oLembrete() {
  for (const [progresso, esperado] of [
    [undefined, false],
    [{ agoraNao: [] }, true],
    [{ concluida: true }, false],
    [{ lembreteOculto: true }, false],
  ]) {
    const mundo = carregar(progresso ? { [CHAVE]: progresso } : {});
    mundo.acompanhar();
    assert.strictEqual(mundo.ultimo().lembrete, false, 'antes de a Conexão responder, nada de lembrete');
    mundo.conectar(CONEXAO.DESLIGADA);
    assert.strictEqual(mundo.ultimo().lembrete, esperado, JSON.stringify(progresso));
  }
}

function oAvisoEsperaTerLidoTudo() {
  const semStorage = carregar({}, { demoraOStorage: true });
  semStorage.acompanhar();
  semStorage.conectar(CONEXAO.LIGADA);
  semStorage.acompanhar();
  assert.strictEqual(semStorage.retratos.length, 0, 'sem o que está gravado não há retrato');
  assert.strictEqual(semStorage.inscricoes, 1, 'o segundo ouvinte não relê');
  semStorage.responderOStorage();
  assert.strictEqual(semStorage.retratos.length, 2);

  const semAtalhos = carregar({}, { demoramOsAtalhos: true });
  semAtalhos.acompanhar();
  semAtalhos.acompanhar();
  assert.strictEqual(semAtalhos.retratos.length, 0);
  semAtalhos.lerOsAtalhos();
  assert.strictEqual(semAtalhos.retratos.length, 2);

  const pronto = carregar();
  pronto.acompanhar();
  const antes = pronto.retratos.length;
  pronto.acompanhar();
  assert.strictEqual(pronto.retratos.length, antes + 1, 'quem chega depois recebe o retrato só para si');
}

async function cadaEscolhaFicaGravadaEApareceNaHora() {
  const mundo = carregar({ [CHAVE]: { agoraNao: ['conta'], outra: 1 } });
  mundo.acompanhar();
  const antes = mundo.retratos.length;
  const gravando = mundo.Configuracao.marcarAgoraNao('ia');
  assert.strictEqual(mundo.retratos.length, antes + 1, 'quem acompanha é avisado sem esperar o disco');
  assert.strictEqual(mundo.ultimo().situacaoDo('ia'), 'agora-nao', 'aparece antes de gravar');
  await gravando;
  igual(mundo.disco[CHAVE], { agoraNao: ['conta', 'ia'], outra: 1, concluida: false });
  await mundo.Configuracao.marcarAgoraNao('ia');
  igual(mundo.disco[CHAVE].agoraNao, ['conta', 'ia'], 'sem repetir');

  await mundo.Configuracao.concluir();
  await mundo.Configuracao.ocultarLembrete();
  igual([mundo.disco[CHAVE].concluida, mundo.disco[CHAVE].lembreteOculto, mundo.disco[CHAVE].outra], [true, true, 1]);
  igual([mundo.ultimo().estado.progresso.concluida, mundo.ultimo().estado.progresso.lembreteOculto], [true, true]);

  const vistos = [];
  await mundo.Configuracao.guardarPrimeiroEnvio(anterior => { vistos.push(anterior); return { ids: [1] }; });
  await mundo.Configuracao.guardarPrimeiroEnvio(() => ({ chegou: true }));
  assert.strictEqual(vistos[0], null, 'o primeiro envio começa do nada');
  igual(mundo.disco[CHAVE].primeiroEnvio, { ids: [1], chegou: true });
  assert.strictEqual(mundo.ultimo().situacaoDo('envio'), 'feito');
}

async function semNadaGravadoOProgressoNasce() {
  const mundo = carregar();
  mundo.acompanhar();
  await mundo.Configuracao.marcarAgoraNao('chave');
  igual(mundo.disco[CHAVE], { agoraNao: ['chave'], concluida: false });
  igual(mundo.ultimo().estado.progresso, { agoraNao: ['chave'], concluida: false });
}

// Promessa que nunca resolve encerra o Node com código 0: sem isto o teste passaria calado.
let terminou = false;
process.on('exit', () => {
  if (terminou) return;
  console.error('o teste parou no meio: uma promessa nunca resolveu');
  process.exitCode = 1;
});

(async () => {
  osPassosNaOrdemEOsQueSaoOpcionais();
  quandoCadaPassoEstaFeito();
  oAnkiSoContaLigadoEPareado();
  oRetratoContaOQueFalta();
  oLembrete();
  oAvisoEsperaTerLidoTudo();
  await cadaEscolhaFicaGravadaEApareceNaHora();
  await semNadaGravadoOProgressoNasce();
  terminou = true;
  console.log('test_configuracao_passos_e_progresso: ok');
})().catch(falha => {
  console.error(falha);
  process.exit(1);
});
