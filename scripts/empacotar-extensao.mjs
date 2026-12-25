#!/usr/bin/env node
'use strict';

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const require = createRequire(import.meta.url);
const { arquivosDoPacote, PASTAS_QUE_NAO_SAO_RUNTIME } = require('./arquivos-do-pacote.js');
const { conferir: conferirCommitVerde, modoDoAmbiente } = require('./ci/commit-verde.js');
require('../lib/arquivos-da-extensao.js');
const { arquivosDaExtensao } = globalThis.PerpetualMiner;

const VERSAO_VALIDA = /^\d{1,5}(\.\d{1,5}){0,3}$/;

function manifestoNaoEhV3(manifesto) {
  return manifesto.manifest_version !== 3;
}

function nomeInvalido(manifesto) {
  return !manifesto.name || manifesto.name.length > 75;
}

function descricaoInvalida(manifesto) {
  return !manifesto.description || manifesto.description.length > 132;
}

function versaoInvalida(manifesto) {
  return !VERSAO_VALIDA.test(manifesto.version ?? '');
}

function semIconeDe128(manifesto) {
  return !manifesto.icons?.['128'];
}

const REGRAS_DO_MANIFESTO = [
  [manifestoNaoEhV3, 'manifest_version deve ser 3'],
  [nomeInvalido, 'name é obrigatório e tem no máximo 75 caracteres'],
  [descricaoInvalida, 'description é obrigatória e tem no máximo 132 caracteres'],
  [versaoInvalida, 'version deve ter de 1 a 4 números separados por ponto (ex.: 5.0.1)'],
  [semIconeDe128, 'falta o ícone de 128 px em icons'],
];

function textoNaLingua(texto, mensagens) {
  const chave = /^__MSG_(\w+)__$/.exec(texto)?.[1];
  return chave ? mensagens[chave]?.message : texto;
}

function manifestoNaLingua(manifesto, lingua) {
  const mensagens = JSON.parse(fs.readFileSync(path.join(RAIZ, '_locales', lingua, 'messages.json'), 'utf8'));
  return { ...manifesto, name: textoNaLingua(manifesto.name, mensagens), description: textoNaLingua(manifesto.description, mensagens) };
}

function errosDoManifesto(manifesto) {
  const linguas = fs.readdirSync(path.join(RAIZ, '_locales'));
  return REGRAS_DO_MANIFESTO.flatMap(([falha, erro]) => {
    const comErro = linguas.filter(lingua => falha(manifestoNaLingua(manifesto, lingua)));
    return comErro.length === linguas.length ? [erro] : comErro.map(lingua => `${erro} (em ${lingua})`);
  });
}

function errosDeReferencia(referenciados, arquivos) {
  const noPacote = new Set(arquivos);
  return referenciados
    .filter(arquivo => !noPacote.has(arquivo))
    .map(arquivo => `referenciado mas fora do pacote (ou inexistente): ${arquivo}`);
}

function errosDeRuntime(arquivos) {
  return arquivos
    .filter(arquivo => PASTAS_QUE_NAO_SAO_RUNTIME.includes(arquivo.split('/')[0]))
    .map(arquivo => `não é de runtime: ${arquivo}`);
}

async function validarManifesto(manifesto, arquivos) {
  const lerTexto = async caminho => fs.readFileSync(path.join(RAIZ, caminho), 'utf8');
  const referenciados = await arquivosDaExtensao(lerTexto);
  return [...errosDoManifesto(manifesto), ...errosDeReferencia(referenciados, arquivos), ...errosDeRuntime(arquivos)];
}

const TABELA_CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = TABELA_CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function campoDoZip(deslocamento, bytes, valor) {
  return { deslocamento, bytes, valor };
}

function cabecalho(tamanho, campos) {
  const buffer = Buffer.alloc(tamanho);
  for (const { deslocamento, bytes, valor } of campos) {
    if (bytes === 4) buffer.writeUInt32LE(valor, deslocamento);
    else buffer.writeUInt16LE(valor, deslocamento);
  }
  return buffer;
}

function manifestoSemChave(texto) {
  const semChave = texto.replace(/^[ \t]*"key"[ \t]*:[ \t]*"[^"\n]*",?[ \t]*\r?\n/m, '');
  if ('key' in JSON.parse(semChave)) throw new Error('não consegui tirar "key" do manifest do pacote');
  return Buffer.from(semChave, 'utf8');
}

function manifestoComVersao(texto, versao) {
  const comVersao = texto.replace(/^([ \t]*"version"[ \t]*:[ \t]*)"[^"\n]*"/m, `$1"${versao}"`);
  if (JSON.parse(comVersao).version !== versao) throw new Error('não consegui pôr a versão pedida no manifest do pacote');
  return comVersao;
}

function lerParaOZip(arquivo, versao) {
  const bytes = fs.readFileSync(path.join(RAIZ, arquivo));
  if (arquivo !== 'manifest.json') return bytes;
  const semChave = manifestoSemChave(bytes.toString('utf8'));
  return versao ? Buffer.from(manifestoComVersao(semChave.toString('utf8'), versao), 'utf8') : semChave;
}

function montarZip(arquivos, versao) {
  const HORA_DOS_REPRODUZIVEL = 0;
  const DATA_DOS_2020_01_01 = ((2020 - 1980) << 9) | (1 << 5) | 1;
  const partes = [];
  const diretorio = [];
  let deslocamento = 0;

  for (const arquivo of arquivos) {
    const nome = Buffer.from(arquivo, 'utf8');
    const conteudo = lerParaOZip(arquivo, versao);
    const comprimido = zlib.deflateRawSync(conteudo, { level: 9 });
    const crc = crc32(conteudo);

    const local = cabecalho(30, [
      campoDoZip(0, 4, 0x04034b50), campoDoZip(4, 2, 20), campoDoZip(6, 2, 0x0800), campoDoZip(8, 2, 8), campoDoZip(10, 2, HORA_DOS_REPRODUZIVEL), campoDoZip(12, 2, DATA_DOS_2020_01_01),
      campoDoZip(14, 4, crc), campoDoZip(18, 4, comprimido.length), campoDoZip(22, 4, conteudo.length), campoDoZip(26, 2, nome.length),
    ]);
    partes.push(local, nome, comprimido);

    const central = cabecalho(46, [
      campoDoZip(0, 4, 0x02014b50), campoDoZip(4, 2, 20), campoDoZip(6, 2, 20), campoDoZip(8, 2, 0x0800), campoDoZip(10, 2, 8), campoDoZip(12, 2, HORA_DOS_REPRODUZIVEL), campoDoZip(14, 2, DATA_DOS_2020_01_01),
      campoDoZip(16, 4, crc), campoDoZip(20, 4, comprimido.length), campoDoZip(24, 4, conteudo.length), campoDoZip(28, 2, nome.length),
      campoDoZip(42, 4, deslocamento),
    ]);
    diretorio.push(central, nome);

    deslocamento += local.length + nome.length + comprimido.length;
  }

  const tamanhoDoDiretorio = diretorio.reduce((soma, parte) => soma + parte.length, 0);
  const fim = cabecalho(22, [
    campoDoZip(0, 4, 0x06054b50), campoDoZip(8, 2, arquivos.length), campoDoZip(10, 2, arquivos.length),
    campoDoZip(12, 4, tamanhoDoDiretorio), campoDoZip(16, 4, deslocamento),
  ]);
  return Buffer.concat([...partes, ...diretorio, fim]);
}

function pastaDeSaida() {
  const i = process.argv.indexOf('--saida');
  return i === -1 ? path.join(RAIZ, 'dist') : path.resolve(process.argv[i + 1]);
}

function versaoDoPacote(manifesto) {
  const i = process.argv.indexOf('--versao');
  if (i === -1) return manifesto.version;
  const pedida = process.argv[i + 1] ?? '';
  if (!VERSAO_VALIDA.test(pedida)) {
    console.error(`--versao ${pedida}: deve ter de 1 a 4 números separados por ponto (ex.: 5.0.2)`);
    process.exit(1);
  }
  return pedida;
}

function formatarTamanho(bytes) {
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

const manifesto = JSON.parse(fs.readFileSync(path.join(RAIZ, 'manifest.json'), 'utf8'));
const arquivos = arquivosDoPacote(RAIZ);
const erros = await validarManifesto(manifesto, arquivos);
if (erros.length) {
  console.error('Manifest inválido para a loja:');
  for (const erro of erros) console.error(`  - ${erro}`);
  process.exit(1);
}

const verde = conferirCommitVerde({ raiz: RAIZ, modo: modoDoAmbiente() });
if (verde.mensagem) console.error(verde.mensagem);
if (!verde.ok) process.exit(1);

const versao = versaoDoPacote(manifesto);
const saida = pastaDeSaida();
fs.mkdirSync(saida, { recursive: true });
const destino = path.join(saida, `perpetualminer-${versao}.zip`);
const zip = montarZip(arquivos, versao);
fs.writeFileSync(destino, zip);

console.log(`${manifestoNaLingua(manifesto, manifesto.default_locale).name} ${versao}: ${arquivos.length} arquivos`);
for (const arquivo of arquivos) console.log(`  ${arquivo}`);
console.log(`\n${destino}\n${formatarTamanho(zip.length)}`);
