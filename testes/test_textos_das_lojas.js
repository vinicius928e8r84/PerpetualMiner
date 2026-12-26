'use strict';

const assert = require('assert');
const manifesto = require('../manifest.json');
const { lerFonte } = require('../divulgacao/lojas/textos');
const { conferir, errosDosTrechos, errosDaPagina } = require('../divulgacao/lojas/conferir');

const PROVAS = { atalho: ['lib/atalhos.js', "label: 'Alt+S'"], limite: ['lib/x.js', 'LIMITE = 100'] };
const REGRAS = {
  provas: PROVAS,
  limites: { ankiweb: { titulo: { maximo: 10 }, resumo: { maximo: 20 }, descricao: { maximo: 200 }, legenda: { maximo: 12 } } },
  proibidos: { 'Idiomas que não existem': ['espanhol'] },
};
const PAGINA = { id: 'exemplo', loja: 'ankiweb' };
const boa = {
  titulo: ['Título', 'atalho'],
  resumo: ['Resumo curto.', 'atalho'],
  descricao: [{ p: [['Quer estudar?', ''], ['Até 100 por dia.', 'limite']] }],
  legendas: [['Legenda.', 'atalho']],
};
const errosCom = mudanca => errosDaPagina(PAGINA, { ...boa, ...mudanca }, REGRAS);
const frase = (texto, provas) => ({ descricao: [{ p: [[texto, provas]] }] });

assert.deepStrictEqual(conferir(), []);
assert.deepStrictEqual(errosCom({}), []);

const daLoja = lerFonte('loja-pt');
assert.deepStrictEqual([manifesto.name, manifesto.description], [daLoja.titulo[0], daLoja.resumo[0]], 'a loja lê o título e o resumo do manifest.json');
assert.strictEqual(manifesto.action.default_title, 'PerpetualMiner', 'a dica do ícone continua curta');

assert.match(errosCom({ titulo: ['Título longo', 'atalho'] })[0], /titulo tem 12 letras e o limite é 10/);
assert.deepStrictEqual(errosCom({ titulo: ['Açãoaçãoaç', 'atalho'] }), []);
assert.match(errosCom({ resumo: ['Um resumo comprido demais.', 'atalho'] })[0], /resumo tem 26 letras/);
assert.match(errosCom({ legendas: [['Legenda comprida.', 'atalho']] })[0], /legenda tem 17 letras/);
assert.match(errosCom(frase('a'.repeat(200), 'atalho'))[0], /descricao tem 208 letras/);

assert.match(errosCom(frase('Lê seus pensamentos.', ''))[0], /não tem prova/);
assert.match(errosCom(frase('Lê seus pensamentos.', 'inventada'))[0], /cita a prova inventada, que não existe/);
assert.match(errosCom(frase('Até 500 por dia.', 'limite'))[0], /o número 500 .* não está na prova/);
assert.match(errosCom(frase('Estude espanhol.', 'atalho'))[0], /“espanhol” não pode aparecer/);
assert.match(errosCom({ legendas: [['Espanhol.', 'atalho']] })[0], /“Espanhol” não pode aparecer/);
assert.match(errosCom(frase('<script>x</script>', 'atalho'))[0], /<script> não é usada/);

assert.deepStrictEqual(errosDosTrechos({ a: PROVAS.atalho }, () => "label: 'Alt+S',"), []);
assert.match(errosDosTrechos({ a: PROVAS.atalho }, () => "label: 'Alt+Q',")[0], /não tem mais/);
assert.match(errosDosTrechos({ a: PROVAS.atalho }, () => null)[0], /não existe mais/);

process.stdout.write('Textos das lojas: limites e promessas conferidos\n');
