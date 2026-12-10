'use strict';

const assert = require('assert');
const { execFileSync } = require('child_process');
const path = require('path');
const { cargaDaMaquina, descreverACarga, limitador, workersDaProva } = require('./carga.js');

const CHEIA = { carga: 12.3, nucleos: 8 };
const FOLGADA = { carga: 3.1, nucleos: 8 };

assert.strictEqual(workersDaProva({}, CHEIA), 1, 'carga acima dos núcleos: 1 worker');
assert.strictEqual(workersDaProva({}, FOLGADA), 2, 'com folga: os 2 de sempre');
assert.strictEqual(workersDaProva({}, { carga: 8, nucleos: 8 }), 2, 'carga igual aos núcleos ainda não é cheia');
assert.strictEqual(workersDaProva({ PM_WORKERS: '3' }, CHEIA), 3, 'PM_WORKERS manda, mesmo com a máquina cheia');
assert.strictEqual(workersDaProva({ PM_WORKERS: '' }, CHEIA), 1, 'PM_WORKERS vazio é como ausente');

assert.deepStrictEqual(limitador({}), ['nice', '-n', '10'], 'sem PM_HEAVY_RUN, nice -n 10');
assert.deepStrictEqual(limitador({ PM_HEAVY_RUN: ' flock /tmp/x  nice -n 10 ' }), ['flock', '/tmp/x', 'nice', '-n', '10'], 'PM_HEAVY_RUN troca o limitador, palavra por palavra');

assert.strictEqual(descreverACarga(CHEIA), 'carga 12.3 em 8 núcleos (máquina cheia)');
assert.strictEqual(descreverACarga(FOLGADA), 'carga 3.1 em 8 núcleos (com folga)');

const agora = cargaDaMaquina();
assert.ok(Number.isFinite(agora.carga) && agora.carga >= 0, 'a carga de 1 min é um número');
assert.ok(Number.isInteger(agora.nucleos) && agora.nucleos >= 1, 'os núcleos são um inteiro positivo');

const CARGA = path.join(__dirname, 'carga.js');
const naLinha = (...args) => execFileSync('node', [CARGA, ...args], { encoding: 'utf8', env: { ...process.env, PM_WORKERS: '' } }).trim();
assert.ok(['1', '2'].includes(naLinha('workers')), 'carga.js workers imprime só o número, para o drive.sh');
assert.strictEqual(execFileSync('node', [CARGA, 'workers'], { encoding: 'utf8', env: { ...process.env, PM_WORKERS: '4' } }).trim(), '4', 'carga.js workers respeita PM_WORKERS');
assert.match(naLinha(), /^carga [\d.]+ em \d+ núcleos \((máquina cheia|com folga)\)$/, 'sem argumento, a frase para o log');

console.log('test_carga: ok');
