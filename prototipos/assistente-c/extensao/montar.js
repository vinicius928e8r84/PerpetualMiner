#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { arquivosDoPacote } = require('../../../scripts/arquivos-do-pacote');

const RAIZ = path.resolve(__dirname, '../../..');
const PROTOTIPO = path.resolve(__dirname, '..');
const NOVOS = ['respostas.js', 'fim-do-video.js', 'extensao/ligar-na-extensao.js'];

const destino = process.argv[2];
if (!destino || fs.existsSync(destino)) throw new Error('uso: node montar.js <pasta que ainda não existe>');

for (const arquivo of arquivosDoPacote(RAIZ)) fs.cpSync(path.join(RAIZ, arquivo), path.join(destino, arquivo));
for (const arquivo of NOVOS) fs.cpSync(path.join(PROTOTIPO, arquivo), path.join(destino, 'prototipo', path.basename(arquivo)));

const manifesto = JSON.parse(fs.readFileSync(path.join(destino, 'manifest.json'), 'utf8'));
manifesto.content_scripts[0].js.push(...NOVOS.map(arquivo => `prototipo/${path.basename(arquivo)}`));
fs.writeFileSync(path.join(destino, 'manifest.json'), `${JSON.stringify(manifesto, null, 2)}\n`);
