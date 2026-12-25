'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const ARQUIVOS = [
  'catalogo.js', 'catalogo-configuracoes.js', 'catalogo-configuracoes.en.js', 'catalogo-anki.js', 'catalogo-boas-vindas.js', 'catalogo-boas-vindas.en.js',
  'catalogo-envio.js', 'catalogo-nivel.js', 'catalogo-nivel.en.js', 'catalogo-relato.js', 'catalogo-relato.en.js', 'texto.js',
];
const ler = arquivo => fs.readFileSync(path.join(RAIZ, arquivo), 'utf8');

function vozEm(lingua) {
  const contexto = vm.createContext({ PerpetualMiner: { LinguaDaInterface: { atual: () => lingua } } });
  ARQUIVOS.forEach(arquivo => vm.runInContext(ler(`lib/voz/${arquivo}`), contexto));
  return contexto.PerpetualMiner.textoDaVoz;
}

const emPortugues = vozEm('pt');
const emIngles = vozEm('en');

test('o ranking compara com quem está no ranking, não com todo mundo que fez o quiz', () => {
  assert.strictEqual(emPortugues('ONB-24.melhorQue', { x: 67 }), 'Você foi melhor que 67% das pessoas do ranking');
  assert.strictEqual(emPortugues('ONB-24.primeira'), 'Ainda não há mais ninguém no ranking. Ele começa quando mais gente topar aparecer.');
  assert.strictEqual(emIngles('ONB-24.melhorQue', { x: 67 }), 'You did better than 67% of the people in the ranking');
  assert.strictEqual(emIngles('ONB-24.primeira'), 'No one else is in the ranking yet. It starts when more people choose to appear in it.');
});

test('o aviso de atualização que falhou é uma frase certa com o número da versão e sem ele', () => {
  const falhou = (voz, versao) => voz('BRG-50.falhou', { versao: versao ?? voz('BRG-50.versaoAnterior') });
  assert.strictEqual(falhou(emIngles, '5.0.1'), 'The Anki Connection is still on 5.0.1. Couldn’t update it right now.');
  assert.strictEqual(falhou(emIngles), 'The Anki Connection is still on the previous version. Couldn’t update it right now.');
  assert.strictEqual(falhou(emPortugues, '5.0.1'), 'A Conexão com o Anki segue na versão 5.0.1. Não deu para atualizar agora.');
  assert.strictEqual(falhou(emPortugues), 'A Conexão com o Anki segue na versão anterior. Não deu para atualizar agora.');
});

const rotulosCitados = texto => [...texto.matchAll(/“([^”]+)”/g)].map(([, rotulo]) => rotulo);

test('a nota da frente Criação só cita rótulo que o cartão mostra', () => {
  const doCartao = ler('complemento/tipo_de_nota.py').match(/^TEXTOS_DA_CRIACAO = \{[^}]*\}/m)[0];
  assert.deepStrictEqual(rotulosCitados(emPortugues('BRG-44.notaCriacao')), ['✓ usou a palavra']);
  for (const texto of [emPortugues('BRG-44.notaCriacao'), emIngles('BRG-44.notaCriacao')]) {
    for (const rotulo of rotulosCitados(texto)) assert(doCartao.includes(`"${rotulo}"`), `o cartão não mostra “${rotulo}”`);
  }
});

test('o inglês diz o envio como ação, não como o substantivo “the send”', () => {
  assert.strictEqual(emIngles('ONB-17.semPermissao'), 'Without this permission, if Anki is closed, you’ll be asked to open it.');
  assert.strictEqual(emIngles('CFG-46.noEnvio'), 'Your ChatGPT login has expired. Sign in again or use the key: PerpetualMiner won’t switch by itself.');
  assert.strictEqual(emIngles('ENV-24.apagado'), 'The sentences you were sending were deleted from the Anki Connection.');
  assert.strictEqual(emIngles('ONB-16.indisponivel'), 'Sending to Anki and automatic mining.');
});
