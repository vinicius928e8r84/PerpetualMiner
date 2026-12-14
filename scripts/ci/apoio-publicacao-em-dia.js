'use strict';

const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const { impressaoDoTexto } = require('./regras-do-firestore.js');
const os = require('os');
const path = require('path');

const HORA = 3600 * 1000;
const AGORA = Date.UTC(2026, 11, 12, 8, 45);
const horasAtras = horas => Math.floor((AGORA - horas * HORA) / 1000);

function repositorio() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-em-dia-'));
  const git = (...args) => execFileSync('git', ['-C', pasta, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }).trim();
  git('init', '-q', '-b', 'main');
  const commitar = (arquivos, horas, assunto) => {
    for (const [nome, texto] of Object.entries(arquivos)) {
      fs.mkdirSync(path.dirname(path.join(pasta, nome)), { recursive: true });
      fs.writeFileSync(path.join(pasta, nome), texto);
    }
    git('add', '-A');
    const data = `${horasAtras(horas)} +0000`;
    execFileSync('git', ['-C', pasta, 'commit', '-q', '-m', assunto], { env: { ...process.env, GIT_AUTHOR_DATE: data, GIT_COMMITTER_DATE: data, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
    return git('rev-parse', 'HEAD');
  };
  return { git, commitar, pasta };
}

const SEM_EXECUCOES = () => [];

const FICHA_DO_REPOSITORIO = {
  descricao: 'Descrição da loja.',
  resumo: 'Resumo da loja.',
  politica: 'https://exemplo.test/privacidade/',
  imagens: { icone: [{}], capturas: [{}, {}], promoPequena: [{}], promoGrande: [{}] },
};
const FICHA_PUBLICA = { descricao: 'Descrição da loja.', resumo: 'Resumo da loja.', politica: 'https://exemplo.test/privacidade/', capturas: 2, icone: true, promoPequena: true, promoGrande: true };

function ambienteDe(repo, { versaoNoAnkiWeb = '0.4.58', publicadoNoRelato = { commit: null }, publicadoNaLanding, regrasNoAr, textoDoAnkiWeb = [], fichaPublica = FICHA_PUBLICA, execucoes = SEM_EXECUCOES, issue = {} } = {}) {
  return {
    git: (...args) => repo.git(...args),
    gitOk: (...args) => spawnSync('git', ['-C', repo.pasta, ...args]).status === 0,
    versaoNoAnkiWeb: async () => {
      if (versaoNoAnkiWeb instanceof Error) throw versaoNoAnkiWeb;
      return { versao: versaoNoAnkiWeb };
    },
    camposDiferentesNoAnkiWeb: async () => {
      if (textoDoAnkiWeb instanceof Error) throw textoDoAnkiWeb;
      return textoDoAnkiWeb;
    },
    versaoDoRelato: async () => {
      if (publicadoNoRelato instanceof Error) throw publicadoNoRelato;
      return publicadoNoRelato;
    },
    enderecoDoRelato: 'https://relato.exemplo',
    versaoDaLanding: async () => {
      if (publicadoNaLanding instanceof Error) throw publicadoNaLanding;
      return publicadoNaLanding ?? { commit: repo.git('rev-parse', 'HEAD') };
    },
    enderecoDaLanding: 'https://landing.exemplo',
    fichaPublica: async () => {
      if (fichaPublica instanceof Error) throw fichaPublica;
      return fichaPublica;
    },
    fichaDoRepositorio: () => FICHA_DO_REPOSITORIO,
    regrasNoAr: regrasNoAr ?? impressaoDoTexto(repo.git('show', 'HEAD:docs/seguranca/firestore.rules')),
    execucoes: async workflow => execucoes(workflow),
    repositorio: 'dono/repo',
    agora: () => AGORA,
    urlDaExecucao: 'https://github.com/dono/repo/actions/runs/5',
    issue,
  };
}
const config = versao => `VERSAO = "${versao}"\n`;
const item = (resultado, parte) => resultado.avaliados.find(avaliado => avaliado.nome.includes(parte));

const LISTA_DA_LANDING = 'main preview/site/sobre.html sobre/index.html\nmain veio/tokens.css veio/tokens.css\nsite privacidade/index.html privacidade/index.html\n';
const BASE = { 'complemento/configuracao.py': config('0.4.57'), 'relato/worker/src/a.mjs': 'a', 'lib/a.js': 'a', 'manifest.json': '{}', 'scripts/site/arvore-da-landing.txt': LISTA_DA_LANDING, 'preview/site/sobre.html': 'a', 'veio/tokens.css': 'a', 'docs/seguranca/firestore.rules': 'regra a\n' };

function repositorioEmDia() {
  const repo = repositorio();
  repo.commitar({ ...BASE, 'complemento/configuracao.py': config('0.4.58') }, 100, 'tudo');
  const enviada = repo.git('rev-parse', 'HEAD');
  repo.git('tag', 'extensao/v5.0.1');
  repo.commitar({ 'docs/nota.md': 'só texto' }, 50, 'doc');
  return { repo, enviada };
}

function repositorioComTudoAtrasado() {
  const repo = repositorio();
  repo.commitar(BASE, 200, 'base');
  const velha = repo.git('rev-parse', 'HEAD');
  repo.git('tag', 'extensao/v5.0.1');
  repo.commitar({ 'complemento/configuracao.py': config('0.4.58') }, 30, 'Conexão 0.4.58: versão dada no merge');
  repo.commitar({ 'relato/worker/src/a.mjs': 'b' }, 28, 'worker novo');
  repo.commitar({ 'lib/a.js': 'b' }, 26, 'extensão nova');
  repo.commitar({ 'docs/seguranca/firestore.rules': 'regra b\n' }, 27, 'regras novas');
  repo.commitar({ 'veio/tokens.css': 'b' }, 25, 'tokens novos');
  return { repo, velha };
}

const REGRAS_ANTIGAS_NO_AR = impressaoDoTexto('regra a\n');

module.exports = { FICHA_PUBLICA, FICHA_DO_REPOSITORIO, REGRAS_ANTIGAS_NO_AR, impressaoDoTexto, HORA, AGORA, horasAtras, repositorio, ambienteDe, config, item, LISTA_DA_LANDING, BASE, repositorioEmDia, repositorioComTudoAtrasado };
