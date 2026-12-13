#!/usr/bin/env node
'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const CONFIGURACAO = path.join('relato', 'worker', 'wrangler.toml');
const WRANGLER = path.join('relato', 'worker', 'node_modules', '.bin', 'wrangler');
const AMBIENTE_DOS_SEGREDOS = 'publicacao';
const SEGREDOS = ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'];
const SHA_INTEIRO = /^[0-9a-f]{40}$/;
const TENTATIVAS = 12;
const SEGUNDOS_ENTRE_TENTATIVAS = 10;

const segredosQueFaltam = env => SEGREDOS.filter(nome => !(env[nome] || '').trim());

function mensagemDeSegredos(faltam) {
  return [
    `faltam segredos do Environment "${AMBIENTE_DOS_SEGREDOS}" para publicar o servidor de relatos: ${faltam.join(', ')}.`,
    'Como criar:',
    '1. CLOUDFLARE_API_TOKEN: em https://dash.cloudflare.com/profile/api-tokens › Create Token › Create Custom Token (ou o modelo "Edit Cloudflare Workers"), com estas permissões:',
    '   - Account › Workers Scripts › Edit',
    '   - Account › Account Settings › Read',
    '   - Zone › Workers Routes › Edit',
    '   - Zone › DNS › Edit (o domínio personalizado relato.perpetualminer.com cria o registro sozinho)',
    '   - Zone › Zone › Read',
    '   Em Account Resources, a conta dona do Worker; em Zone Resources, só a zona perpetualminer.com.',
    '2. CLOUDFLARE_ACCOUNT_ID: o "Account ID" da conta, na página inicial dela no painel da Cloudflare (coluna da direita).',
    `3. Guarde os dois em Settings › Environments › ${AMBIENTE_DOS_SEGREDOS} › Environment secrets (ou \`gh secret set CLOUDFLARE_API_TOKEN --env ${AMBIENTE_DOS_SEGREDOS}\`), não nos segredos do repositório e nunca em arquivo: o Environment só libera os segredos a jobs que rodam na main.`,
    'Depois rode este workflow de novo (Actions › Publicar o servidor de relatos › Run workflow).',
  ].join('\n');
}

function enderecoDoWorker(textoDoWrangler) {
  const achado = /pattern\s*=\s*"([^"]+)"/.exec(textoDoWrangler);
  if (!achado) throw new Error(`não achei o domínio do Worker (route pattern) em ${CONFIGURACAO}`);
  return `https://${achado[1]}`;
}

function implantar(sha, env = process.env) {
  execFileSync(path.join(RAIZ, WRANGLER), ['deploy', '--config', CONFIGURACAO, '--var', `COMMIT:${sha}`], { cwd: RAIZ, env, stdio: ['ignore', 'inherit', 'inherit'] });
}

async function versaoPublicada(endereco, buscar = globalThis.fetch) {
  const resposta = await buscar(`${endereco}/versao`);
  if (!resposta.ok) throw new Error(`o Worker respondeu ${resposta.status} em /versao`);
  return (await resposta.json()).commit ?? null;
}

const dormir = segundos => new Promise(resolver => setTimeout(resolver, segundos * 1000));

async function esperarOCommit({ sha, endereco, ambiente }) {
  let ultimo = 'sem resposta';
  for (let i = 0; i < TENTATIVAS; i++) {
    try {
      const commit = await ambiente.versaoPublicada(endereco);
      if (commit === sha) return;
      ultimo = `commit ${commit}`;
    } catch (erro) {
      ultimo = erro.message;
    }
    await ambiente.dormir(SEGUNDOS_ENTRE_TENTATIVAS);
  }
  throw new Error(`o deploy terminou, mas ${endereco}/versao não passou a dizer o commit ${sha} (última leitura: ${ultimo})`);
}

async function executar({ env, ambiente }) {
  if (env.GITHUB_REF !== 'refs/heads/main') throw new Error(`só a main publica o servidor de relatos; este workflow rodou em ${env.GITHUB_REF || 'um ref desconhecido'}, e nada foi publicado`);
  const faltam = segredosQueFaltam(env);
  if (faltam.length) throw new Error(mensagemDeSegredos(faltam));
  const sha = env.GITHUB_SHA || '';
  if (!SHA_INTEIRO.test(sha)) throw new Error('GITHUB_SHA não é um commit inteiro: o deploy grava o commit em /versao e não sabe qual');
  const endereco = enderecoDoWorker(ambiente.lerWrangler());
  ambiente.implantar(sha);
  await esperarOCommit({ sha, endereco, ambiente });
  return { sha, endereco };
}

module.exports = { SEGREDOS, segredosQueFaltam, mensagemDeSegredos, enderecoDoWorker, esperarOCommit, executar };

if (require.main === module) {
  const ambiente = {
    lerWrangler: () => fs.readFileSync(path.join(RAIZ, CONFIGURACAO), 'utf8'),
    implantar,
    versaoPublicada,
    dormir,
  };
  executar({ env: process.env, ambiente }).then(({ sha, endereco }) => {
    const linha = `Publicado: o Worker do relato em ${endereco} está no commit ${sha.slice(0, 7)}`;
    console.log(linha);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Publicação do servidor de relatos\n\n${linha}\n`);
  }, erro => {
    console.error(erro.message);
    process.exit(1);
  });
}
