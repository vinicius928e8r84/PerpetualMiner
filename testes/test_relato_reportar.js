'use strict';

const assert = require('assert');
const { carregarCatalogo } = require('../scripts/voz-do-catalogo.js');
const { carregarORelato } = require('./apoio-do-relato');

const catalogo = carregarCatalogo();
const raiz = carregarORelato(['relato-envio', 'relato-fila', 'relato-guardado', 'relato-aviso', 'relato-captura']);
raiz.CATALOGO_DA_VOZ = catalogo;
delete raiz.textoDaVoz;
require('../lib/voz/texto.js');
globalThis.chrome.runtime = { getManifest: () => ({ version: '5.0.1' }) };
require('../lib/relato-reportar.js');
const { Reportar, RelatoFila, RelatoMontagem, textoDaVoz } = globalThis.PerpetualMiner;

const AGORA = Date.UTC(2026, 11, 17, 12, 0, 0);
const INSTALACAO = '11111111-2222-4333-8444-555555555555';
const AMBIENTE = { janela: { largura: 1280, altura: 800 }, tema: 'escuro' };
const textos = { do: 'voz' };

function criarMundo(extras = {}) {
  const mundo = { eventos: [], avisos: [], pedidos: [], caixinhas: [], consentiu: false, armazenado: {}, ouvintes: [], resposta: { ok: true, desfecho: { resultado: 'enviado', url: null } } };
  const anota = nome => mundo.eventos.push(nome);
  const reportar = Reportar.criar({
    armazenamento: { get: async chaves => { anota('armazenamento'); return Array.isArray(chaves) ? mundo.armazenado : { ...chaves, ...mundo.armazenado }; } },
    aoFundo: async pedido => { anota('fundo'); mundo.pedidos.push(pedido); if (mundo.resposta instanceof Error) throw mundo.resposta; return mundo.resposta; },
    aoMudarOArmazenamento: ouvinte => mundo.ouvintes.push(ouvinte),
    gravado: { instalacao: async () => INSTALACAO, consentiu: async () => { anota('consentimento'); return mundo.consentiu; }, consentir: async () => { mundo.consentiu = true; anota('consentir'); } },
    pedirCaptura: async () => { anota('captura'); return mundo.captura ?? null; },
    lerLog: async () => ({ trilha: [] }),
    caixinha: {
      textosDaVoz: () => ({ ...textos, de: 'normal' }),
      textosDoSiteSemSuporte: () => ({ ...textos, de: 'sem-suporte' }),
      abrir: argumentos => { anota('caixinha'); mundo.caixinhas.push(argumentos); },
    },
    avisar: (titulo, opcoes) => mundo.avisos.push({ titulo, opcoes }),
    ambiente: () => AMBIENTE,
    agora: () => AGORA,
    ...extras,
  });
  return { mundo, reportar };
}

const corpoEnviado = mundo => mundo.pedidos[0].relato;

async function aSequenciaInteiraComCaptura() {
  const { mundo, reportar } = criarMundo();
  mundo.captura = 'data:image/jpeg;base64,/9j/4AAQ';
  await reportar.abrir({ tela: 'minerar-foto', por: 'atalho', codigo: 'FOT-11', captura: true, campos: () => { mundo.eventos.push('campos'); return { fotos: [] }; } });
  assert.deepStrictEqual(mundo.eventos, ['captura', 'campos', 'consentimento', 'caixinha'], 'a ordem: capturar, ler o que a tela vê, ler o consentimento, abrir a caixinha');
  assert.strictEqual(mundo.caixinhas[0].consentido, false);
  assert.strictEqual(mundo.caixinhas[0].textos.de, 'normal');
  await mundo.caixinhas[0].aoConsentir();
  assert.strictEqual(mundo.consentiu, true, 'consentir grava o consentimento');
  await mundo.caixinhas[0].aoEnviar('não abre', []);
  const corpo = corpoEnviado(mundo);
  assert.strictEqual(mundo.pedidos[0].type, RelatoFila.MENSAGEM.ENVIAR);
  assert.strictEqual(corpo.instalacao, INSTALACAO);
  assert.strictEqual(corpo.descricao, 'não abre');
  assert.deepStrictEqual([corpo.publico.tela, corpo.publico.por, corpo.publico.codigo], ['minerar-foto', 'atalho', 'FOT-11']);
  assert.deepStrictEqual([corpo.publico.versao, corpo.publico.tema, corpo.publico.janela], ['5.0.1', 'escuro', { largura: 1280, altura: 800 }]);
  assert.deepStrictEqual(corpo.publico.fotos, { quantas: 0, itens: [] }, 'o que a tela viu entra no relato');
  assert.strictEqual(corpo.privado.captura, mundo.captura, 'a captura de antes da caixinha vai no relato');
  assert.deepStrictEqual(mundo.avisos, [{ titulo: 'Relato enviado', opcoes: { ligacao: null } }]);
}

async function semCapturaOQueATelaViuEAsFontesEntramNoRelato() {
  const { mundo, reportar } = criarMundo();
  mundo.consentiu = true;
  await reportar.abrir({ tela: 'popup', campos: () => ({ popup: { quadrosDaMineracao: { en: 'ligada', ru: null }, aviso: null } }), fontes: async armazenamento => { mundo.leuArmazenamento = armazenamento; return { conexao: { respondeu: true, versao: '1.2.3' } }; } });
  assert.deepStrictEqual(mundo.eventos, ['consentimento', 'caixinha'], 'sem captura, nada é capturado');
  assert.strictEqual(mundo.caixinhas[0].consentido, true);
  mundo.armazenado = { pm_boas_vindas: { concluida: true } };
  await mundo.caixinhas[0].aoEnviar('', []);
  const corpo = corpoEnviado(mundo);
  assert.deepStrictEqual(mundo.leuArmazenamento, mundo.armazenado, 'a tela recebe o armazenamento que o módulo leu na hora de enviar');
  assert.strictEqual(corpo.publico.conexao.versao, '1.2.3', 'as fontes da tela entram no relato');
  assert.strictEqual(corpo.publico.boasVindas.terminou, true, 'o armazenamento entra no relato');
  assert.strictEqual(corpo.publico.por, 'lugar-fixo', 'sem dizer de onde veio, é o lugar fixo');
  assert.strictEqual(corpo.publico.popup.quadrosDaMineracao.en, 'ligada');
  assert.strictEqual(corpo.privado.captura, undefined, 'sem captura, o relato não leva imagem');
}

async function osTextosDoSiteSemSuporte() {
  const { mundo, reportar } = criarMundo();
  await reportar.abrir({ tela: 'popup', por: 'site-sem-suporte' });
  assert.strictEqual(mundo.caixinhas[0].textos.de, 'sem-suporte', 'o site sem suporte tem os textos dele');
}

async function umSegundoReportarComCapturaNaoFazNada() {
  const { mundo, reportar } = criarMundo();
  let terminar;
  let pedidas = 0;
  const lenta = criarMundo({ pedirCaptura: () => { pedidas += 1; return pedidas === 1 ? new Promise(resolve => { terminar = resolve; }) : Promise.resolve(null); } });
  const primeira = lenta.reportar.abrir({ tela: 'painel/frases', captura: true });
  const segunda = lenta.reportar.abrir({ tela: 'painel/frases', captura: true });
  assert.strictEqual(primeira, segunda, 'um segundo Reportar com captura, enquanto o primeiro corre, não faz nada');
  terminar(null);
  await primeira;
  assert.strictEqual(pedidas, 1);
  assert.strictEqual(lenta.mundo.caixinhas.length, 1);
  await lenta.reportar.abrir({ tela: 'painel/frases', captura: true });
  assert.strictEqual(pedidas, 2, 'terminado o primeiro, o próximo vale');
  await Promise.all([reportar.abrir({ tela: 'popup' }), reportar.abrir({ tela: 'popup' })]);
  assert.strictEqual(mundo.caixinhas.length, 2, 'sem captura, cada clique abre a sua caixinha, como no popup de sempre');
}

async function seAMontagemFalhaNadaSai() {
  const { mundo, reportar } = criarMundo({ lerLog: async () => { throw new Error('log quebrou'); } });
  await reportar.abrir({ tela: 'popup' });
  await mundo.caixinhas[0].aoEnviar('x', []);
  assert.deepStrictEqual(mundo.pedidos, [], 'se a montagem falha, nada sai');
  assert.deepStrictEqual(mundo.avisos, [{ titulo: 'Não deu para enviar agora', opcoes: { tom: 'erro' } }]);
}

async function aTelaPodeVirDeUmaFuncao() {
  const { mundo, reportar } = criarMundo();
  await reportar.abrir({ tela: () => 'painel/anki', por: 'atalho' });
  await mundo.caixinhas[0].aoEnviar('x', []);
  assert.strictEqual(corpoEnviado(mundo).publico.tela, 'painel/anki', 'a tela pode vir de uma função, lida na hora de enviar');
}

async function aFilaAcompanhadaMudaSoQuandoAContagemMuda() {
  const { mundo, reportar } = criarMundo();
  const vistos = [];
  reportar.acompanharAFila(quantos => vistos.push(quantos));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepStrictEqual(vistos, [], 'fila vazia ao começar: nada a desenhar');
  const [ouvinte] = mundo.ouvintes;
  const fila = n => ({ relatos: Array.from({ length: n }, (_, i) => ({ id: `r${i}`, corpo: {} })), esperarAte: null });
  ouvinte({ [RelatoFila.CHAVE]: { newValue: fila(2) } }, 'local');
  ouvinte({ [RelatoFila.CHAVE]: { newValue: fila(2) } }, 'local');
  ouvinte({ [RelatoFila.CHAVE]: { newValue: fila(5) } }, 'sync');
  ouvinte({ outra_chave: { newValue: 1 } }, 'local');
  ouvinte({ [RelatoFila.CHAVE]: { newValue: fila(0) } }, 'local');
  ouvinte({ [RelatoFila.CHAVE]: { newValue: 'lixo' } }, 'local');
  assert.deepStrictEqual(vistos, [2, 0], 'só muda o que a tela desenha quando a contagem muda, e só na fila do armazenamento local');
}

async function aFilaJaGuardadaApareceAoAbrir() {
  const { mundo, reportar } = criarMundo();
  mundo.armazenado = { [RelatoFila.CHAVE]: { relatos: [{ id: 'a', corpo: {} }, { id: 'b', corpo: {} }, { id: 'c', corpo: {} }], esperarAte: null } };
  const vistos = [];
  reportar.acompanharAFila(quantos => vistos.push(quantos));
  await new Promise(resolve => setImmediate(resolve));
  assert.deepStrictEqual(vistos, [3], 'a fila que já estava guardada aparece ao abrir a tela');
}

async function tentarAgoraNaoQuebraSemOFundo() {
  const { mundo, reportar } = criarMundo();
  await reportar.tentarAgora();
  assert.deepStrictEqual(mundo.pedidos, [{ type: RelatoFila.MENSAGEM.TENTAR_AGORA }]);
  mundo.resposta = new Error('sem service worker');
  assert.strictEqual(await reportar.tentarAgora(), null, 'tentar agora sem service worker não quebra a tela');
}

async function oAvisoDeCadaDesfecho() {
  const desfechos = [
    [{ resultado: 'enviado', url: 'https://github.com/o/r/issues/7' }, { titulo: 'Relato enviado', opcoes: { ligacao: { rotulo: 'Ver', href: 'https://github.com/o/r/issues/7' } } }],
    [{ resultado: 'emRevisao' }, { titulo: 'Relato enviado', opcoes: { ligacao: null } }],
    [{ resultado: 'guardado', esperarAte: null }, { titulo: 'Relato guardado. Sai sozinho quando a internet voltar.', opcoes: { ligacao: null } }],
    [{ resultado: 'limite' }, { titulo: 'Não deu para enviar agora', opcoes: { tom: 'erro' } }],
    [{ resultado: 'indisponivel' }, { titulo: 'Não deu para enviar agora', opcoes: { tom: 'erro' } }],
  ];
  for (const [desfecho, esperado] of desfechos) {
    const { mundo, reportar } = criarMundo();
    mundo.resposta = { ok: true, desfecho };
    await reportar.abrir({ tela: 'popup' });
    await mundo.caixinhas[0].aoEnviar('x', []);
    assert.deepStrictEqual(mundo.avisos, [esperado], `o aviso de ${desfecho.resultado}`);
  }
}

async function semRespostaDoFundoOAvisoEDeErro() {
  for (const resposta of [{ ok: false }, null, new Error('sem service worker')]) {
    const { mundo, reportar } = criarMundo();
    mundo.resposta = resposta;
    await reportar.abrir({ tela: 'popup' });
    await mundo.caixinhas[0].aoEnviar('x', []);
    assert.deepStrictEqual(mundo.avisos, [{ titulo: 'Não deu para enviar agora', opcoes: { tom: 'erro' } }], 'sem resposta do fundo, o aviso é de erro');
  }
}


(async () => {
  for (const cenario of [aSequenciaInteiraComCaptura, semCapturaOQueATelaViuEAsFontesEntramNoRelato, osTextosDoSiteSemSuporte, umSegundoReportarComCapturaNaoFazNada, seAMontagemFalhaNadaSai, aTelaPodeVirDeUmaFuncao, aFilaAcompanhadaMudaSoQuandoAContagemMuda, aFilaJaGuardadaApareceAoAbrir, tentarAgoraNaoQuebraSemOFundo, oAvisoDeCadaDesfecho, semRespostaDoFundoOAvisoEDeErro]) await cenario();
  assert.strictEqual(RelatoMontagem.ambienteDoContexto({ janela: AMBIENTE.janela, tema: 'claro' }).versao, '5.0.1');
  assert.strictEqual(textoDaVoz('REL-04.enviado'), 'Relato enviado');
  console.log('ok: o Reportar guarda a sequência (capturar, consentir, montar, enviar, avisar) e a fila de guardados para as três telas');
})().catch(falha => { console.error(falha); process.exit(1); });
