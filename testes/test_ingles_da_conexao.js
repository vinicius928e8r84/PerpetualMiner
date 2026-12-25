'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const ler = arquivo => fs.readFileSync(path.join(RAIZ, arquivo), 'utf8');

const contexto = vm.createContext({ PerpetualMiner: {} });
for (const nome of ['catalogo-anki', 'catalogo-envio']) vm.runInContext(ler(`lib/voz/${nome}.en.js`), contexto);
const INGLES = contexto.PerpetualMiner.CATALOGO_DA_VOZ_EM_INGLES;

test('os três pontos do cartão têm em inglês os nomes que o Anki usa', () => {
  const { 'BRG-34': baralhos, 'BRG-35': vocabulario } = INGLES;
  assert.deepStrictEqual([baralhos.novos, baralhos.recentes, baralhos.maduros], ['New', 'Young', 'Mature']);
  assert.deepStrictEqual([vocabulario.novos, vocabulario.recentes, vocabulario.maduros], ['New', 'Young', 'Mature']);
  assert.deepStrictEqual([vocabulario.novo, vocabulario.recente, vocabulario.maduro], ['New', 'Young', 'Mature']);
});

test('a tabela de arquivos diz qual página já carrega o inglês', () => {
  const ingleses = fs.readdirSync(path.join(RAIZ, 'lib/voz')).filter(nome => nome.endsWith('.en.js'));
  const superficies = ['background.js', 'manifest.json', 'popup/popup.html', 'painel/painel.html', 'bookreader/bookreader.html'];
  const cargas = superficies.flatMap(superficie => ingleses.filter(nome => ler(superficie).includes(`lib/voz/${nome}`)).map(nome => `\`${superficie}\` already loads \`${nome}\``));
  const linha = ler('docs/arquivos/extensao.md').split('\n').find(texto => texto.includes('`lib/voz/catalogo-anki.en.js`'));
  assert.deepStrictEqual(cargas.filter(carga => !linha.includes(carga)), []);
  assert.strictEqual(linha.includes('No page loads them yet'), cargas.length === 0);
});

test('a pergunta depois do Envio diz que Keep é um botão a escolher', () => {
  const { ajuda, ajudaUma } = INGLES['ENV-10'];
  assert.strictEqual(ajuda, 'They’re already in Anki. Choose Keep to leave them in your history, marked as sent.');
  assert.strictEqual(ajudaUma, 'It’s already in Anki. Choose Keep to leave it in your history, marked as sent.');
});

test('o Envio em espera diz que o Anki está usando outro perfil', () => {
  assert.strictEqual(INGLES['ENV-17'].espera, 'Anki is using the profile {aberto}. The send is waiting.');
});

test('os custos com quatro casas dizem “decimal places”', () => {
  const { resumo, totalQuatroCasas, quatroCasas } = INGLES['BRG-32'];
  assert.deepStrictEqual([resumo, totalQuatroCasas, quatroCasas], ['image selection and screening, IDs, 4 decimal places, diagnostics', 'Total with 4 decimal places', 'Show costs with 4 decimal places']);
});

test('o nível Iniciante é descrito com uma frase natural em inglês', () => {
  assert.strictEqual(INGLES['BRG-42'].textoIniciante, 'I don’t understand anything, or just a few words');
});
