#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { ID_DA_EXTENSAO, NOMES, fichaDoRepositorio, camposQueDiferem, hashesDasImagens, imagensQueMudaram, impressaoDaFicha } = require('./ficha.js');
const { abrirPainel, lancarComOPerfil, ENDERECO_DO_PAINEL } = require('./painel.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const NOMES_DAS_IMAGENS = { icone: 'ícone', capturas: 'capturas de tela', promoPequena: 'imagem promocional pequena', promoGrande: 'imagem promocional grande' };
const ESTADO_VAZIO = { imagens: {}, pendenteDeEnvio: false, sincronizado: null };

function lerEstado(arquivo) {
  try {
    return { ...ESTADO_VAZIO, ...JSON.parse(fs.readFileSync(arquivo, 'utf8')) };
  } catch {
    return { ...ESTADO_VAZIO };
  }
}

function guardarEstado(arquivo, estado) {
  fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  fs.writeFileSync(arquivo, `${JSON.stringify(estado, null, 2)}\n`);
}

const estadoSincronizado = ficha => ({ imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: false, sincronizado: impressaoDaFicha(ficha) });

const jaSincronizada = (ficha, estado) => !estado.pendenteDeEnvio && estado.sincronizado === impressaoDaFicha(ficha);

function oQueMudou({ ficha, lido, estado }) {
  const { textos, permissoes } = camposQueDiferem(ficha, lido);
  const imagens = imagensQueMudaram(ficha.imagens, estado.imagens);
  return { textos, permissoes, imagens, haMudanca: Boolean(textos.length || permissoes.length || imagens.length) };
}

function descreverMudanca({ textos, permissoes, imagens }) {
  return [
    ...textos.map(nome => NOMES[nome]),
    ...permissoes.map(nome => `justificativa de ${nome}`),
    ...imagens.map(grupo => NOMES_DAS_IMAGENS[grupo]),
  ];
}

function anunciar({ mudanca, aEnviar, registrar }) {
  if (mudanca.haMudanca) registrar(`o painel difere do repositório em: ${descreverMudanca(mudanca).join(', ')}`);
  if (aEnviar) registrar('um rascunho já salvo ainda não foi enviado para revisão');
}

async function ensaiar({ ficha, painel, mudanca, pastaDasEvidencias, registrar }) {
  await painel.preencher(mudanca, ficha);
  const prints = await painel.guardarPrints(pastaDasEvidencias);
  const aviso = mudanca.imagens.length ? '; as imagens só são enviadas fora do ensaio' : '';
  registrar(`ensaio: parei antes de salvar; os prints do formulário preenchido estão em ${prints.join(', ')}${aviso}`);
  return { mudou: mudanca.haMudanca, enviou: false, ensaio: true, nomes: descreverMudanca(mudanca) };
}

async function salvarRascunho({ ficha, painel, mudanca, estado, guardarOEstado, registrar }) {
  await painel.preencher(mudanca, ficha);
  await painel.trocarImagens(mudanca.imagens, ficha);
  await painel.salvar();
  guardarOEstado({ ...estado, imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: true });
  registrar('rascunho salvo no painel');
}

async function enviarRascunho({ ficha, painel, mudanca, guardarOEstado, registrar }) {
  const resultado = { mudou: mudanca.haMudanca, nomes: descreverMudanca(mudanca) };
  const envio = await painel.enviarParaRevisao();
  if (!envio.enviado) {
    registrar(`o rascunho ficou salvo e não foi enviado para revisão: ${envio.motivo}; nada é tentado de novo sozinho: rode o comando outra vez quando o painel deixar enviar`);
    return { ...resultado, enviou: false };
  }
  guardarOEstado(estadoSincronizado(ficha));
  registrar('enviado para revisão');
  return { ...resultado, enviou: true };
}

async function sincronizar({ ficha, painel, estado, guardarOEstado, ensaio, pastaDasEvidencias, registrar }) {
  const mudanca = oQueMudou({ ficha, lido: await painel.ler(ficha), estado });
  const aEnviar = estado.pendenteDeEnvio && !mudanca.haMudanca;
  if (!mudanca.haMudanca && !aEnviar) {
    if (!ensaio) guardarOEstado(estadoSincronizado(ficha));
    registrar('a ficha da loja já é a do repositório; nada a fazer');
    return { mudou: false, enviou: false };
  }
  anunciar({ mudanca, aEnviar, registrar });
  const contexto = { ficha, painel, mudanca, estado, guardarOEstado, registrar };
  if (ensaio) return ensaiar({ ...contexto, pastaDasEvidencias });
  if (mudanca.haMudanca) await salvarRascunho(contexto);
  return enviarRascunho(contexto);
}

function configuracaoDoAmbiente(env) {
  const faltam = ['PM_LOJA_PERFIL', 'PM_LOJA_EDITOR'].filter(nome => !(env[nome] || '').trim());
  if (faltam.length) throw new Error(`faltam variáveis de ambiente: ${faltam.join(', ')} (docs/loja/ficha-automatica.md)`);
  const perfil = path.resolve(env.PM_LOJA_PERFIL);
  return {
    perfil,
    editor: env.PM_LOJA_EDITOR.trim(),
    id: (env.PM_LOJA_ID || ID_DA_EXTENSAO).trim(),
    estado: path.resolve(env.PM_LOJA_ESTADO || path.join(path.dirname(perfil), 'ficha-estado.json')),
    evidencias: path.resolve(env.PM_LOJA_EVIDENCIAS || path.join(path.dirname(perfil), 'ficha-evidencias')),
  };
}

async function entrar({ perfil, editor, id }, registrar) {
  const contexto = await lancarComOPerfil({ perfil, comJanela: true });
  const pagina = await contexto.newPage();
  await pagina.goto(`${ENDERECO_DO_PAINEL}/${editor}/${id}/edit`);
  registrar('faça o login na janela que abriu (a senha só é digitada ali, por você); quando o painel da loja aparecer, feche a janela');
  await new Promise(resolver => contexto.on('close', resolver));
}

async function comOPainel(configuracao, agir) {
  const contexto = await lancarComOPerfil({ perfil: configuracao.perfil });
  try {
    const painel = await abrirPainel({ contexto, editor: configuracao.editor, id: configuracao.id });
    return await agir(painel);
  } finally {
    await contexto.close();
  }
}

async function principal(argv, env, registrar = console.log, abrirOPainel = comOPainel) {
  const configuracao = configuracaoDoAmbiente(env);
  if (argv.includes('--entrar')) return entrar(configuracao, registrar);
  const ficha = fichaDoRepositorio(RAIZ);
  if (argv.includes('--semear-imagens')) {
    guardarEstado(configuracao.estado, { ...lerEstado(configuracao.estado), imagens: hashesDasImagens(ficha.imagens) });
    registrar(`as imagens do repositório foram registradas como as que já estão no painel (${configuracao.estado})`);
    return null;
  }
  if (argv.includes('--inspecionar')) {
    return abrirOPainel(configuracao, async painel => registrar(JSON.stringify(await painel.inspecionar(), null, 2)));
  }
  const estado = lerEstado(configuracao.estado);
  if (jaSincronizada(ficha, estado)) {
    registrar(`a ficha não mudou desde a última sincronização (${configuracao.estado}): não abri o painel. Se a página pública ainda difere, veja no painel da loja se a mudança está em revisão ou foi recusada`);
    return { mudou: false, enviou: false };
  }
  return abrirOPainel(configuracao, painel => sincronizar({
    ficha,
    painel,
    estado,
    guardarOEstado: novo => guardarEstado(configuracao.estado, novo),
    ensaio: argv.includes('--ensaio'),
    pastaDasEvidencias: configuracao.evidencias,
    registrar,
  }));
}

module.exports = { lerEstado, guardarEstado, jaSincronizada, oQueMudou, descreverMudanca, sincronizar, configuracaoDoAmbiente, principal };

if (require.main === module) {
  principal(process.argv.slice(2), process.env).catch(erro => {
    console.error(erro.message);
    process.exit(1);
  });
}
