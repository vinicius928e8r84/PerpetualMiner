#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const VOTOS = ['esquerdo', 'iguais', 'direito'];
const TECLAS = { esquerdo: 'ArrowLeft', iguais: 'ArrowDown', direito: 'ArrowRight' };
const ANTES_DE_RECARREGAR = 7;
const CHAVE = 'benchmark-texto/votos-dos-finalistas';

function dizer(texto) {
  process.stdout.write(`${texto}\n`);
}

function conferir(condicao, recado) {
  if (!condicao) throw new Error(recado);
  dizer(`ok: ${recado}`);
}

function playwright() {
  const pasta = process.env.PLAYWRIGHT_EM || path.join(AQUI, '..', '..', 'e2e', 'node_modules');
  return createRequire(path.join(pasta, 'x.js'))('@playwright/test');
}

function servir() {
  const servidor = http.createServer((pedido, resposta) => {
    const arquivo = path.join(AQUI, path.basename(new URL(pedido.url, 'http://x').pathname));
    if (!fs.existsSync(arquivo)) return resposta.writeHead(404).end();
    resposta.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] ?? 'application/octet-stream' });
    return resposta.end(fs.readFileSync(arquivo));
  });
  return new Promise(pronto => servidor.listen(0, '127.0.0.1', () => pronto(servidor)));
}

function votoPlanejado(indice) {
  return { voto: VOTOS[indice % 3], erro: indice % 5 === 0 ? 'esquerdo' : null, teclado: indice % 2 === 1 };
}

async function votarUmPar(pagina, indice, esperados) {
  const par = await pagina.locator('#julgar .par').getAttribute('data-par');
  const plano = votoPlanejado(indice);
  if (plano.erro) await pagina.locator('#julgar .cartao input[type=checkbox]').first().check();
  if (plano.teclado) await pagina.keyboard.press(TECLAS[plano.voto]);
  else await pagina.locator(`#julgar .votos button[data-voto=${plano.voto}]`).click();
  esperados[par] = { voto: plano.voto, erro_esquerdo: plano.erro === 'esquerdo', erro_direito: false };
}

async function votar(pagina, de, ate, esperados) {
  for (let indice = de; indice < ate; indice += 1) await votarUmPar(pagina, indice, esperados);
}

async function guardadosNoNavegador(pagina) {
  return pagina.evaluate(chave => JSON.parse(localStorage.getItem(chave) ?? '{"votos":{}}').votos, CHAVE);
}

function iguais(guardados, esperados) {
  const ids = Object.keys(esperados);
  return Object.keys(guardados).length === ids.length && ids.every(id => ['voto', 'erro_esquerdo', 'erro_direito'].every(campo => guardados[id]?.[campo] === esperados[id][campo]));
}

async function baixar(pagina) {
  const [baixado] = await Promise.all([pagina.waitForEvent('download'), pagina.getByRole('button', { name: 'Baixar os votos (JSON)' }).click()]);
  return { nome: baixado.suggestedFilename(), conteudo: JSON.parse(fs.readFileSync(await baixado.path(), 'utf8')) };
}

function votosDoArquivo(conteudo) {
  return Object.fromEntries(conteudo.votos.map(linha => [linha.par, linha]));
}

async function conferirAPagina(navegador, endereco) {
  const contexto = await navegador.newContext({ acceptDownloads: true });
  const pagina = await contexto.newPage();
  const erros = [];
  pagina.on('pageerror', erro => erros.push(String(erro)));
  await pagina.goto(endereco);
  const pares = await pagina.evaluate(() => window.DADOS.pares.map(par => par.id));
  const finalistas = await pagina.evaluate(() => window.DADOS.pares.filter(par => par.tipo === 'finalista').length);
  conferir(pares.length > ANTES_DE_RECARREGAR && finalistas > 0, `a página tem ${pares.length} pares, ${finalistas} de finalista e ${pares.length - finalistas} de controle`);
  const esperados = {};

  await votar(pagina, 0, ANTES_DE_RECARREGAR, esperados);
  conferir(iguais(await guardadosNoNavegador(pagina), esperados), `${ANTES_DE_RECARREGAR} votos guardados no navegador`);
  await pagina.reload();
  conferir(await pagina.locator('#julgar .guarda').getAttribute('data-guardados') === String(ANTES_DE_RECARREGAR), `depois de recarregar, a página mostra ${ANTES_DE_RECARREGAR} votos guardados`);
  conferir(!(await pagina.locator('#julgar .par').getAttribute('data-par') in esperados), 'depois de recarregar, o par aberto é um que ainda não foi julgado');

  await votar(pagina, ANTES_DE_RECARREGAR, pares.length, esperados);
  conferir(Object.keys(esperados).length === pares.length && pares.every(id => id in esperados), `votei nos ${pares.length} pares, cada um uma vez`);
  await pagina.getByRole('heading', { name: 'Resultado do seu julgamento' }).waitFor();
  conferir(iguais(await guardadosNoNavegador(pagina), esperados), `os ${pares.length} votos estão guardados no navegador`);

  await pagina.reload();
  await pagina.getByRole('heading', { name: 'Resultado do seu julgamento' }).waitFor();
  conferir(await pagina.locator('#julgar .guarda').getAttribute('data-guardados') === String(pares.length), `depois de recarregar, a página mostra os ${pares.length} votos`);
  conferir(iguais(await guardadosNoNavegador(pagina), esperados), 'depois de recarregar, os votos guardados são os mesmos');
  conferir(await pagina.locator('#julgar [data-finalista]').count() === new Set(pares.filter(id => id.startsWith('finalista|')).map(id => id.split('|').slice(1, 3).join('|'))).size * 2, 'o resultado tem um quadro por finalista em cada Idioma');

  const { nome, conteudo } = await baixar(pagina);
  conferir(conteudo.julgados === pares.length && conteudo.votos.length === pares.length, `o arquivo baixado (${nome}) tem os ${pares.length} votos`);
  conferir(iguais(votosDoArquivo(conteudo), esperados), 'cada voto do arquivo é o voto dado, com a caixa de erro grave');
  conferir(conteudo.votos.filter(linha => linha.tipo === 'finalista').length === finalistas, `${finalistas} votos do arquivo são de finalista`);

  const outra = await contexto.newPage();
  await outra.goto(endereco);
  await outra.getByRole('heading', { name: 'Resultado do seu julgamento' }).waitFor();
  conferir(true, 'outra aba do mesmo navegador abre já com os votos');
  conferir(erros.length === 0, `nenhum erro de JavaScript na página${erros.length ? `: ${erros.join('; ')}` : ''}`);
  await contexto.close();
}

async function main() {
  const { chromium } = playwright();
  const servidor = process.argv[2] ? null : await servir();
  const endereco = process.argv[2] ?? `http://127.0.0.1:${servidor.address().port}/pagina.html`;
  const navegador = await chromium.launch();
  try {
    dizer(`conferindo ${endereco}`);
    await conferirAPagina(navegador, endereco);
    dizer('PASSOU: todos os pares votados, recarregados e baixados.');
  } finally {
    await navegador.close();
    servidor?.close();
  }
}

main().catch(erro => {
  process.stderr.write(`FALHOU: ${erro.message}\n`);
  process.exit(1);
});
