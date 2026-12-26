'use strict';

const assert = require('assert');

const T = require('./quiz_na_tela_de_mentira.js');

const { Quiz, textoDaVoz, raiz, documento, chamadas, pedidos, mundo, saidas, esperar, abrir, opcao, botaoDe, palco, aviso, cabecalho, feedback, vivos, passarOTempo } = T;

const QUESTOES = Quiz.PERGUNTAS.en;
const chamadasDe = nome => chamadas.filter(([quem]) => quem === nome);
const comAudio = audio => ({ ok: true, dados: { audio } });

function abrirNaEscuta(sotaque) {
  mundo.sotaque = sotaque;
  const quiz = abrir('en');
  T.irAtePrimeiraPergunta(quiz);
  opcao(quiz, QUESTOES.legenda[0].certa).disparar('click');
  passarOTempo();
  return quiz;
}

function adiar() {
  let resolver, recusar;
  const promessa = new Promise((sim, nao) => { resolver = sim; recusar = nao; });
  return { promessa, resolver, recusar };
}

async function aSecaoOBotaoDeSomEOFocoNoTitulo() {
  const quiz = abrir('en');
  assert.strictEqual(quiz.no.getAttribute('aria-label'), textoDaVoz('ONB-21.rotulo', { idioma: 'inglês' }));
  const som = botaoDe(quiz, textoDaVoz('ONB-21.som'));
  assert.strictEqual(som.getAttribute('aria-pressed'), 'true');
  som.disparar('click');
  assert.strictEqual(som.getAttribute('aria-pressed'), 'false');
  const titulo = () => palco(quiz).querySelector('.quiz__pergunta');
  assert.strictEqual(titulo().tabIndex, -1);
  assert.ok(documento.activeElement === titulo());
  T.irAtePrimeiraPergunta(quiz);
  const grupo = palco(quiz).querySelector('.quiz__opcoes');
  assert.strictEqual(grupo.getAttribute('role'), 'group');
  assert.strictEqual(titulo().id, 'quiz-en-pergunta');
  assert.strictEqual(grupo.getAttribute('aria-labelledby'), 'quiz-en-pergunta');
  assert.strictEqual(palco(quiz).querySelector('.quiz__feedback').getAttribute('role'), 'status');
  assert.strictEqual(aviso(quiz).getAttribute('role'), 'alert');
  assert.strictEqual(aviso(quiz).hidden, true);
  assert.strictEqual(palco(quiz).querySelector('.quiz__frase').getAttribute('lang'), 'en');
}

async function aPausaDepoisDaRespostaEDeUmSegundo() {
  const quiz = abrir('en');
  T.irAtePrimeiraPergunta(quiz);
  opcao(quiz, QUESTOES.legenda[0].certa).disparar('click');
  assert.strictEqual(raiz.QuizNaTela.PAUSA_DA_RESPOSTA_MS, 1000);
  assert.deepStrictEqual(vivos().map(t => t.atraso), [1000]);
  assert.strictEqual(feedback(quiz), textoDaVoz('ONB-21.acertou'));
}

async function aFraseEPedidaUmaVezEAQueFalhaEPedidaDeNovo() {
  mundo.google = { ok: false };
  mundo.desfecho = comAudio('AAAA');
  pedidos.length = 0;
  abrirNaEscuta('cache');
  await esperar();
  abrirNaEscuta('cache');
  await esperar();
  assert.strictEqual(pedidos.length, 1);

  mundo.desfecho = { ok: false, motivo: T.raiz.ConversaComOAnki.MOTIVO.RECUSADO };
  pedidos.length = 0;
  abrirNaEscuta('falha');
  await esperar();
  mundo.desfecho = comAudio('BBBB');
  const quiz = abrirNaEscuta('falha');
  await esperar();
  assert.strictEqual(pedidos.length, 2);
  assert.strictEqual(aviso(quiz).hidden, true);
  assert.strictEqual(chamadas.some(([quem, url]) => quem === 'Audio' && url === 'data:audio/mpeg;base64,BBBB'), true);
}

async function oAudioQueChegaDepoisDeSairNaoToca() {
  const chegada = adiar();
  mundo.desfecho = chegada.promessa;
  const quiz = abrirNaEscuta('tarde');
  botaoDe(quiz, textoDaVoz('ONB-21.sair')).disparar('click');
  chegada.resolver(comAudio('TARDE'));
  await esperar();
  assert.deepStrictEqual(chamadasDe('Audio'), []);
}

async function aRecusaDeTocarQueChegaDepoisDeSairNaoAvisa() {
  const recusa = adiar();
  mundo.desfecho = comAudio('AAAA');
  mundo.tocar = () => recusa.promessa;
  const quiz = abrirNaEscuta('recusa tarde');
  await esperar();
  const oAviso = aviso(quiz);
  botaoDe(quiz, textoDaVoz('ONB-21.sair')).disparar('click');
  recusa.recusar(new Error('pausado'));
  await esperar();
  assert.strictEqual(oAviso.hidden, true);
  mundo.tocar = () => Promise.resolve();
}

async function ouvirDeNovoPausaOAnteriorEEscondeOAviso() {
  mundo.desfecho = comAudio('AAAA');
  mundo.tocar = () => Promise.reject(new Error('sem som'));
  const quiz = abrirNaEscuta('de novo');
  await esperar();
  assert.strictEqual(aviso(quiz).hidden, false);
  assert.strictEqual(aviso(quiz).textContent, textoDaVoz('ONB-21.semAudio'));
  chamadas.length = 0;
  mundo.tocar = () => new Promise(() => {});
  botaoDe(quiz, textoDaVoz('ONB-21.ouvirDeNovo')).disparar('click');
  assert.strictEqual(aviso(quiz).hidden, true);
  assert.deepStrictEqual(chamadas, [['pause']]);
  mundo.tocar = () => Promise.resolve();
}

function irAteOResultado(quiz) {
  for (let passo = 0; passo < 100 && palco(quiz).querySelector('.quiz__nao-sei'); passo++) {
    botaoDe(quiz, textoDaVoz('ONB-21.naoSei')).disparar('click');
    passarOTempo();
  }
}

function montarCom(aoUsar) {
  chamadas.length = 0;
  T.timers.length = 0;
  const quiz = raiz.QuizNaTela.montar({ lang: 'en', aoUsar, aoSair: () => saidas.push('saiu') });
  documento.body.append(quiz.no);
  quiz.iniciar();
  return quiz;
}

async function oUsarSoVoltaALigarSeNaoGravou() {
  for (const gravou of [true, false]) {
    mundo.desfecho = comAudio('AAAA');
    const resposta = adiar();
    const quiz = montarCom(() => resposta.promessa);
    T.irAtePrimeiraPergunta(quiz);
    irAteOResultado(quiz);
    const usar = botaoDe(quiz, textoDaVoz('ONB-22.usar'));
    usar.disparar('click');
    assert.strictEqual(usar.disabled, true);
    resposta.resolver(gravou);
    await esperar();
    assert.strictEqual(usar.disabled, gravou);
  }
}

async function sairDoResultadoParaORankingERecomecarZera() {
  mundo.desfecho = comAudio('AAAA');
  const quiz = montarCom(async () => true);
  T.irAtePrimeiraPergunta(quiz);
  opcao(quiz, QUESTOES.legenda[0].certa).disparar('click');
  passarOTempo();
  irAteOResultado(quiz);
  assert.strictEqual(chamadasDe('ranking.iniciar').length, 1);
  chamadas.length = 0;
  botaoDe(quiz, textoDaVoz('ONB-21.sair')).disparar('click');
  assert.deepStrictEqual(chamadasDe('ranking.parar'), [['ranking.parar']]);

  quiz.iniciar();
  assert.strictEqual(palco(quiz).querySelector('.quiz__feedback'), null);
  T.irAtePrimeiraPergunta(quiz);
  const [progresso, sequencia, pontos, trilha] = cabecalho(quiz);
  const limpo = abrir('en');
  T.irAtePrimeiraPergunta(limpo);
  assert.deepStrictEqual([progresso, sequencia, pontos, trilha], cabecalho(limpo).slice(0, 4));
}

async function quemSabeMaisComecaPeloVerso() {
  const quiz = abrir('en');
  T.irAtePrimeiraPergunta(quiz, 1);
  assert.strictEqual(palco(quiz).querySelector('.quiz__pergunta').textContent, textoDaVoz('ONB-21.verso'));
  assert.strictEqual(palco(quiz).querySelector('.quiz__frase').textContent, QUESTOES.verso[0].texto);
}

async function recomecarNoMeioEscondeOPlacar() {
  mundo.desfecho = comAudio('AAAA');
  for (const lang of ['en', 'ru']) {
    const quiz = abrir(lang);
    const placar = quiz.no.querySelector('.quiz__placar').parentElement;
    if (lang === 'ru') botaoDe(quiz, textoDaVoz('ONB-21.jaLeio')).disparar('click');
    Quiz.PARTE_1.forEach(() => palco(quiz).querySelector('.quiz__opcao').disparar('click'));
    assert.strictEqual(placar.hidden, false, lang);
    botaoDe(quiz, textoDaVoz('ONB-21.sair')).disparar('click');
    quiz.iniciar();
    assert.strictEqual(placar.hidden, true, lang);
  }
}

async function semRevelacaoOResultadoApareceDireto() {
  const { revelacao } = raiz.FestaNaTela;
  raiz.FestaNaTela.revelacao = () => null;
  mundo.desfecho = comAudio('AAAA');
  const quiz = montarCom(async () => true);
  T.irAtePrimeiraPergunta(quiz);
  irAteOResultado(quiz);
  assert.strictEqual(palco(quiz).children[0].textContent, textoDaVoz('ONB-22.titulo', { idioma: 'inglês' }));
  assert.ok(botaoDe(quiz, textoDaVoz('ONB-22.usar')));
  raiz.FestaNaTela.revelacao = revelacao;
}

process.exitCode = 1;
(async () => {
  await aSecaoOBotaoDeSomEOFocoNoTitulo();
  await aPausaDepoisDaRespostaEDeUmSegundo();
  await aFraseEPedidaUmaVezEAQueFalhaEPedidaDeNovo();
  await oAudioQueChegaDepoisDeSairNaoToca();
  await aRecusaDeTocarQueChegaDepoisDeSairNaoAvisa();
  await ouvirDeNovoPausaOAnteriorEEscondeOAviso();
  await oUsarSoVoltaALigarSeNaoGravou();
  await sairDoResultadoParaORankingERecomecarZera();
  await quemSabeMaisComecaPeloVerso();
  await recomecarNoMeioEscondeOPlacar();
  await semRevelacaoOResultadoApareceDireto();
  process.exitCode = 0;
  console.log('quiz na tela bordas tests passed');
})().catch(erro => { console.error(erro); process.exit(1); });
