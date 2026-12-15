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

async function tudoOQueONavegadorGuarda(pagina) {
  return pagina.evaluate(chave => JSON.parse(localStorage.getItem(chave) ?? '{"votos":{}}').votos, CHAVE);
}

async function guardadosNoNavegador(pagina, pares) {
  const votos = await tudoOQueONavegadorGuarda(pagina);
  return Object.fromEntries(Object.entries(votos).filter(([id]) => pares.includes(id)));
}

async function comOsVotosAntigosDoDono(pagina, jaVotados) {
  const votos = Object.fromEntries(jaVotados.map(id => [id, { voto: 'iguais', erro_esquerdo: false, erro_direito: false, quando: '2026-12-15T05:00:00.000Z' }]));
  await pagina.evaluate(([chave, estado]) => localStorage.setItem(chave, JSON.stringify(estado)), [CHAVE, { votos, aberto: null, tela: 'resultado' }]);
  await pagina.reload();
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
  const pares = await pagina.evaluate(() => window.DADOS.amostra_do_dono.map(par => par.id));
  const jaVotados = await pagina.evaluate(() => window.DADOS.ja_votados.map(linha => linha.par));
  const juizes = await pagina.evaluate(() => window.DADOS.juizes.map(juiz => juiz.id));
  const finalistas = pares.filter(id => id.startsWith('finalista|')).length;
  conferir(pares.length > ANTES_DE_RECARREGAR && finalistas > 0, `a amostra tem ${pares.length} pares, ${finalistas} de finalista e ${pares.length - finalistas} de controle`);
  conferir(new Set(pares).size === pares.length && !pares.some(id => jaVotados.includes(id)), `nenhum par se repete e nenhum dos ${jaVotados.length} já votados volta`);
  const esperados = {};

  await comOsVotosAntigosDoDono(pagina, jaVotados);
  conferir(await pagina.locator('#julgar .par').count() === 1, `com os ${jaVotados.length} votos antigos do dono já no navegador, a página abre num par da amostra`);
  await votar(pagina, 0, ANTES_DE_RECARREGAR, esperados);
  conferir(iguais(await guardadosNoNavegador(pagina, pares), esperados), `${ANTES_DE_RECARREGAR} votos guardados no navegador`);
  await pagina.reload();
  conferir(await pagina.locator('#julgar .guarda').getAttribute('data-guardados') === String(ANTES_DE_RECARREGAR), `depois de recarregar, a página mostra ${ANTES_DE_RECARREGAR} votos guardados`);
  conferir(!(await pagina.locator('#julgar .par').getAttribute('data-par') in esperados), 'depois de recarregar, o par aberto é um que ainda não foi julgado');

  await votar(pagina, ANTES_DE_RECARREGAR, pares.length, esperados);
  conferir(Object.keys(esperados).length === pares.length && pares.every(id => id in esperados), `votei nos ${pares.length} pares, cada um uma vez`);
  await pagina.getByRole('heading', { name: 'Resultado do seu julgamento' }).waitFor();
  conferir(iguais(await guardadosNoNavegador(pagina, pares), esperados), `os ${pares.length} votos estão guardados no navegador`);

  await pagina.reload();
  await pagina.getByRole('heading', { name: 'Resultado do seu julgamento' }).waitFor();
  conferir(await pagina.locator('#julgar .guarda').getAttribute('data-guardados') === String(pares.length), `depois de recarregar, a página mostra os ${pares.length} votos`);
  conferir(iguais(await guardadosNoNavegador(pagina, pares), esperados), 'depois de recarregar, os votos guardados são os mesmos');
  conferir(await pagina.locator('#julgar [data-par-julgado]').count() === pares.length + jaVotados.length, `o resultado mostra, par a par, os ${pares.length} da amostra e os ${jaVotados.length} de antes`);
  conferir(await pagina.locator('#julgar [data-regua]').count() === 2, 'o resultado tem a régua dos juízes IA nos dois Idiomas');

  const { nome, conteudo } = await baixar(pagina);
  conferir(conteudo.julgados === pares.length && conteudo.votos.length === pares.length, `o arquivo baixado (${nome}) tem os ${pares.length} votos`);
  conferir(iguais(votosDoArquivo(conteudo), esperados), 'cada voto do arquivo é o voto dado, com a caixa de erro grave');
  conferir(conteudo.votos.filter(linha => linha.tipo === 'finalista').length === finalistas, `${finalistas} votos do arquivo são de finalista`);
  conferir(conteudo.votos_ja_dados.length === jaVotados.length, `o arquivo leva junto os ${jaVotados.length} votos de antes`);
  conferir(juizes.every(juiz => conteudo.com_os_juizes.find(conta => conta.juiz === juiz)?.pares > 0), `o arquivo compara os votos com cada juiz (${juizes.join(', ')})`);

  const guardados = Object.keys(await tudoOQueONavegadorGuarda(pagina));
  conferir(jaVotados.every(id => guardados.includes(id)), `os ${jaVotados.length} votos antigos continuam guardados no navegador`);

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
