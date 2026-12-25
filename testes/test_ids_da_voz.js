'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const CATALOGOS = ['lib/voz/catalogo.js', 'lib/voz/catalogo-configuracoes.js', 'lib/voz/catalogo-anki.js', 'lib/voz/catalogo-boas-vindas.js', 'lib/voz/catalogo-envio.js', 'lib/voz/catalogo-nivel.js', 'lib/voz/catalogo-relato.js'];
const ESTENDE = /^\s*Object\.assign\(\s*raiz\.CATALOGO_DA_VOZ(?:_EM_INGLES)?\[/;
const CHAVE_DE_ID = /'([A-Z]{3}-\d+)'\s*:/g;

function definicoesDosIds(fontes) {
  const achados = {};
  for (const [arquivo, texto] of Object.entries(fontes)) {
    texto.split('\n').forEach((linha, i) => {
      const semComentario = linha.replace(/\/\/.*$/, '');
      for (const m of semComentario.matchAll(CHAVE_DE_ID)) {
        if (ESTENDE.test(semComentario.slice(m.index + m[0].length))) continue;
        (achados[m[1]] = achados[m[1]] || []).push(`${arquivo}:${i + 1}`);
      }
    });
  }
  return achados;
}

const repetidos = achados => Object.entries(achados).filter(([, lugares]) => lugares.length > 1)
  .map(([id, lugares]) => `${id} definido ${lugares.length} vezes: ${lugares.join(' e ')}`);

const ler = arquivo => fs.readFileSync(path.join(__dirname, '..', arquivo), 'utf8');
const fontesDe = (arquivos, lerFonte) => Object.fromEntries(arquivos.map(a => [a, lerFonte(a)]));
const EM_INGLES = CATALOGOS.map(a => a.replace(/\.js$/, '.en.js')).filter(a => fs.existsSync(path.join(__dirname, '..', a)));
const repetidosNosCatalogos = lerFonte => [CATALOGOS, EM_INGLES].flatMap(daLingua => repetidos(definicoesDosIds(fontesDe(daLingua, lerFonte))));

assert(Object.keys(definicoesDosIds(fontesDe(CATALOGOS, ler))).length > 100, 'não li os IDs dos catálogos da Voz');
assert.deepStrictEqual(repetidosNosCatalogos(ler), [],
  'um ID da Voz está definido mais de uma vez; renumere um deles ou junte os textos (veja os dois lugares acima)');

const comRepetidoEmIngles = arquivo => (arquivo === 'lib/voz/catalogo-relato.en.js'
  ? `${ler(arquivo)}\nObject.assign(raiz.CATALOGO_DA_VOZ_EM_INGLES, { 'ONB-02': { pular: 'Banana', comecar: 'Banana' } });`
  : ler(arquivo));
assert.match(repetidosNosCatalogos(comRepetidoEmIngles).join('\n'), /^ONB-02 definido 2 vezes: lib\/voz\/catalogo-boas-vindas\.en\.js:\d+ e lib\/voz\/catalogo-relato\.en\.js:\d+$/,
  'um ID repetido nos catálogos em inglês passou');

assert.deepStrictEqual(repetidos(definicoesDosIds({
  'a.js': "const c = { 'ENV-22': { demora: 'x' } };",
  'b.js': "Object.assign(raiz.CATALOGO_DA_VOZ, {\n  'ENV-22': { demora: 'y' }, 'ENV-23': 'z', 'ENV-23': 'w' });",
})), ['ENV-22 definido 2 vezes: a.js:1 e b.js:2', 'ENV-23 definido 2 vezes: b.js:2 e b.js:2']);
assert.deepStrictEqual(repetidos(definicoesDosIds({
  'a.js': "{ 'ONB-03': { titulo: 'x' } }",
  'b.js': "{ 'ONB-03': Object.assign(raiz.CATALOGO_DA_VOZ['ONB-03'], { envio: 'y' }) }",
})), []);

console.log('ok: nenhum ID da Voz definido duas vezes');
