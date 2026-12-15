'use strict';

const fs = require('fs');
const path = require('path');
const { camposDoRepositorio } = require('./ankiweb-pagina.js');

const ANKIWEB = 'https://ankiweb.net';
const CODIGO_DO_COMPLEMENTO = '1108882947';
const PAGINA_DE_LOGIN = `${ANKIWEB}/account/login`;
const PAGINA_DE_ENVIO = `${ANKIWEB}/shared/upload?id=${CODIGO_DO_COMPLEMENTO}`;
const ENDERECO_DO_ENVIO = `${ANKIWEB}/svc/shared/upload-addon`;
const PAGINA_DE_INFORMACOES = `/shared/info/${CODIGO_DO_COMPLEMENTO}`;
const PAGINA_DOS_COMPLEMENTOS = `${ANKIWEB}/shared/addons/`;
const ESPERA_EM_MS = 45000;
const ESPERA_DO_CORPO_EM_MS = 3000;
const RAIZ = path.resolve(__dirname, '..', '..');

const lerDoRepositorio = caminho => fs.readFileSync(path.join(RAIZ, caminho), 'utf8');

const CAMPOS_DA_PAGINA = [
  { nome: 'título', rotulo: /^title/i, valor: () => camposDoRepositorio(lerDoRepositorio).titulo },
  { nome: 'descrição', rotulo: /^description/i, obrigatorio: true, localizar: pagina => pagina.getByLabel(/^description/i).or(pagina.locator('form textarea')), valor: () => camposDoRepositorio(lerDoRepositorio).descricao },
  { nome: 'página de suporte', rotulo: /support/i, valor: () => camposDoRepositorio(lerDoRepositorio).suporte },
  { nome: 'tags', rotulo: /^tags/i, valor: () => camposDoRepositorio(lerDoRepositorio).tags },
  { nome: 'licença', rotulo: /^licen[cs]e/i, valor: () => camposDoRepositorio(lerDoRepositorio).licenca },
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

async function escreverOsCampos(pagina) {
  const preenchidos = [];
  for (const campo of CAMPOS_DA_PAGINA) {
    const achado = (campo.localizar ? campo.localizar(pagina) : pagina.getByLabel(campo.rotulo)).first();
    if (!(await achado.count())) {
      if (campo.obrigatorio) throw new Error(`o formulário de envio não tem o campo ${campo.nome} (o formulário de ${PAGINA_DOS_COMPLEMENTOS} mudou?); nada foi enviado`);
      continue;
    }
    await achado.fill(campo.valor());
    preenchidos.push(campo.nome);
  }
  return { preenchidos };
}

async function guardarATela(pagina, destino) {
  const formulario = pagina.locator('form').filter({ has: pagina.locator('input[type=file]') }).first();
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  await formulario.screenshot({ path: destino, mask: [pagina.locator('input[type=password]')] });
}

function telaDepoisDoSave(destinoDaTela) {
  const { dir, name, ext } = path.parse(destinoDaTela);
  return path.join(dir, `${name}-depois${ext}`);
}
async function guardarATelaDepoisDoSave(pagina, destino, avisar) {
  try {
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    await pagina.screenshot({ path: destino, mask: [pagina.locator('input[type=password]'), pagina.locator('nav, header')] });
  } catch (erro) {
    avisar(`não deu para guardar o print depois do Save: ${erro.message}`);
  }
}
async function motivoDaRecusa(resposta) {
  let relogio;
  const semCorpo = new Promise(resolver => { relogio = setTimeout(() => resolver(''), ESPERA_DO_CORPO_EM_MS); });
  try {
    return await Promise.race([resposta.text().catch(() => ''), semCorpo]);
  } finally {
    clearTimeout(relogio);
  }
}

async function esperarOSave(pagina) {
  const resposta = pagina.waitForResponse(
    r => r.url().startsWith(ENDERECO_DO_ENVIO) && r.request().method() === 'POST',
    { timeout: ESPERA_EM_MS },
  ).catch(() => {
    throw new Error(`o AnkiWeb não respondeu ao Save (POST ${ENDERECO_DO_ENVIO}) em ${ESPERA_EM_MS / 1000} s; não dá para dizer se o arquivo subiu`);
  });
  const [resultado] = await Promise.all([resposta, pagina.getByRole('button', { name: 'Save', exact: true }).click()]);
  if (resultado.status() !== 200) {
    const motivo = (await motivoDaRecusa(resultado)).trim().slice(0, 300);
    const detalhe = motivo ? `: ${motivo}` : '';
    throw new Error(`o AnkiWeb recusou o envio (HTTP ${resultado.status()})${detalhe}`);
  }
  try {
    await pagina.waitForURL(endereco => new URL(endereco).pathname === PAGINA_DE_INFORMACOES, { timeout: ESPERA_EM_MS });
  } catch {
    throw new Error(`o AnkiWeb respondeu 200 ao Save, mas a página não foi para ${PAGINA_DE_INFORMACOES}; confira a página do complemento antes de tentar de novo`);
  }
}

async function enviar(pagina, destinoDaTelaDepois, avisar) {
  try {
    await esperarOSave(pagina);
  } finally {
    await guardarATelaDepoisDoSave(pagina, destinoDaTelaDepois, avisar);
  }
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
    const campos = await escreverOsCampos(pagina);
    avisar(`campos escritos com o texto do repositório: ${campos.preenchidos.join(', ') || 'nenhum'}`);
    await guardarATela(pagina, destinoDaTela);
    if (ensaio) return { enviado: false, campos };
    await enviar(pagina, telaDepoisDoSave(destinoDaTela), avisar);
    return { enviado: true, campos };
  } catch (erro) {
    throw new Error(esconder(erro.message, [usuario, senha]));
  } finally {
    await navegador.close();
  }
}

module.exports = { PAGINA_DE_LOGIN, PAGINA_DE_ENVIO, CAMPOS_DA_PAGINA, esconder, enviarAoAnkiWeb };
