'use strict';

const assert = require('assert');
const test = require('node:test');
const { montarPagina } = require('./pagina-com-video.js');

const respostaDe = mensagem => (mensagem.type === 'MINERAR' ? { ok: true, frase: { texto: mensagem.texto } } : undefined);
const aoClicarEm = (...linhas) => {
  const p = montarPagina({ aoMandar: respostaDe });
  for (const linha of linhas) {
    p.legenda(linha);
    p.clicar();
  }
  const { idioma, idiomaIncerto } = p.mineradas().at(-1);
  return { idioma, idiomaIncerto };
};

const AS_DEZ = [
  ['Inglês', 'She went to the other side.'],
  ['Russo', 'Я не знаю, что делать.'],
  ['Espanhol', 'No sé lo que quieres hacer.'],
  ['Francês', 'Je ne sais pas ce que tu veux.'],
  ['Japonês', '何をしたいのか分からない。'],
  ['Alemão', 'Ich weiß nicht, was du willst.'],
  ['Coreano', '네가 뭘 원하는지 모르겠어.'],
  ['Italiano', 'Non so che cosa vuoi fare.'],
  ['Chinês', '我不知道你想做什么。'],
  ['Português', 'Eu não sei o que você quer fazer.'],
];

for (const [idioma, texto] of AS_DEZ) {
  test(`o clique grava a legenda em ${idioma} no seu Idioma, sem marca de incerta`, () => {
    assert.deepStrictEqual(aoClicarEm(texto), { idioma, idiomaIncerto: undefined });
  });
}

test('a legenda que não se identifica é gravada com a marca de Idioma incerto', () => {
  for (const [idioma, texto] of [['Inglês', 'Okay.'], ['Inglês', 'Ik weet niet wat je wilt doen.'], ['Russo', 'Я не знаю, що робити.']]) {
    assert.deepStrictEqual(aoClicarEm(texto), { idioma, idiomaIncerto: true }, texto);
  }
});

test('a linha em dúvida segue o Inglês das legendas já mineradas no vídeo', () => {
  const INGLESA = 'Where are you going?';
  for (const texto of ['Okay.', 'INTERNATIONAL SPACE STATION']) {
    assert.deepStrictEqual(aoClicarEm(INGLESA, texto), { idioma: 'Inglês', idiomaIncerto: undefined }, texto);
  }
  assert.deepStrictEqual(aoClicarEm(INGLESA, 'Je ne sais pas ce que tu veux.'), { idioma: 'Francês', idiomaIncerto: undefined });
});

test('o outro vídeo não herda o Idioma do anterior', () => {
  const p = montarPagina({ aoMandar: respostaDe });
  p.legenda('Where are you going?');
  p.clicar();
  p.irPara('https://www.youtube.com/watch?v=2');
  p.legenda('Okay.');
  p.clicar();
  assert.strictEqual(p.mineradas().at(-1).idiomaIncerto, true);
});

test('o idioma declarado pela faixa nativa decide a linha em dúvida', () => {
  const p = montarPagina({ hostname: 'exemplo.com', aoMandar: respostaDe });
  p.pagina.faixas = [{ mode: 'showing', language: 'fr-CA', activeCues: [{ text: 'Okay.' }] }];
  p.clicar();
  assert.strictEqual(p.mineradas().at(-1).idioma, 'Francês');
});

test('o aviso mostra a sigla do Idioma gravado e não afirma nenhuma quando ele é incerto', async () => {
  const metaDe = async texto => {
    const p = montarPagina({ aoMandar: respostaDe });
    p.legenda(texto);
    p.clicar();
    await new Promise(setImmediate);
    return p.avisos.at(-1).meta;
  };
  assert.strictEqual(await metaDe('Je ne sais pas ce que tu veux.'), 'FR');
  assert.strictEqual(await metaDe('何をしたいのか分からない。'), 'JA');
  assert.strictEqual(await metaDe('Дякую тобі'), '');
});

test('o atalho da seleção grava o Idioma do texto selecionado', () => {
  const p = montarPagina({ aoMandar: respostaDe });
  p.apertarOAtalhoDaSelecao('Je ne sais pas ce que tu veux.');
  p.apertarOAtalhoDaSelecao('Okay.');
  assert.deepStrictEqual(p.mineradas().map(({ idioma, idiomaIncerto }) => [idioma, idiomaIncerto]), [['Francês', undefined], ['Inglês', true]]);
});

test('o clique não grava uma legenda latina de duas letras', () => {
  const p = montarPagina({ aoMandar: respostaDe });
  p.legenda('No');
  p.clicar();
  assert.deepStrictEqual(p.mineradas(), []);
});

test('o contador da Mineração automática não muda para um Idioma que ela não minera', () => {
  const estado = { settings: { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: true, dailyLimit: 20 } }, daily: {} };
  const p = montarPagina({ estado, aoMandar: respostaDe });
  p.legenda('Je ne sais pas ce que tu veux.');
  p.clicar();
  p.mudarEstado(estado);
  assert.match(p.contadores.at(-1).descricao, /Inglês/);
});

test('o relato não afirma o Idioma da última captura quando ele é incerto', async () => {
  const p = montarPagina({ aoMandar: respostaDe });
  const ditoNoRelato = async texto => {
    p.legenda(texto);
    p.clicar();
    return (await p.relatar()).video.publico.idiomaDaCaptura;
  };
  assert.strictEqual(await ditoNoRelato('Je ne sais pas ce que tu veux.'), 'fr');
  p.irPara('https://www.youtube.com/watch?v=2');
  assert.strictEqual(await ditoNoRelato('Okay.'), null);
});
