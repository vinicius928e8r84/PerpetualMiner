'use strict';

const assert = require('assert');
const { spawnSync } = require('child_process');
const { RAIZ, carregar, gerador, propriedade, semTravar, LINHAS_DE_100_MIL_LETRAS } = require('./apoio-do-texto-gerado.js');

const { ConversaComOAnki, TermosDaLinha, Mineracao } = carregar(['lib/idioma.js', 'lib/mineracao.js', 'lib/pedido-ao-anki.js', 'lib/palavra-em-duvida.js', 'lib/termos-da-linha.js']);

const plano = valor => JSON.parse(JSON.stringify(valor));
const chaveDaLinha = (lang, texto) => `${lang}\n${texto.replace(/\s+/g, ' ').trim().toLowerCase()}`;

function montar(responder, teto) {
  const idas = [];
  const transporte = async pedido => {
    idas.push(plano(pedido.corpo));
    return responder(pedido.corpo);
  };
  const conversa = ConversaComOAnki.criar({ endereco: 'http://127.0.0.1:1', transporte, sinalDoPrazo: () => null });
  return { idas, termos: TermosDaLinha.criar({ conversa, teto }) };
}

const TERMO = Object.freeze({ posicoes: [0], tipo: 'palavra', comum: true });

function memoriaEsperada(teto) {
  const guardadas = [];
  return (chave, fica) => {
    if (guardadas.includes(chave)) return false;
    guardadas.push(chave);
    if (guardadas.length > teto) guardadas.shift();
    if (!fica) guardadas.pop();
    return true;
  };
}

function sortearPergunta(g, linhas) {
  const lang = g.um(['en', 'ru']);
  const base = g.um(linhas);
  return { lang, texto: g.chance(0.5) ? ` ${base.replace(/ /g, '  \t')}\n` : base };
}

const vaiAoAnki = texto => texto.trim() !== '' && texto.length <= 500;

async function aMemoriaDeLinhasSegueOModelo(semente) {
  const g = gerador(semente);
  const teto = 1 + g.inteiro(4);
  const linhas = g.vezes(5, () => g.texto(6)).concat('Put it up');
  let falha = false;
  const { idas, termos } = montar(() => (falha ? { status: 502, texto: '{}' } : { status: 200, texto: JSON.stringify({ termos: [TERMO] }) }), teto);
  const perguntaNova = memoriaEsperada(teto);
  for (let passo = 0; passo < 30; passo++) {
    const { lang, texto } = sortearPergunta(g, linhas);
    falha = g.chance(0.3);
    const vai = vaiAoAnki(texto);
    const respondida = vai && !falha;
    const nova = perguntaNova(chaveDaLinha(lang, texto), respondida);
    const antes = idas.length;
    const resposta = plano(await termos.perguntar(lang, texto));
    const onde = `semente ${semente}, passo ${passo}, linha ${JSON.stringify(texto)}`;
    assert.strictEqual(idas.length - antes, Number(nova && vai), `${onde}: idas ao Anki`);
    assert.deepStrictEqual(resposta, nova && !respondida ? null : [TERMO], onde);
  }
}

const sortearValor = (g, fundo = 0) => g.um([
  () => null, () => g.chance(0.5), () => g.inteiro(9) - 3, () => 1.5, () => g.texto(3), () => g.um(['palavra', 'nome']),
  () => (fundo > 1 ? [] : g.vezes(3, () => sortearValor(g, fundo + 1))),
  () => (fundo > 1 ? {} : { posicoes: sortearValor(g, fundo + 1), tipo: sortearValor(g, fundo + 1), comum: sortearValor(g, fundo + 1) }),
])();

const TIPOS = Object.freeze(['palavra', 'phrasal_verb', 'expressao', 'giria', 'nome']);
const quaseCerto = (g, certo) => (g.chance(0.15) ? sortearValor(g) : certo());
const sortearTermo = g => ({
  posicoes: quaseCerto(g, () => g.vezes(3, () => quaseCerto(g, () => g.inteiro(4)))),
  tipo: quaseCerto(g, () => g.um(TIPOS)),
  comum: quaseCerto(g, () => g.chance(0.5)),
});

const respostas = [];
let termosLidos = 0;

function respostaTortaViraNull(g, anotar) {
  const corpo = anotar(g.chance(0.2) ? g.texto(8) : JSON.stringify(g.chance(0.7) ? { termos: g.vezes(3, () => quaseCerto(g, () => sortearTermo(g))) } : sortearValor(g)));
  const { termos } = montar(() => ({ status: g.um([200, 200, 400, 502]), texto: corpo }));
  respostas.push(termos.perguntar('en', 'a b').then(lidos => {
    if (lidos === null) return;
    termosLidos += lidos.length;
    for (const termo of plano(lidos)) {
      assert.deepStrictEqual(Object.keys(termo), ['posicoes', 'tipo', 'comum'], corpo);
      assert.ok(Array.isArray(termo.posicoes) && termo.posicoes.every(Number.isInteger), corpo);
      assert.ok(TIPOS.includes(termo.tipo), corpo);
      assert.strictEqual(typeof termo.comum, 'boolean', corpo);
    }
  }));
}

const DO_PYTHON = `
import json, sys, unicodedata
sys.path.insert(0, sys.argv[1])
from complemento.termos_da_linha import palavras_da_linha
def da_linha(linha):
    conhecida = all(unicodedata.category(c) != "Cn" for c in linha)
    return palavras_da_linha(" ".join(linha.split())) if conhecida else None
json.dump([da_linha(linha) for linha in json.load(sys.stdin.buffer)], sys.stdout)
`;

function asDuasPontasContamAsMesmasPalavras() {
  const g = gerador(Number(process.env.PM_SEMENTE || 1));
  const linhas = Array.from({ length: Math.ceil(3000 * Math.min(100, Number(process.env.PM_CASOS || 1))) }, () => g.texto());
  const python = spawnSync(process.env.PYTHON || 'python3', ['-c', DO_PYTHON, RAIZ], { input: JSON.stringify(linhas), encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  assert.strictEqual(python.status, 0, python.stderr || String(python.error));
  const doServidor = JSON.parse(python.stdout);
  let comparadas = 0;
  linhas.forEach((linha, i) => {
    if (doServidor[i] === null) return;
    const daExtensao = plano(Mineracao.tokenizar(linha).filter(token => token.isWord).map(token => token.text));
    assert.deepStrictEqual(doServidor[i], daExtensao, JSON.stringify(linha));
    comparadas++;
  });
  return comparadas;
}

async function nadaTravaCom100MilLetras() {
  const { idas, termos } = montar(() => ({ status: 200, texto: '{"termos":[]}' }));
  for (const [nome, linha] of Object.entries(LINHAS_DE_100_MIL_LETRAS)) {
    assert.strictEqual(await semTravar(`perguntar ${nome}`, () => termos.perguntar('en', linha)), null, nome);
  }
  assert.deepStrictEqual(idas, [], 'linha com mais de 500 letras não vai ao Anki');
}

(async () => {
  const sequencias = Math.ceil(300 * Number(process.env.PM_CASOS || 1));
  const primeira = Number(process.env.PM_SEMENTE || 1) * 1000003;
  for (let i = 0; i < sequencias; i++) await aMemoriaDeLinhasSegueOModelo((primeira + i) >>> 0);
  const tortas = propriedade('resposta torta vira null', 1500, respostaTortaViraNull);
  await Promise.all(respostas);
  assert.ok(termosLidos >= tortas / 30, `só ${termosLidos} Termos conferidos em ${tortas} respostas tortas`);
  const linhas = asDuasPontasContamAsMesmasPalavras();
  await nadaTravaCom100MilLetras();
  console.log(`ok: ${sequencias} sequências de 30 perguntas, ${tortas} respostas tortas e ${linhas} linhas divididas pelas duas pontas`);
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
