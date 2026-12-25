'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { webcrypto } = require('crypto');

const { ENDERECO, criarConexao, resposta, igual } = require('../e2e/pagina-de-mentira-do-pareamento');
const { NAVEGADORES, provaDaRevogacao } = require('../e2e/pareamento-de-teste');

const FONTES = ['pedido-ao-anki.js', 'pareamento.js'].map(arquivo => fs.readFileSync(path.join(__dirname, '..', 'lib', arquivo), 'utf8'));

// Promessa que nunca resolve encerra o Node com código 0: sem isto o teste passaria calado.
let terminou = false;
process.on('exit', () => {
  if (terminou) return;
  console.error('o teste parou no meio: uma promessa nunca resolveu');
  process.exitCode = 1;
});

// Recusa o que o IndexedDB de verdade recusa: modo desconhecido e recriar uma loja que já existe.
function criarBanco({ instalado = false } = {}) {
  const banco = { versao: instalado ? 1 : 0, lojas: new Map(instalado ? [['conexao', new Map()]] : []), abertas: 0, falha: null };
  const depois = fazer => setTimeout(fazer, 1);
  const transacao = (nome, modo) => {
    if (modo !== 'readonly' && modo !== 'readwrite') throw new TypeError(`modo inválido: ${modo}`);
    const dados = banco.lojas.get(nome);
    const t = { error: null };
    const pedido = fazer => {
      const p = { result: undefined };
      depois(() => {
        const falha = banco.falha?.modo === modo && banco.falha;
        if (falha) {
          t.error = new Error(`a transação deu ${falha.evento}`);
          return t[`on${falha.evento}`]?.();
        }
        p.result = fazer();
        p.onsuccess?.();
        depois(() => t.oncomplete?.());
      });
      return p;
    };
    t.objectStore = () => ({
      get: chave => pedido(() => dados.get(chave)),
      put: (valor, chave) => pedido(() => { dados.set(chave, valor); return chave; }),
      delete: chave => pedido(() => { dados.delete(chave); }),
    });
    return t;
  };
  banco.indexedDB = {
    open(_, versao) {
      const abertura = { result: null, error: null };
      depois(() => {
        if (banco.falha?.modo === 'abrir') {
          abertura.error = new Error('o banco não abriu');
          return abertura.onerror?.();
        }
        abertura.result = {
          createObjectStore(nome) {
            if (banco.lojas.has(nome)) throw new Error('a loja já existe');
            banco.lojas.set(nome, new Map());
          },
          transaction: transacao,
          close: () => { banco.abertas--; },
        };
        banco.abertas++;
        if (versao > banco.versao) {
          banco.versao = versao;
          abertura.onupgradeneeded?.();
        }
        abertura.onsuccess?.();
      });
      return abertura;
    },
  };
  return banco;
}

function carregar(conexao, banco = criarBanco(), marcas = [{ brand: 'Chromium' }, { brand: 'Google Chrome' }]) {
  const contexto = vm.createContext({
    fetch: (url, opcoes) => conexao.fetch(url, opcoes), indexedDB: banco.indexedDB, crypto: webcrypto,
    TextEncoder, TextDecoder, atob, btoa, AbortSignal, JSON, Uint8Array, setTimeout, navigator: { userAgentData: { brands: marcas } },
  });
  contexto.globalThis = contexto;
  for (const fonte of FONTES) vm.runInContext(fonte, contexto);
  const { PedidoAoAnki, PareamentoComOAnki: Pareamento, ConversaComOAnki } = contexto.PerpetualMiner;
  return { PedidoAoAnki, Pareamento, pedir: ConversaComOAnki.criar({ endereco: ENDERECO }).pedir, banco };
}

async function guardada(navegador = 'primeiro') {
  const { cliente, segredo } = NAVEGADORES[navegador];
  const chave = await webcrypto.subtle.importKey('raw', Buffer.from(segredo, 'base64'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return { cliente, chave };
}

async function pareada(conexao = criarConexao()) {
  const banco = criarBanco({ instalado: true });
  banco.lojas.get('conexao').set('credencial', await guardada());
  return { conexao, banco, pagina: carregar(conexao, banco) };
}

async function parear(pagina, conexao) {
  conexao.pareamento.sortearCodigo('K7M4PX');
  await pagina.Pareamento.comecar(ENDERECO);
  return pagina.Pareamento.concluir(ENDERECO, 'K7M-4PX');
}

async function oBancoDaVersaoInstaladaContinuaLegivel() {
  const { pagina, banco } = await pareada();
  assert.strictEqual((await pagina.Pareamento.lerACredencial()).cliente, NAVEGADORES.primeiro.cliente);
  assert.strictEqual(banco.abertas, 0, 'a leitura fecha o banco');
}

async function falhaDoBancoApareceParaQuemPediu() {
  const { pagina, banco } = await pareada();
  for (const [falha, mensagem] of [
    [{ modo: 'abrir' }, 'o banco não abriu'],
    [{ modo: 'readonly', evento: 'error' }, 'a transação deu error'],
    [{ modo: 'readonly', evento: 'abort' }, 'a transação deu abort'],
  ]) {
    banco.falha = falha;
    await assert.rejects(pagina.Pareamento.lerACredencial(), { message: mensagem }, mensagem);
  }
}

async function segredoQueNaoFoiGravadoNaoContaComoPareado() {
  const conexao = criarConexao({ navegadores: [] });
  const pagina = carregar(conexao);
  pagina.banco.falha = { modo: 'readwrite', evento: 'abort' };
  igual(await parear(pagina, conexao), { erro: 'falhou' });
}

async function revogacaoNaoApagaOPareamentoNovo() {
  const conexao = criarConexao();
  const { banco, pagina } = await pareada(conexao);
  const nova = await guardada('segundo');
  conexao.fetch = async (_, opcoes) => {
    banco.lojas.get('conexao').set('credencial', nova);
    const { desafio } = JSON.parse(opcoes.body);
    return resposta(401, { error: 'pairing_revoked', prova: provaDaRevogacao(NAVEGADORES.primeiro.segredo, desafio) });
  };
  await pagina.Pareamento.provar(ENDERECO);
  assert.strictEqual((await pagina.Pareamento.lerACredencial()).cliente, nova.cliente, 'outra página já pareou de novo');
}

async function cadaOuvinteSoOuveMudancaEPodeSair() {
  const { pagina } = await pareada();
  const ouvidos = { a: [], b: [], c: [] };
  const [sairA, sairB] = ['a', 'b', 'c'].map(nome => pagina.Pareamento.aoMudar(estado => ouvidos[nome].push(estado)));
  await pagina.Pareamento.provar(ENDERECO);
  await pagina.Pareamento.provar(ENDERECO);
  igual(ouvidos, { a: ['pareada'], b: ['pareada'], c: ['pareada'] }, 'o mesmo estado não avisa duas vezes');

  sairA();
  sairA();
  pagina.Pareamento.marcarNaoConfirmada();
  igual(ouvidos, { a: ['pareada'], b: ['pareada', 'nao_confirmada'], c: ['pareada', 'nao_confirmada'] }, 'sair duas vezes não tira os outros');

  sairB();
  await pagina.Pareamento.provar(ENDERECO);
  igual([ouvidos.b.length, ouvidos.c.length], [2, 3]);
}

async function pedidoQueNaoSaiNaoTravaOProximo() {
  const conexao = criarConexao({ navegadores: [] });
  const pagina = carregar(conexao);
  const antes = await pagina.pedir(pagina.PedidoAoAnki.estadoDaIA());
  assert.strictEqual(antes.status, 401);
  igual(await parear(pagina, conexao), { ok: true });
  assert.strictEqual((await pagina.pedir(pagina.PedidoAoAnki.estadoDaIA())).status, 200);
}

async function comecarSoValeComOkDaConexao() {
  for (const dada of [[500, { ok: true }], [200, { ok: false }], [200, null]]) {
    const conexao = criarConexao();
    conexao.fetch = async () => resposta(...dada);
    igual(await carregar(conexao).Pareamento.comecar(ENDERECO), { erro: 'falhou' }, JSON.stringify(dada));
  }
}

async function oNomeDoNavegadorQueVaiParaOAnki() {
  for (const [marcas, esperado] of [
    [[{ brand: 'Not A;Brand' }, { brand: 'Chromium' }], 'Navegador'],
    [[{ brand: 'N'.repeat(70) }], 'N'.repeat(60)],
  ]) {
    const conexao = criarConexao({ navegadores: [] });
    await parear(carregar(conexao, criarBanco(), marcas), conexao);
    const enviado = JSON.parse(conexao.vistos.find(visto => visto.caminho === '/pareamento/concluir').corpo);
    assert.ok(Object.values(enviado).includes(esperado), `${esperado} em ${JSON.stringify(enviado)}`);
  }
}

async function cadaIdaTemPrazo() {
  const prazos = [];
  const comPrazo = AbortSignal.timeout.bind(AbortSignal);
  AbortSignal.timeout = ms => { prazos.push(ms); return comPrazo(ms); };
  try {
    const conexao = criarConexao({ navegadores: [] });
    const pagina = carregar(conexao);
    await pagina.Pareamento.provar(ENDERECO);
    await pagina.Pareamento.comecar(ENDERECO);
    assert.deepStrictEqual(prazos, [3000, 8000]);
  } finally {
    AbortSignal.timeout = comPrazo;
  }
}

(async () => {
  await oBancoDaVersaoInstaladaContinuaLegivel();
  await falhaDoBancoApareceParaQuemPediu();
  await segredoQueNaoFoiGravadoNaoContaComoPareado();
  await revogacaoNaoApagaOPareamentoNovo();
  await cadaOuvinteSoOuveMudancaEPodeSair();
  await pedidoQueNaoSaiNaoTravaOProximo();
  await comecarSoValeComOkDaConexao();
  await oNomeDoNavegadorQueVaiParaOAnki();
  await cadaIdaTemPrazo();
  terminou = true;
  console.log('test_pareamento_banco_fila_e_ouvintes: ok');
})().catch(falha => {
  console.error(falha);
  process.exit(1);
});
