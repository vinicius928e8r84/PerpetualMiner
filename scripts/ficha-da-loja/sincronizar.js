#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { ID_DA_EXTENSAO, NOMES, fichaDoRepositorio, arquivosDaFicha, camposQueDiferem, hashesDasImagens, imagensQueMudaram, impressaoDaFicha } = require('./ficha.js');
const { abrirPainel, lancarComOPerfil, ENDERECO_DO_PAINEL, SITUACOES } = require('./painel.js');
const { conferirComAMain } = require('./origem.js');
const { semEmail, gravarPrivado } = require('./privado.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const NOMES_DAS_IMAGENS = { icone: 'ícone', capturas: 'capturas de tela', promoPequena: 'imagem promocional pequena', promoGrande: 'imagem promocional grande' };
const ESTADO_VAZIO = { imagens: {}, pendenteDeEnvio: false, sincronizado: null, rascunho: null };
const ENCERRAR = '--encerrar-pendencia';
const OPCOES = ['--ensaio', '--entrar', '--inspecionar', '--semear-imagens', ENCERRAR];
const COMO_ENCERRAR = `se você já conferiu no painel da loja que a ficha foi enviada ou publicada, rode com ${ENCERRAR}, que não abre o navegador`;

const eObjeto = valor => Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor);

function comoRegistro(valor) {
  if (!eObjeto(valor)) throw new Error('o conteúdo não é um registro');
  return valor;
}

function lerEstado(arquivo) {
  try {
    const estado = { ...ESTADO_VAZIO, ...comoRegistro(JSON.parse(fs.readFileSync(arquivo, 'utf8'))) };
    comoRegistro(estado.imagens);
    return estado;
  } catch (erro) {
    if (erro.code === 'ENOENT') return { ...ESTADO_VAZIO };
    throw new Error(`não consegui ler o registro ${arquivo} (${erro.message}); parei sem abrir o painel. Conserte o arquivo, ou apague-o para começar do zero: sem registro, todas as imagens são reenviadas`);
  }
}

function guardarEstado(arquivo, estado) {
  gravarPrivado(arquivo, `${JSON.stringify(estado, null, 2)}\n`);
}

const rascunhoDaFicha = (ficha, revisaoAnterior = false) => ({ impressao: impressaoDaFicha(ficha), imagens: hashesDasImagens(ficha.imagens), revisaoAnterior });

const semPendencia = ({ impressao, imagens }) => ({ imagens, pendenteDeEnvio: false, sincronizado: impressao, rascunho: null });

const estadoSincronizado = ficha => semPendencia(rascunhoDaFicha(ficha));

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
  const situacao = await painel.lerSituacao();
  const semRevisao = [SITUACOES.rascunho, SITUACOES.publicada].includes(situacao);
  const pendente = { ...estado, pendenteDeEnvio: true, rascunho: rascunhoDaFicha(ficha, !semRevisao) };
  await painel.preencher(mudanca, ficha);
  await painel.trocarImagens(mudanca.imagens, ficha);
  guardarOEstado(pendente);
  await painel.salvar();
  const salvo = { ...pendente, imagens: hashesDasImagens(ficha.imagens) };
  guardarOEstado(salvo);
  registrar('rascunho salvo no painel');
  return salvo;
}

async function tentarOEnvio({ ficha, painel, estado, guardarOEstado }) {
  try {
    return await painel.enviarParaRevisao();
  } catch (erro) {
    guardarOEstado({ ...estado, rascunho: rascunhoDaFicha(ficha) });
    throw erro;
  }
}

async function enviarRascunho({ ficha, painel, mudanca, estado, guardarOEstado, registrar }) {
  const resultado = { mudou: mudanca.haMudanca, nomes: descreverMudanca(mudanca) };
  const envio = await tentarOEnvio({ ficha, painel, estado, guardarOEstado });
  if (!envio.enviado) {
    registrar(`o rascunho ficou salvo e não foi enviado para revisão: ${envio.motivo}; nada é tentado de novo sozinho: rode o comando outra vez quando o painel deixar enviar; ${COMO_ENCERRAR}`);
    return { ...resultado, enviou: false };
  }
  guardarOEstado(estadoSincronizado(ficha));
  registrar('enviado para revisão');
  return { ...resultado, enviou: true };
}

const PASSOS = { registrar: 'registrar', enviar: 'enviar', aguardar: 'aguardar', conferir: 'conferir' };

function passoDaFichaIgual(estado, situacao) {
  if (situacao === SITUACOES.publicada) return PASSOS.registrar;
  if (situacao === SITUACOES.emRevisao) return estado.rascunho?.revisaoAnterior ? PASSOS.aguardar : PASSOS.registrar;
  return estado.pendenteDeEnvio ? PASSOS.enviar : PASSOS.conferir;
}

function resolverAFichaIgual({ ficha, estado, situacao, guardarOEstado, registrar }) {
  const passo = passoDaFichaIgual(estado, situacao);
  if (passo === PASSOS.registrar) {
    guardarOEstado(estadoSincronizado(ficha));
    registrar(`a ficha da loja já é a do repositório (${situacao}); nada a fazer`);
  }
  if (passo === PASSOS.aguardar) registrar(`há no painel uma revisão que pode ser de antes do rascunho; rode o comando outra vez quando ela acabar; ${COMO_ENCERRAR}`);
  if (passo === PASSOS.conferir) {
    guardarOEstado({ ...estado, rascunho: rascunhoDaFicha(ficha) });
    registrar(`o painel tem os textos do repositório, mas não foi este comando que os salvou e não dá para dizer que foram enviados (situação lida: ${situacao ?? 'nenhuma que eu conheça'}); confira e, se faltar, envie no painel; ${COMO_ENCERRAR}`);
  }
  return passo !== PASSOS.enviar;
}

async function sincronizar({ ficha, painel, estado, guardarOEstado, ensaio, pastaDasEvidencias, registrar }) {
  const mudanca = oQueMudou({ ficha, lido: await painel.ler(ficha), estado });
  const aEnviar = estado.pendenteDeEnvio && !mudanca.haMudanca;
  if (!mudanca.haMudanca) {
    const resolvida = resolverAFichaIgual({ ficha, estado, situacao: await painel.lerSituacao(), guardarOEstado: ensaio ? () => {} : guardarOEstado, registrar });
    if (resolvida) return { mudou: false, enviou: false };
  }
  anunciar({ mudanca, aEnviar, registrar });
  const contexto = { ficha, painel, mudanca, estado, guardarOEstado, registrar };
  if (ensaio) return ensaiar({ ...contexto, pastaDasEvidencias });
  const salvo = mudanca.haMudanca ? await salvarRascunho(contexto) : estado;
  return enviarRascunho({ ...contexto, estado: salvo });
}

function caminhoReal(caminho) {
  if (fs.existsSync(caminho)) return fs.realpathSync(caminho);
  return path.join(caminhoReal(path.dirname(caminho)), path.basename(caminho));
}

function caminhoForaDoRepositorio(nome, caminho) {
  if (!path.isAbsolute(caminho)) throw new Error(`${nome} tem de ser um caminho por extenso, começando com / (veio "${caminho}"; o ~ não é expandido no arquivo de ambiente)`);
  const relativo = path.relative(fs.realpathSync(RAIZ), caminhoReal(path.resolve(caminho)));
  if (relativo.split(path.sep)[0] !== '..') throw new Error(`${nome} aponta para dentro do repositório, que é público (${caminho}); use uma pasta fora dele`);
  return path.resolve(caminho);
}

function configuracaoDoAmbiente(env) {
  const faltam = ['PM_LOJA_PERFIL', 'PM_LOJA_EDITOR'].filter(nome => !(env[nome] || '').trim());
  if (faltam.length) throw new Error(`faltam variáveis de ambiente: ${faltam.join(', ')} (docs/loja/ficha-automatica.md)`);
  const perfil = caminhoForaDoRepositorio('PM_LOJA_PERFIL', env.PM_LOJA_PERFIL.trim());
  return {
    perfil,
    editor: env.PM_LOJA_EDITOR.trim(),
    id: (env.PM_LOJA_ID || ID_DA_EXTENSAO).trim(),
    estado: caminhoForaDoRepositorio('PM_LOJA_ESTADO', env.PM_LOJA_ESTADO || path.join(path.dirname(perfil), 'ficha-estado.json')),
    evidencias: caminhoForaDoRepositorio('PM_LOJA_EVIDENCIAS', env.PM_LOJA_EVIDENCIAS || path.join(path.dirname(perfil), 'ficha-evidencias')),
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

function opcaoPedida(argv) {
  if (argv.length > 1 || argv.some(opcao => !OPCOES.includes(opcao))) throw new Error(`não entendi "${argv.join(' ')}" e não fiz nada; rode sem opção para sincronizar, ou com uma só destas: ${OPCOES.join(', ')} (docs/loja/ficha-automatica.md)`);
  return argv[0];
}

function encerrarPendencia({ estado: arquivo }, registrar) {
  const { rascunho } = lerEstado(arquivo);
  if (!rascunho) throw new Error(`não há pendência registrada em ${arquivo}; nada mudou`);
  guardarEstado(arquivo, semPendencia(rascunho));
  registrar('pendência encerrada pela sua conferência: a ficha que estava no painel conta como sincronizada');
}

function semearImagens({ estado: arquivo }, ficha, registrar) {
  guardarEstado(arquivo, { ...lerEstado(arquivo), imagens: hashesDasImagens(ficha.imagens) });
  registrar(`as imagens do repositório foram registradas como as que já estão no painel (${arquivo})`);
}

async function sincronizarSeMudou({ configuracao, ficha, ensaio, registrar, abrirOPainel }) {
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
    ensaio,
    pastaDasEvidencias: configuracao.evidencias,
    registrar,
  }));
}

async function executar({ argv, env, registrar, abrirOPainel, conferirAOrigem }) {
  const opcao = opcaoPedida(argv);
  const configuracao = configuracaoDoAmbiente(env);
  if (opcao === '--entrar') return entrar(configuracao, registrar);
  if (opcao === '--inspecionar') return abrirOPainel(configuracao, async painel => registrar(JSON.stringify(await painel.inspecionar(), null, 2)));
  if (opcao === ENCERRAR) return encerrarPendencia(configuracao, registrar);
  const ficha = fichaDoRepositorio(RAIZ);
  conferirAOrigem(RAIZ, arquivosDaFicha(RAIZ, ficha));
  if (opcao === '--semear-imagens') return semearImagens(configuracao, ficha, registrar);
  return sincronizarSeMudou({ configuracao, ficha, ensaio: opcao === '--ensaio', registrar, abrirOPainel });
}

async function principal(argv, env, registrar = console.log, { abrirOPainel = comOPainel, conferirAOrigem = conferirComAMain } = {}) {
  try {
    return await executar({ argv, env, registrar: linha => registrar(semEmail(linha)), abrirOPainel, conferirAOrigem });
  } catch (erro) {
    erro.message = semEmail(erro.message);
    throw erro;
  }
}

module.exports = { lerEstado, guardarEstado, jaSincronizada, oQueMudou, descreverMudanca, sincronizar, configuracaoDoAmbiente, principal };

if (require.main === module) {
  principal(process.argv.slice(2), process.env).catch(erro => {
    console.error(erro.message);
    process.exit(1);
  });
}
