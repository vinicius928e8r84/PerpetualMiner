'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const lerDaLib = arquivo => fs.readFileSync(path.join(__dirname, '..', 'lib', arquivo), 'utf8');
const comoValor = valor => JSON.parse(JSON.stringify(valor));

function carregarAConexao(responder, { relogio = {}, pareamento = null, aoMandar = async () => {} } = {}) {
  const pedidos = [];
  const mensagens = [];
  const aoMudarOStorage = [];
  const contexto = vm.createContext({
    AbortSignal,
    ...relogio,
    chrome: {
      runtime: { sendMessage: mensagem => { mensagens.push(comoValor(mensagem)); return aoMandar(); } },
      storage: {
        local: { get: async padroes => ({ ...padroes }), set: async () => {} },
        onChanged: { addListener: ouvinte => aoMudarOStorage.push(ouvinte) },
      },
    },
  });
  contexto.globalThis = contexto;
  vm.runInContext(lerDaLib('pedido-ao-anki.js'), contexto);
  const raiz = contexto.PerpetualMiner;
  raiz.ConversaComOAnki = {
    ...raiz.ConversaComOAnki,
    async pedir(pedido, opcoes) {
      pedidos.push({ pedido: comoValor(pedido), opcoes: comoValor(opcoes) });
      return responder();
    },
  };
  if (pareamento) raiz.PareamentoComOAnki = { aoMudar() {}, provar: async () => ({ estado: pareamento }) };
  vm.runInContext(lerDaLib('conexao-anki.js'), contexto);
  const avisar = (mudancas, area = 'local') => {
    for (const ouvinte of aoMudarOStorage) ouvinte(mudancas, area);
  };
  return { ConexaoAnki: raiz.ConexaoAnki, MOTIVO: raiz.ConversaComOAnki.MOTIVO, pedidos, mensagens, avisar };
}

const { MOTIVO } = carregarAConexao(() => ({ ok: true, dados: {} }));

const SEM_NADA = { versao: null, perfil: null, atualizacao: null, outrasCopias: 0 };

const CASOS = [
  ['a saúde inteira', () => ({ ok: true, dados: { versao: '2.4.0', perfil: 'Usuário 1', atualizacao: { estado: 'pronta', versao: '2.5.0', atualizada: '2026-11-01' } } }),
    'ligada', { versao: '2.4.0', perfil: 'Usuário 1', atualizacao: { estado: 'pronta', versao: '2.5.0', atualizada: '2026-11-01' }, outrasCopias: 0 }],
  ['outra pasta do PerpetualMiner no Anki', () => ({ ok: true, dados: { versao: '2.4.0', outrasCopias: 2 } }), 'ligada', { ...SEM_NADA, versao: '2.4.0', outrasCopias: 2 }],
  ['a contagem que não é um número inteiro positivo vira 0', () => ({ ok: true, dados: { outrasCopias: '2' } }), 'ligada', SEM_NADA],
  ['a contagem negativa ou quebrada vira 0', () => ({ ok: true, dados: { outrasCopias: -1 } }), 'ligada', SEM_NADA],
  ['texto vazio e o que não é texto viram null', () => ({ ok: true, dados: { versao: '', perfil: 3, atualizacao: 'pronta' } }), 'ligada', SEM_NADA],
  ['sem corpo', () => ({ ok: true, dados: null }), 'ligada', SEM_NADA],
  ['corpo que não é objeto', () => ({ ok: true, dados: 'ok' }), 'ligada', SEM_NADA],
  ['a atualização sem os campos em texto', () => ({ ok: true, dados: { versao: '2.4.0', atualizacao: { estado: 5, versao: '', atualizada: null } } }),
    'ligada', { versao: '2.4.0', perfil: null, atualizacao: { estado: null, versao: null, atualizada: null }, outrasCopias: 0 }],
  ['a atualização numa lista', () => ({ ok: true, dados: { atualizacao: [] } }), 'ligada', { ...SEM_NADA, atualizacao: { estado: null, versao: null, atualizada: null } }],
  ['a atualização nula', () => ({ ok: true, dados: { perfil: 'P', atualizacao: null } }), 'ligada', { ...SEM_NADA, perfil: 'P' }],
  ['a atualização falsa', () => ({ ok: true, dados: { atualizacao: 0 } }), 'ligada', SEM_NADA],
  ['a resposta fora do formato ainda conta como ligada', () => ({ ok: false, motivo: MOTIVO.INVALIDA, dados: { versao: '1.0' } }),
    'ligada', { ...SEM_NADA, versao: '1.0' }],
  ['a resposta fora do formato sem corpo', () => ({ ok: false, motivo: MOTIVO.INVALIDA, dados: null }), 'ligada', SEM_NADA],
  ['sem resposta', () => ({ ok: false, motivo: MOTIVO.SEM_RESPOSTA, dados: null }), 'desligada', null],
  ['recusada com corpo', () => ({ ok: false, motivo: MOTIVO.RECUSADO, dados: { versao: '9.9' } }), 'desligada', null],
  ['a parear', () => ({ ok: false, motivo: MOTIVO.A_PAREAR, dados: { versao: '9.9' } }), 'desligada', null],
  ['o pedido estoura', () => { throw new Error('rede'); }, 'desligada', null],
  ['o desfecho vazio', () => null, 'desligada', null],
];

async function aSaudeSaiDaRespostaDoHealth() {
  for (const [nome, responder, situacao, saude] of CASOS) {
    const { ConexaoAnki, pedidos } = carregarAConexao(responder);
    assert.strictEqual(await ConexaoAnki.conferir(), situacao, `a situação: ${nome}`);
    assert.deepStrictEqual(comoValor(ConexaoAnki.saude()), saude, `a saúde: ${nome}`);
    assert.deepStrictEqual(pedidos, [{ pedido: { metodo: 'GET', caminho: '/health', semAssinatura: true }, opcoes: { prazoMs: 3000 } }],
      `o pedido de saúde, com o prazo de ${ConexaoAnki.TEMPO_DA_RESPOSTA} ms: ${nome}`);
  }
}

const JA_CONECTOU = 'pm_anki_ja_conectou';

const MUDANCAS_DO_JA_CONECTOU = [
  ['no storage sync não conta', { [JA_CONECTOU]: { newValue: true } }, 'sync', false, 0],
  ['outra chave não conta', { pm_outra: { newValue: true } }, 'local', false, 0],
  ['gravado em outra aba', { [JA_CONECTOU]: { newValue: true } }, 'local', true, 1],
  ['gravado de novo não avisa', { [JA_CONECTOU]: { newValue: true } }, 'local', true, 0],
  ['um valor que não é true nem false não conta', { [JA_CONECTOU]: { newValue: 'sim' } }, 'local', true, 0],
  ['apagado não conta', { [JA_CONECTOU]: { newValue: undefined } }, 'local', true, 0],
  ['esquecido em outra aba', { [JA_CONECTOU]: { newValue: false } }, 'local', false, 1],
  ['esquecido de novo não avisa', { [JA_CONECTOU]: { newValue: false } }, 'local', false, 0],
];

async function oJaConectouSegueOStorage() {
  const { ConexaoAnki, avisar } = carregarAConexao(() => ({ ok: false, motivo: MOTIVO.SEM_RESPOSTA }));
  await ConexaoAnki.pronta;
  const vistas = [];
  ConexaoAnki.acompanhar(situacao => vistas.push(situacao));
  for (const [nome, mudancas, area, jaConectou, avisos] of MUDANCAS_DO_JA_CONECTOU) {
    const antes = vistas.length;
    avisar(mudancas, area);
    assert.strictEqual(ConexaoAnki.jaConectou(), jaConectou, `já conectou: ${nome}`);
    assert.deepStrictEqual(vistas.slice(antes), Array(avisos).fill('conectando'), `os avisos da situação: ${nome}`);
  }
}

async function aPressaAcertaOIntervaloDasConferencias() {
  const relogios = [];
  const limpos = [];
  const relogio = {
    setInterval: (funcao, ms) => { relogios.push(ms); return relogios.length; },
    clearInterval: id => limpos.push(id),
  };
  const { ConexaoAnki, pedidos } = carregarAConexao(() => ({ ok: true, dados: {} }), { relogio });
  await ConexaoAnki.iniciar({ aCada: ConexaoAnki.INTERVALO });
  assert.deepStrictEqual(relogios, [15000], 'sem pressa, a conferência é a cada 15 s');

  const antes = pedidos.length;
  ConexaoAnki.apressar(true);
  assert.deepStrictEqual(relogios, [15000, 2000], 'com pressa, a cada 2 s');
  assert.ok(pedidos.length > antes, 'com pressa, confere na hora');

  ConexaoAnki.apressar(true);
  assert.strictEqual(relogios.length, 2, 'quem já está com pressa não reinicia o relógio');

  ConexaoAnki.apressar(false);
  assert.deepStrictEqual(relogios, [15000, 2000, 15000], 'sem pressa, volta a cada 15 s');
  assert.strictEqual(limpos.length, 3, 'cada troca limpa o relógio anterior');
}

const LER_O_QUE_FALTA = [{ type: 'VOCABULARIO_LER_O_QUE_FALTA' }];
const PEDIDOS_DO_VOCABULARIO = [
  ['ligada e pareada', { ok: true, dados: {} }, 'pareada', LER_O_QUE_FALTA],
  ['ligada e ainda a parear', { ok: true, dados: {} }, 'a_parear', []],
  ['desligada', { ok: false, motivo: MOTIVO.SEM_RESPOSTA }, 'pareada', []],
];

async function soAConexaoLigadaPedeOVocabularioQueFalta() {
  for (const [nome, resposta, pareamento, esperadas] of PEDIDOS_DO_VOCABULARIO) {
    const { ConexaoAnki, mensagens } = carregarAConexao(() => resposta, { pareamento });
    await ConexaoAnki.conferir();
    await new Promise(resolver => setImmediate(resolver));
    assert.deepStrictEqual(mensagens, esperadas, `o pedido do Vocabulário: ${nome}`);
  }
}

async function aConferenciaNaoEsperaALeituraDoVocabulario() {
  const { ConexaoAnki, mensagens } = carregarAConexao(() => ({ ok: true, dados: {} }), { pareamento: 'pareada', aoMandar: () => new Promise(() => {}) });
  const conferida = ConexaoAnki.conferir();
  const desfecho = await Promise.race([conferida, new Promise(resolver => setTimeout(resolver, 200, 'ainda esperando'))]);
  assert.strictEqual(desfecho, 'ligada', 'a conferência termina com a leitura do Vocabulário ainda presa');
  assert.deepStrictEqual(mensagens, LER_O_QUE_FALTA);
}

async function main() {
  await aSaudeSaiDaRespostaDoHealth();
  await oJaConectouSegueOStorage();
  await aPressaAcertaOIntervaloDasConferencias();
  await soAConexaoLigadaPedeOVocabularioQueFalta();
  await aConferenciaNaoEsperaALeituraDoVocabulario();
  console.log('conexao-anki tests passed');
}

main().catch(erro => {
  console.error(erro);
  process.exit(1);
});
