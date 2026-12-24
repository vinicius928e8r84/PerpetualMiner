'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { fichaDoRepositorio, hashesDasImagens, impressaoDaFicha } = require('./ficha.js');
const { SITUACOES } = require('./painel.js');
const { sincronizar, lerEstado, guardarEstado, principal } = require('./sincronizar.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const ficha = fichaDoRepositorio(RAIZ);
const IGUAL = { descricao: ficha.descricao, finalidadeUnica: ficha.finalidadeUnica, hostPermission: ficha.hostPermission, politica: ficha.politica, justificativas: ficha.justificativas };
const SINCRONIZADA = { imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: false, sincronizado: impressaoDaFicha(ficha), rascunho: null };
const RASCUNHO = { impressao: impressaoDaFicha(ficha), imagens: hashesDasImagens(ficha.imagens), revisaoAnterior: false };
const SALVO = { ...SINCRONIZADA, pendenteDeEnvio: true, sincronizado: 'a impressão de antes', rascunho: RASCUNHO };
const SEM_ENVIO = { imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: false };

function painelDeMentira({ lido = IGUAL, envio = { enviado: true }, situacao = SITUACOES.publicada, ...troca } = {}) {
  const chamadas = [];
  return {
    chamadas,
    ler: async () => lido,
    lerSituacao: async () => situacao,
    preencher: async mudanca => chamadas.push(['preencher', mudanca.textos, mudanca.permissoes]),
    trocarImagens: async grupos => chamadas.push(['imagens', grupos]),
    salvar: async () => chamadas.push(['salvar']),
    enviarParaRevisao: async () => {
      chamadas.push(['enviar']);
      return envio;
    },
    guardarPrints: async pasta => {
      chamadas.push(['prints', pasta]);
      return [`${pasta}/listagem.png`];
    },
    ...troca,
  };
}

async function rodar({ painel, estado = SEM_ENVIO, ensaio = false }) {
  const estados = [];
  const linhas = [];
  const resultado = await sincronizar({ ficha, painel, estado, guardarOEstado: novo => estados.push(novo), ensaio, pastaDasEvidencias: '/ev', registrar: linha => linhas.push(linha) });
  return { resultado, estados, linhas, chamadas: painel.chamadas };
}

async function rodarOComando({ estado, argv = [], painel = painelDeMentira(), aoAbrir = () => {}, conferirAOrigem = () => {}, textoDoRegistro }) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-ficha-comando-'));
  const env = { PM_LOJA_PERFIL: path.join(pasta, 'perfil'), PM_LOJA_EDITOR: 'ed1' };
  const arquivo = path.join(pasta, 'ficha-estado.json');
  const linhas = [];
  let entradas = 0;
  const comOPainel = async (configuracao, agir) => {
    entradas += 1;
    aoAbrir();
    return agir(painel);
  };
  try {
    if (estado) guardarEstado(arquivo, estado);
    if (textoDoRegistro !== undefined) fs.writeFileSync(arquivo, textoDoRegistro);
    const erro = await principal(argv, env, linha => linhas.push(linha), { abrirOPainel: comOPainel, conferirAOrigem }).then(() => null, falha => falha);
    const registro = fs.existsSync(arquivo) ? fs.readFileSync(arquivo, 'utf8') : null;
    return { entradas, erro, linhas, registro, estado: textoDoRegistro === undefined ? lerEstado(arquivo) : null, chamadas: painel.chamadas };
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}

module.exports = { ficha, RAIZ, IGUAL, SINCRONIZADA, RASCUNHO, SALVO, SEM_ENVIO, painelDeMentira, rodar, rodarOComando };
