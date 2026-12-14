#!/usr/bin/env node
'use strict';

const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { PASTAS_DE_RUNTIME, FORA_DO_PACOTE } = require('../arquivos-do-pacote.js');
const { executarGh } = require('./gh.js');
const { compararVersoes, ultimaEnviada, PREFIXO_DA_TAG } = require('./loja-decisao.js');
const { ARQUIVO_DAS_REGRAS, impressaoDoTexto } = require('./regras-do-firestore.js');
const { TITULO_DA_ISSUE, ROTULO_DA_ISSUE, emDia, pendente, desconhecido, avaliarTodos, textoDoResumo, corpoDaIssue, resumirExecucoes } = require('./publicacao-decisao.js');
const { enderecoDoWorker } = require('./publicar-o-relato.js');
const { camposQueDiferemNaPagina, ARQUIVO_DOS_CAMPOS, ARQUIVO_DA_DESCRICAO } = require('./ankiweb-pagina.js');
const { coletarFicha, REFAZER: REFAZER_A_FICHA } = require('./ficha-da-loja-em-dia.js');
const { fichaDoRepositorio } = require('../ficha-da-loja/ficha.js');
const { lerFichaPublica } = require('../ficha-da-loja/ficha-publica.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const NOMES = { ankiweb: 'Conexão com o Anki no AnkiWeb', relato: 'Servidor de relatos', loja: 'Extensão na Chrome Web Store', landing: 'Landing perpetualminer.com', firestore: 'Regras do Firestore' };
const WORKFLOWS_DE_PUBLICACAO = { ankiweb: 'publicar-no-ankiweb.yml', relato: 'publicar-o-relato.yml', loja: 'publicar-na-loja.yml', firestore: 'publicar-as-regras-do-firestore.yml' };
const WORKFLOW_DO_CHECK = 'publicacao-em-dia.yml';
const LISTA_DA_LANDING = 'scripts/site/arvore-da-landing.txt';
const SCRIPT_DA_LANDING = 'scripts/site/publicar-a-landing.sh';
const REFAZER_A_LANDING = 'ela é publicada por um cron da VPS, sem workflow: entre na VPS e rode à mão o comando do cron (git fetch da main e scripts/site/publicar-a-landing.sh; docs/publicacao.md, seção Landing)';
const CODIGO_DO_WORKER = ['relato/worker', ':(exclude)relato/worker/test', ':(exclude)relato/worker/LEIA-ME.md'];
const ENDERECO_DA_LANDING = 'https://perpetualminer.com';
const SHA_INTEIRO = /^[0-9a-f]{40}$/;
const LINHA_DA_VERSAO = /^VERSAO = "([^"]+)"/m;

const entraNoPacote = caminho => {
  const partes = caminho.split('/');
  if (FORA_DO_PACOTE.some(regra => regra.test(caminho))) return false;
  return caminho === 'manifest.json' || (partes.length === 1 && /\.(js|html|css)$/.test(caminho)) || PASTAS_DE_RUNTIME.includes(partes[0]);
};

const emMilissegundos = textoEmSegundos => Number(textoEmSegundos) * 1000;
const menor = numeros => numeros.reduce((a, b) => Math.min(a, b));

function commitsQueMudam(ambiente, intervalo, caminhos = []) {
  const saida = ambiente.git('log', '--first-parent', '-m', '--format=%x01%ct', '--name-only', intervalo, ...(caminhos.length ? ['--', ...caminhos] : []));
  return saida.split('\x01').filter(Boolean).map(bloco => {
    const [hora, ...arquivos] = bloco.split('\n').map(linha => linha.trim()).filter(Boolean);
    return { quando: emMilissegundos(hora), arquivos };
  });
}

function versoesDaMain(ambiente) {
  const saida = ambiente.git('log', '--first-parent', '-m', '--format=%H %ct', '-G^VERSAO = ', '--', 'complemento/configuracao.py');
  return saida.split('\n').filter(Boolean).map(linha => {
    const [sha, hora] = linha.split(' ');
    const versao = LINHA_DA_VERSAO.exec(ambiente.git('show', `${sha}:complemento/configuracao.py`));
    return { versao: versao && versao[1], quando: emMilissegundos(hora) };
  });
}

function aPartirDeQuando(ambiente, publicada) {
  const adiante = versoesDaMain(ambiente).filter(commit => commit.versao && compararVersoes(commit.versao, publicada) > 0);
  if (!adiante.length) throw new Error(`nenhum commit da main trouxe uma versão maior que a ${publicada} do AnkiWeb`);
  return menor(adiante.map(commit => commit.quando));
}

async function coletarTextoDoAnkiWeb(ambiente, versao) {
  const nome = NOMES.ankiweb;
  let diferentes;
  try {
    diferentes = await ambiente.camposDiferentesNoAnkiWeb();
  } catch (erro) {
    return desconhecido(nome, `não li o texto da página pública do AnkiWeb: ${erro.message}`, 'confira a conexão com o AnkiWeb e rode este check de novo');
  }
  if (!diferentes.length) return emDia(nome, `a main e o AnkiWeb estão na versão ${versao}, com o mesmo texto de página (${ARQUIVO_DA_DESCRICAO}, ${ARQUIVO_DOS_CAMPOS})`);
  const mudou = ambiente.git('log', '-1', '--first-parent', '-m', '--format=%ct', '--', ARQUIVO_DA_DESCRICAO, ARQUIVO_DOS_CAMPOS);
  const aFazer = 'rode o workflow "Publicar no AnkiWeb" (gh workflow run publicar-no-ankiweb.yml --ref main): com a mesma versão e o texto diferente ele reenvia o arquivo e escreve o texto do repositório na página';
  if (!mudou) return desconhecido(nome, `o texto da página difere do repositório (${diferentes.join(', ')}), e não achei na história da main quando ele mudou`, aFazer);
  return pendente(nome, `a página pública do AnkiWeb tem texto diferente do repositório: ${diferentes.join(', ')}`, emMilissegundos(mudou), aFazer);
}

async function coletarAnkiWeb(ambiente) {
  const nome = NOMES.ankiweb;
  const naMain = LINHA_DA_VERSAO.exec(ambiente.git('show', 'HEAD:complemento/configuracao.py'))[1];
  let publicada;
  try {
    publicada = (await ambiente.versaoNoAnkiWeb()).versao;
  } catch (erro) {
    return desconhecido(nome, `não li a versão que o AnkiWeb serve: ${erro.message}`, 'confira a conexão com o AnkiWeb e rode este check de novo');
  }
  if (compararVersoes(publicada, naMain) >= 0) return coletarTextoDoAnkiWeb(ambiente, publicada);
  let desde;
  try {
    desde = aPartirDeQuando(ambiente, publicada);
  } catch (erro) {
    return desconhecido(nome, `não achei na história da main desde quando a versão ${naMain} espera: ${erro.message}`, 'confira se o checkout do check tem a história inteira (fetch-depth: 0) e rode de novo');
  }
  return pendente(nome, `a main está na versão ${naMain}, o AnkiWeb serve a ${publicada}`, desde,
    'leia o motivo na última execução de "Publicar no AnkiWeb"; sem os segredos ANKIWEB_USUARIO e ANKIWEB_SENHA ele falha dizendo isso (docs/ankiweb/LEIA-ME.md)');
}

async function coletarRelato(ambiente) {
  const nome = NOMES.relato;
  let publicado;
  try {
    publicado = await ambiente.versaoDoRelato();
  } catch (erro) {
    return desconhecido(nome, `não li ${ambiente.enderecoDoRelato}/versao: ${erro.message}`, 'confira se o Worker está no ar e rode este check de novo');
  }
  const conhecido = publicado.commit && ambiente.gitOk('merge-base', '--is-ancestor', publicado.commit, 'HEAD');
  const intervalo = conhecido ? `${publicado.commit}..HEAD` : 'HEAD';
  const pendentes = commitsQueMudam(ambiente, intervalo, CODIGO_DO_WORKER);
  const onde = conhecido ? `o Worker publicado está no commit ${publicado.commit.slice(0, 7)}` : 'o Worker publicado não diz de que commit é (nunca foi publicado por este fluxo)';
  if (!pendentes.length) return emDia(nome, `${onde}, e a main não mudou o código dele desde então`);
  return pendente(nome, `${onde}; a main tem ${pendentes.length} commit(s) em relato/worker que ele não tem`, menor(pendentes.map(c => c.quando)),
    'leia o motivo na última execução de "Publicar o servidor de relatos"; sem CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID ele falha dizendo isso (relato/worker/LEIA-ME.md)');
}

function tagsDaLoja(ambiente) {
  const nomes = ambiente.git('tag', '--list', '--merged', 'HEAD', `${PREFIXO_DA_TAG}*`).split('\n').filter(Boolean);
  return nomes.map(nomeDaTag => ({ nome: nomeDaTag, sha: ambiente.git('rev-list', '-n', '1', nomeDaTag) }));
}

function coletarLoja(ambiente) {
  const nome = NOMES.loja;
  const ultima = ultimaEnviada(tagsDaLoja(ambiente));
  const mudancas = commitsQueMudam(ambiente, ultima ? `${ultima.sha}..HEAD` : 'HEAD').filter(commit => commit.arquivos.some(entraNoPacote));
  const enviada = ultima ? `a última versão enviada à loja foi a ${ultima.versao}` : 'nenhuma versão foi enviada à loja por este fluxo';
  if (!mudancas.length) return emDia(nome, `${enviada}, e a extensão da main não mudou desde então`);
  return pendente(nome, `${enviada}; a main tem ${mudancas.length} commit(s) que mudam a extensão e ainda não foram enviados`, menor(mudancas.map(c => c.quando)),
    'leia o resumo da última execução de "Publicação na loja": ela diz se faltam os segredos CWS_*, se a main está vermelha ou se há versão em revisão, e nesse caso o envio espera (docs/loja/publicacao.md)');
}

const ORIGENS_DA_MAIN = /^main\s+(\S+)/;

function arquivosDaLanding(ambiente) {
  const lista = ambiente.git('show', `HEAD:${LISTA_DA_LANDING}`);
  const origens = lista.split('\n').map(linha => ORIGENS_DA_MAIN.exec(linha.trim())?.[1]).filter(Boolean);
  return [...new Set([...origens, LISTA_DA_LANDING, SCRIPT_DA_LANDING])];
}

async function coletarLanding(ambiente) {
  const nome = NOMES.landing;
  const aFazer = 'confira se o cron da VPS está instalado e rodando (a cada 10 minutos: git fetch e scripts/site/publicar-a-landing.sh) e rode este check de novo (docs/publicacao.md, seção Landing)';
  let publicada;
  try {
    publicada = await ambiente.versaoDaLanding();
  } catch (erro) {
    return desconhecido(nome, `não li ${ambiente.enderecoDaLanding}/versao.json: ${erro.message}`, aFazer);
  }
  if (!publicada.commit) return desconhecido(nome, `${ambiente.enderecoDaLanding}/versao.json não existe ou não diz o commit: a landing no ar não foi publicada por scripts/site/publicar-a-landing.sh, então não há como saber de que commit ela é`, aFazer);
  const conhecido = ambiente.gitOk('merge-base', '--is-ancestor', publicada.commit, 'HEAD');
  const pendentes = commitsQueMudam(ambiente, conhecido ? `${publicada.commit}..HEAD` : 'HEAD', arquivosDaLanding(ambiente));
  const onde = conhecido ? `a landing no ar é do commit ${publicada.commit.slice(0, 7)}` : `a landing no ar diz ser do commit ${publicada.commit.slice(0, 7)}, que a main não conhece`;
  if (!pendentes.length) return emDia(nome, `${onde}, e a main não mudou os arquivos dela desde então`);
  return pendente(nome, `${onde}; a main tem ${pendentes.length} commit(s) que mudam os arquivos dela e ela não tem`, menor(pendentes.map(c => c.quando)), aFazer);
}

async function coletarFirestore(ambiente) {
  const nome = NOMES.firestore;
  const aFazer = 'leia o resumo da última execução de "Publicar as regras do Firestore" (testes das regras no emulador, e a conta de serviço FIREBASE_SERVICE_ACCOUNT do Environment publicacao); o passo "Ler as regras no ar" do check diz se a leitura falhou';
  const noAr = ambiente.regrasNoAr;
  if (!noAr) return desconhecido(nome, 'não li as regras que estão no Firebase: o passo "Ler as regras no ar" do check não deu a impressão delas (segredo FIREBASE_SERVICE_ACCOUNT ausente ou recusado)', aFazer);
  const historia = ambiente.git('log', '--first-parent', '-m', '--format=%H %ct', '--', ARQUIVO_DAS_REGRAS).split('\n').filter(Boolean).map(linha => {
    const [sha, hora] = linha.split(' ');
    return { impressao: impressaoDoTexto(ambiente.git('show', `${sha}:${ARQUIVO_DAS_REGRAS}`)), quando: emMilissegundos(hora) };
  });
  if (!historia.length) return desconhecido(nome, `${ARQUIVO_DAS_REGRAS} não tem histórico na main`, aFazer);
  if (noAr === historia[0].impressao) return emDia(nome, `as regras no Firebase são as da main (impressão ${noAr.slice(0, 7)})`);
  const dela = historia.findIndex(commit => commit.impressao === noAr);
  const pendentes = dela < 0 ? [historia[0]] : historia.slice(0, dela);
  const onde = dela < 0 ? `as regras no Firebase (${noAr === 'nenhuma' ? 'nenhuma publicada' : `impressão ${noAr.slice(0, 7)}`}) não são as de nenhum commit da main` : `as regras no Firebase são as de um commit antigo da main, e a main tem ${pendentes.length} mudança(s) nelas depois`;
  return pendente(nome, onde, menor(pendentes.map(commit => commit.quando)), aFazer);
}

const COLETORES = { ankiweb: coletarAnkiWeb, relato: coletarRelato, loja: coletarLoja, landing: coletarLanding, firestore: coletarFirestore, ficha: coletarFicha };

function comoRefazer(chave, repositorio) {
  const workflow = WORKFLOWS_DE_PUBLICACAO[chave];
  if (workflow) return `\`gh workflow run ${workflow} --ref main --repo ${repositorio}\``;
  return chave === 'ficha' ? REFAZER_A_FICHA : REFAZER_A_LANDING;
}

async function execucoesDoWorkflow(ambiente, workflow, desde) {
  try {
    return resumirExecucoes(await ambiente.execucoes(workflow), desde);
  } catch (erro) {
    return { erro: erro.message };
  }
}

async function acrescentarOQueAjudaARefazer(item, chave, ambiente) {
  if (item.estado === 'em-dia') return item;
  const workflow = WORKFLOWS_DE_PUBLICACAO[chave];
  const execucao = workflow ? await execucoesDoWorkflow(ambiente, workflow, item.desde) : undefined;
  return { ...item, execucao, refazer: comoRefazer(chave, ambiente.repositorio), conferirDeNovo: `gh workflow run ${WORKFLOW_DO_CHECK} --ref main --repo ${ambiente.repositorio}` };
}

async function conferir(ambiente) {
  const itens = [];
  for (const [chave, coletar] of Object.entries(COLETORES)) itens.push(await acrescentarOQueAjudaARefazer(await coletar(ambiente), chave, ambiente));
  return avaliarTodos(itens, ambiente.agora());
}

function atualizarAIssue(resultado, ambiente) {
  const aberta = ambiente.issue.aberta();
  if (resultado.passou) return aberta ? ambiente.issue.fechar(aberta, `Voltou ao dia.\n\n${textoDoResumo(resultado.avaliados)}`) : null;
  const corpo = corpoDaIssue(resultado, ambiente.urlDaExecucao);
  if (aberta) return ambiente.issue.atualizar(aberta, corpo);
  return resultado.atrasados.length ? ambiente.issue.criar(corpo) : null;
}

async function executar({ ambiente }) {
  const resultado = await conferir(ambiente);
  atualizarAIssue(resultado, ambiente);
  return resultado;
}

module.exports = { entraNoPacote, conferir, atualizarAIssue, executar };

const git = (...args) => execFileSync('git', ['-C', RAIZ, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
const gh = (...args) => executarGh(args, { encoding: 'utf8' });

const issueDaGh = () => ({
  aberta: () => JSON.parse(gh('issue', 'list', '--label', ROTULO_DA_ISSUE, '--state', 'open', '--json', 'number', '--limit', '1'))[0]?.number ?? null,
  criar: corpo => {
    gh('label', 'create', ROTULO_DA_ISSUE, '--description', 'Algo na main não chegou a quem usa em 24 h', '--color', 'B60205', '--force');
    gh('issue', 'create', '--title', TITULO_DA_ISSUE, '--label', ROTULO_DA_ISSUE, '--body', corpo);
  },
  atualizar: (numero, corpo) => gh('issue', 'edit', String(numero), '--body', corpo),
  fechar: (numero, comentario) => {
    gh('issue', 'comment', String(numero), '--body', comentario);
    gh('issue', 'close', String(numero));
  },
});

function lerPelaPython(argumentos) {
  const saida = spawnSync('python3', [path.join(__dirname, 'versao_no_ankiweb.py'), ...argumentos], { encoding: 'utf8' });
  if (saida.status !== 0) throw new Error(saida.stderr.trim() || 'a leitura falhou');
  return JSON.parse(saida.stdout);
}

async function versaoDoRelato(endereco) {
  const resposta = await fetch(`${endereco}/versao`);
  if (resposta.status >= 500) throw new Error(`respondeu ${resposta.status}`);
  if (!resposta.ok) return { commit: null };
  return { commit: (await resposta.json()).commit ?? null };
}

async function versaoDaLanding(endereco) {
  const resposta = await fetch(`${endereco}/versao.json?conferir=${Date.now()}`, { cache: 'no-store' });
  if (resposta.status === 404) return { commit: null };
  if (!resposta.ok) throw new Error(`respondeu ${resposta.status}`);
  const commit = (await resposta.json()).commit;
  return { commit: SHA_INTEIRO.test(commit ?? '') ? commit : null };
}

const execucoesDaGh = repositorio => workflow => JSON.parse(gh('run', 'list', '--repo', repositorio, '--workflow', workflow, '--branch', 'main', '--limit', '20', '--json', 'status,conclusion,url,createdAt,event'));

if (require.main === module) {
  const endereco = enderecoDoWorker(fs.readFileSync(path.join(RAIZ, 'relato', 'worker', 'wrangler.toml'), 'utf8'));
  const ambiente = {
    git,
    gitOk: (...args) => spawnSync('git', ['-C', RAIZ, ...args]).status === 0,
    versaoNoAnkiWeb: async () => lerPelaPython([]),
    camposDiferentesNoAnkiWeb: () => camposQueDiferemNaPagina({ lerArquivo: caminho => git('show', `HEAD:${caminho}`) }),
    versaoDoRelato: () => versaoDoRelato(endereco),
    enderecoDoRelato: endereco,
    versaoDaLanding: () => versaoDaLanding(ENDERECO_DA_LANDING),
    enderecoDaLanding: ENDERECO_DA_LANDING,
    regrasNoAr: process.env.REGRAS_DO_FIRESTORE_NO_AR ?? '',
    fichaPublica: () => lerFichaPublica(),
    fichaDoRepositorio: () => fichaDoRepositorio(RAIZ),
    execucoes: execucoesDaGh(process.env.GITHUB_REPOSITORY),
    repositorio: process.env.GITHUB_REPOSITORY,
    agora: () => Date.now(),
    urlDaExecucao: `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`,
    issue: issueDaGh(),
  };
  executar({ ambiente }).then(resultado => {
    const texto = textoDoResumo(resultado.avaliados);
    console.log(texto);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Publicação em dia\n\n${texto}\n`);
    process.exit(resultado.passou ? 0 : 1);
  }, erro => {
    console.error(erro.message);
    process.exit(1);
  });
}
