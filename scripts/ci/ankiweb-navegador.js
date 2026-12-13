'use strict';

const fs = require('fs');
const path = require('path');

const ANKIWEB = 'https://ankiweb.net';
const CODIGO_DO_COMPLEMENTO = '1108882947';
const PAGINA_DE_LOGIN = `${ANKIWEB}/account/login`;
const PAGINA_DE_ENVIO = `${ANKIWEB}/shared/upload?id=${CODIGO_DO_COMPLEMENTO}`;
const PAGINA_DOS_COMPLEMENTOS = `${ANKIWEB}/shared/addons/`;
const ESPERA_EM_MS = 45000;
const RAIZ = path.resolve(__dirname, '..', '..');

const CAMPOS_DA_PAGINA = [
  { nome: 'título', rotulo: /^title/i, valor: 'PerpetualMiner · Cartões de frases com IA' },
  { nome: 'descrição', rotulo: /^description/i, valor: () => fs.readFileSync(path.join(RAIZ, 'docs', 'ankiweb', 'pagina.html'), 'utf8') },
  { nome: 'página de suporte', rotulo: /support/i, valor: 'https://github.com/vinicius928e8r84/PerpetualMiner/issues' },
  { nome: 'tags', rotulo: /^tags/i, valor: 'english russian mining' },
  { nome: 'licença', rotulo: /^licen[cs]e/i, valor: 'AGPL-3.0' },
];

function esconder(texto, segredos) {
  return segredos.filter(segredo => segredo && segredo.length > 0).reduce((saida, segredo) => saida.split(segredo).join('***'), String(texto));
}

async function entrar(pagina, { usuario, senha }) {
  await pagina.goto(PAGINA_DE_LOGIN, { waitUntil: 'networkidle' });
  await pagina.getByPlaceholder('Email').fill(usuario);
  await pagina.getByPlaceholder('Password').fill(senha);
  await pagina.getByRole('button', { name: 'Log In' }).click();
  try {
    await pagina.waitForURL(endereco => !new URL(endereco).pathname.startsWith('/account/login'), { timeout: ESPERA_EM_MS });
  } catch {
    throw new Error('o AnkiWeb não deixou entrar com ANKIWEB_USUARIO e ANKIWEB_SENHA (senha errada, verificação extra ou a tela de login mudou); nada foi enviado');
  }
}

async function abrirOEnvio(pagina) {
  await pagina.goto(PAGINA_DE_ENVIO, { waitUntil: 'networkidle' });
  const arquivo = pagina.locator('input[type=file]').first();
  try {
    await arquivo.waitFor({ state: 'attached', timeout: ESPERA_EM_MS });
  } catch {
    throw new Error(`a página de envio ${PAGINA_DE_ENVIO} não tem o campo de arquivo (o formulário de ${PAGINA_DOS_COMPLEMENTOS} mudou?); nada foi enviado`);
  }
  return arquivo;
}

async function conferirOsCampos(pagina) {
  const mantidos = [];
  const preenchidos = [];
  for (const campo of CAMPOS_DA_PAGINA) {
    const achado = pagina.getByLabel(campo.rotulo).first();
    if (!(await achado.count())) continue;
    if ((await achado.inputValue()).trim()) {
      mantidos.push(campo.nome);
      continue;
    }
    await achado.fill(typeof campo.valor === 'function' ? campo.valor() : campo.valor);
    preenchidos.push(campo.nome);
  }
  return { mantidos, preenchidos };
}

async function guardarATela(pagina, destino) {
  const formulario = pagina.locator('form').filter({ has: pagina.locator('input[type=file]') }).first();
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  await formulario.screenshot({ path: destino, mask: [pagina.locator('input[type=password]')] });
}

async function enviar(pagina) {
  await pagina.getByRole('button', { name: /upload|submit|update|save/i }).last().click();
  await pagina.waitForLoadState('networkidle', { timeout: ESPERA_EM_MS });
  const erro = pagina.locator('.alert-danger, [role=alert]').first();
  if (await erro.count()) throw new Error(`o AnkiWeb recusou o envio: ${(await erro.innerText()).trim().slice(0, 300)}`);
}

async function lancarPlaywright() {
  const { createRequire } = require('module');
  const { chromium } = createRequire(path.join(RAIZ, 'e2e', 'package.json'))('@playwright/test');
  return chromium.launch();
}

async function enviarAoAnkiWeb({ arquivo, ensaio, usuario, senha, destinoDaTela, lancar = lancarPlaywright, avisar = () => {} }) {
  const navegador = await lancar();
  try {
    const pagina = await (await navegador.newContext({ locale: 'en-US' })).newPage();
    await entrar(pagina, { usuario, senha });
    const campoDoArquivo = await abrirOEnvio(pagina);
    await campoDoArquivo.setInputFiles(arquivo);
    const campos = await conferirOsCampos(pagina);
    avisar(`campos que a página já tinha: ${campos.mantidos.join(', ') || 'nenhum'}; preenchidos por nós: ${campos.preenchidos.join(', ') || 'nenhum'}`);
    await guardarATela(pagina, destinoDaTela);
    if (ensaio) return { enviado: false, campos };
    await enviar(pagina);
    return { enviado: true, campos };
  } catch (erro) {
    throw new Error(esconder(erro.message, [usuario, senha]));
  } finally {
    await navegador.close();
  }
}

module.exports = { PAGINA_DE_LOGIN, PAGINA_DE_ENVIO, CAMPOS_DA_PAGINA, esconder, enviarAoAnkiWeb };
