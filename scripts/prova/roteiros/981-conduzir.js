'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { subir, DOMINIO } = require('./989-worker-simulado');
const { abrirOChromium, abrirABolhaComoOCliqueNoIcone } = require('./981-bolha');
const { leituraDoVocabulario } = require('../../../e2e/leitura-do-vocabulario');

const AVISO_DE_GUARDADO = 'Relato guardado. Sai sozinho quando a internet voltar.';
const CAIXINHA = '[role="dialog"]';
const TEXTO_DA_LINHA = 'document.querySelector("#relatos-guardados-texto")?.textContent';
const LINHA_VISIVEL = '!document.querySelector("#relatos-guardados").hidden';
const SELO = 'document.querySelector("#relato-selo")';

const passo = texto => console.log(`ok: ${texto}`);
const foto = (bolha, nome) => bolha.foto(path.join(process.env.EVIDENCIAS, nome));

function diaDeHoje() {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
}

const INGLES_NO_LIMITE_RUSSO_DESLIGADO_E_VOCABULARIO_SEM_O_ANKI = () => ({
  pm_auto_miner_settings: { en: { enabled: true, dailyLimit: 5 }, ru: { enabled: false, dailyLimit: 15 } },
  pm_auto_miner_daily: { date: diaDeHoje(), en: { count: 5 }, ru: { count: 0 } },
  pm_anki_ja_conectou: true,
  pm_auto_keyword_vocab_en: leituraDoVocabulario('PerpetualMiner::Inglês', Date.now() - 120_000),
});

async function reservarUmaPorta(pasta) {
  const provisorio = await subir({ arquivoDosRelatos: path.join(pasta, 'provisorio.jsonl') });
  const { porta } = provisorio;
  await provisorio.fechar();
  return porta;
}

async function relatar(bolha, descricao, toast) {
  await bolha.clicar('#relato-abrir');
  await bolha.ate(`!!document.querySelector('${CAIXINHA} textarea') && document.activeElement === document.querySelector('${CAIXINHA} textarea')`, 'o campo da caixinha ganhar o foco');
  await bolha.escrever(descricao);
  await bolha.clicar(`${CAIXINHA} .relato__enviar`);
  await bolha.ate(`!document.querySelector('${CAIXINHA}')`, 'a caixinha fechar');
  await bolha.ate(`[...document.querySelectorAll('.veio-toast')].some(t => t.textContent.includes(${JSON.stringify(toast)}))`, `o aviso "${toast}"`);
}

async function doisCliquesChegamAoWorker(navegador, worker) {
  const bolha = await abrirABolhaComoOCliqueNoIcone(navegador);
  assert.deepStrictEqual(await bolha.avaliar('[innerWidth, innerHeight]'), [340, 600], 'a bolha do popup tem 340×600');
  await bolha.ate('!!document.querySelector(".popup-azulejo__no-limite") && !document.querySelector("#selo-vocabulario").hidden', 'o quadro do inglês no limite e o selo POP-17');
  await bolha.clicar('#relato-abrir');
  await bolha.ate(`!!document.querySelector('${CAIXINHA}')`, 'a caixinha abrir');
  const caixa = await bolha.avaliar(`(() => { const r = document.querySelector('${CAIXINHA}').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()`);
  assert.ok(caixa[0] >= 0 && caixa[1] >= 0 && caixa[2] <= 340 && caixa[3] <= 600, `a caixinha cabe em 340×600: ${caixa}`);
  await foto(bolha, '1-caixinha-na-bolha.png');
  await bolha.clicar(`${CAIXINHA} .relato__entendi`);
  await bolha.clicar(`${CAIXINHA} .veio-modal__fechar`);
  await bolha.ate(`!document.querySelector('${CAIXINHA}')`, 'a caixinha fechar');
  passo('ícone (openPopup) › Reportar abre a caixinha dentro da bolha de 340×600');

  await relatar(bolha, 'O limite do inglês não muda quando eu digito.', 'Relato enviado');
  await foto(bolha, '2-relato-enviado.png');
  const [recebido, ...resto] = worker.relatos();
  assert.strictEqual(resto.length, 0, 'um só relato chegou');
  const { corpo } = recebido;
  assert.strictEqual(corpo.publico.tela, 'popup');
  assert.strictEqual(corpo.publico.por, 'lugar-fixo');
  assert.deepStrictEqual(corpo.publico.janela, { largura: 340, altura: 600 });
  assert.deepStrictEqual(corpo.publico.popup, { quadrosDaMineracao: { en: 'no_limite', ru: 'desligada' }, aviso: 'POP-17' });
  assert.ok(!('captura' in corpo.privado), 'o relato do popup não leva captura');
  fs.writeFileSync(path.join(process.env.EVIDENCIAS, 'relato-recebido.json'), `${JSON.stringify(corpo, null, 2)}\n`);
  passo('o relato chegou ao Worker simulado com tela popup, os quadros (en no_limite, ru desligada), o aviso POP-17 e sem captura');
  await bolha.fechar();
}

async function semWorkerFicamGuardados(navegador) {
  const bolha = await abrirABolhaComoOCliqueNoIcone(navegador);
  await relatar(bolha, 'primeiro, sem internet', AVISO_DE_GUARDADO);
  await relatar(bolha, 'segundo, ainda sem internet', AVISO_DE_GUARDADO);
  await bolha.ate(`${SELO}.textContent === '2' && !${SELO}.hidden`, 'o selo dizer 2');
  await bolha.fechar();

  const reaberta = await abrirABolhaComoOCliqueNoIcone(navegador);
  await reaberta.ate(`${SELO}.textContent === '2' && !${SELO}.hidden && ${LINHA_VISIVEL}`, 'o selo 2 e a linha ao reabrir');
  assert.strictEqual(await reaberta.avaliar(TEXTO_DA_LINHA), '2 relatos guardados');
  assert.strictEqual(await reaberta.avaliar('document.querySelector("#relatos-tentar-agora").textContent'), 'Tentar agora');
  await foto(reaberta, '3-dois-guardados.png');
  passo('sem o Worker no ar os dois relatos ficam guardados: ao reabrir, selo 2 e "2 relatos guardados · Tentar agora"');
  return reaberta;
}

async function tentarAgoraEsvaziaAFila(bolha, { pasta, porta }) {
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'fila.jsonl'), porta });
  try {
    assert.deepStrictEqual(worker.relatos(), [], 'nada chegou antes do Tentar agora');
    await bolha.clicar('#relatos-tentar-agora');
    await bolha.ate(`${SELO}.hidden && !(${LINHA_VISIVEL})`, 'o selo e a linha sumirem');
    await foto(bolha, '4-fila-vazia.png');
    assert.deepStrictEqual(worker.relatos().map(({ corpo }) => corpo.descricao), ['primeiro, sem internet', 'segundo, ainda sem internet'], 'saíram na ordem em que foram feitos');
    assert.ok(worker.relatos().every(({ corpo }) => corpo.publico.tela === 'popup'));
    fs.copyFileSync(path.join(pasta, 'fila.jsonl'), path.join(process.env.EVIDENCIAS, 'fila-recebida.jsonl'));
    passo('com o Worker de volta, "Tentar agora" manda os dois na ordem; o selo e a linha somem');
  } finally {
    await worker.fechar();
  }
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-981-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const porta = await reservarUmaPorta(pasta);
  const navegador = await abrirOChromium({ pasta, portaDoWorker: porta, dominio: DOMINIO });
  try {
    await navegador.sw.evaluate(dados => chrome.storage.local.set(dados), INGLES_NO_LIMITE_RUSSO_DESLIGADO_E_VOCABULARIO_SEM_O_ANKI());
    const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl'), porta });
    try {
      await doisCliquesChegamAoWorker(navegador, worker);
    } finally {
      await worker.fechar();
    }
    const bolha = await semWorkerFicamGuardados(navegador);
    await tentarAgoraEsvaziaAFila(bolha, { pasta, porta });
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await navegador.fechar();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
