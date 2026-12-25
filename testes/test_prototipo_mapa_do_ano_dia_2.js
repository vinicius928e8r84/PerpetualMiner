'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const PASTA = path.join(__dirname, '..', 'prototipos', 'mapa-do-ano-dia-2');
const ler = nome => fs.readFileSync(path.join(PASTA, nome), 'utf8');

const contexto = {};
vm.createContext(contexto);
const ANO = vm.runInContext(`${ler('dados.js')};ANO`, contexto);
vm.runInContext(ler('contas.js'), contexto);
const contas = contexto.criarContas(ANO);
const simples = valor => JSON.parse(JSON.stringify(valor));

function somaDireta(de, ate) {
  const dias = Object.entries(ANO.dias).filter(([dia]) => dia >= de && dia <= ate).map(([, registro]) => registro);
  const frases = dias.flatMap(dia => dia.frases);
  return {
    frases: frases.length,
    palavras: new Set(frases.map(frase => frase.termo.toLowerCase())).size,
    videos: new Set(frases.map(frase => frase.video)).size,
    revisados: dias.reduce((soma, dia) => soma + dia.revisados, 0),
  };
}

test('cada período soma o que dados.js tem entre o primeiro e o último dia dele', () => {
  const casos = [
    ['dia', '2026-12-12', '2026-12-12', '2026-12-12'],
    ['semana', '2026-12-12', '2026-12-07', '2026-12-13'],
    ['semana', '2026-12-01', '2026-11-30', '2026-12-06'],
    ['semana', '2026-01-03', '2026-01-03', '2026-01-04'],
    ['mes', '2026-02-10', '2026-02-01', '2026-02-28'],
    ['mes', '2026-12-12', '2026-12-01', '2026-12-31'],
    ['ano', '2026-05-05', '2026-01-03', '2026-12-31'],
  ];
  for (const [tipo, dia, de, ate] of casos) {
    const periodo = contas.periodo(tipo, dia);
    assert.deepEqual(simples(periodo), { de, ate }, `${tipo} de ${dia}`);
    const { frases, palavras, videos, revisados } = contas.resumo(periodo);
    assert.deepEqual({ frases, palavras, videos, revisados }, somaDireta(de, ate), `${tipo} de ${dia}`);
  }
});

test('as partes de um período somam o período inteiro', () => {
  for (const tipo of ['semana', 'mes', 'ano']) {
    const inteiro = contas.resumo(contas.periodo(tipo, '2026-10-15'));
    const partes = contas.partes(tipo, '2026-10-15').map(contas.resumo);
    for (const campo of ['frases', 'revisados']) {
      assert.equal(partes.reduce((soma, parte) => soma + parte[campo], 0), inteiro[campo], `${tipo}: ${campo}`);
    }
  }
});

test('as setas param no primeiro dia com dados e em hoje', () => {
  assert.equal(contas.vizinho('dia', ANO.hoje, 1), null);
  assert.equal(contas.vizinho('dia', ANO.desde, -1), null);
  assert.equal(contas.vizinho('semana', ANO.hoje, 1), null);
  assert.equal(contas.vizinho('mes', '2026-01-20', -1), null);
  assert.equal(contas.vizinho('ano', '2026-06-01', 1), null);
  assert.equal(contas.vizinho('dia', '2026-03-01', -1), '2026-02-28');
  assert.equal(contas.periodo('semana', contas.vizinho('semana', '2026-12-13', -1)).de, '2026-11-30');
  assert.equal(contas.periodo('mes', contas.vizinho('mes', '2026-03-31', -1)).de, '2026-02-01');
});

test('cada marco alcançado cai no dia em que a conta chegou ao número', () => {
  const alcancados = contas.marcos.filter(marco => !marco.futuro);
  assert.equal(alcancados.length, 3);
  for (const { campo, alvo, dia } of alcancados) {
    const antes = contas.somarDias(dia, -1);
    assert.ok(somaDireta(ANO.desde, dia)[campo] >= alvo, `${alvo} ${campo} até ${dia}`);
    assert.ok(somaDireta(ANO.desde, antes)[campo] < alvo, `${alvo} ${campo} antes de ${dia}`);
  }
});

test('o marco futuro fica depois de hoje e diz quantos dias faltam', () => {
  const [futuro, ...outros] = contas.marcos.filter(marco => marco.futuro);
  assert.equal(outros.length, 0);
  assert.equal(futuro.dia, '2027-01-03');
  assert.equal(futuro.faltam, 21);
});

test('a página abre do arquivo, sem rede, e só pede o que está na pasta', () => {
  const pagina = ler('index.html');
  const pedidos = [...pagina.matchAll(/(?:src|href)="([^"#][^"]*)"/g)].map(([, endereco]) => endereco).filter(endereco => endereco !== 'data:,');
  assert.ok(pedidos.includes('dados.js'));
  for (const pedido of pedidos) assert.ok(fs.existsSync(path.join(PASTA, pedido)), pedido);
  for (const nome of fs.readdirSync(PASTA)) assert.doesNotMatch(ler(nome).replaceAll('http://www.w3.org/2000/svg', ''), /https?:|fetch\(|@import|type="module"/, nome);
});
