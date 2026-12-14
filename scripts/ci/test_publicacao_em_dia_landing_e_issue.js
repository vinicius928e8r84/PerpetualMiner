'use strict';

const assert = require('assert');
const { corpoDaIssue, resumirExecucoes } = require('./publicacao-decisao.js');
const { conferir } = require('./publicacao-em-dia.js');
const { HORA, AGORA, ambienteDe, item, LISTA_DA_LANDING, BASE, repositorio, repositorioEmDia, repositorioComTudoAtrasado } = require('./apoio-publicacao-em-dia.js');

async function aLandingSoContaOsArquivosDela() {
  const repo = repositorio();
  repo.commitar(BASE, 200, 'base');
  const noAr = repo.git('rev-parse', 'HEAD');
  const aLanding = () => conferir(ambienteDe(repo, { publicadoNaLanding: { commit: noAr } })).then(resultado => item(resultado, 'Landing'));
  repo.commitar({ 'docs/nota.md': 'x', 'veio/componentes.css': 'x', 'relato/worker/src/a.mjs': 'x', 'privacidade/index.html': 'x' }, 100, 'nada disto é da landing: texto, outra pasta do Veio, o Worker e o que mora no outro repositório');
  assert.strictEqual((await aLanding()).estado, 'em-dia', 'só os arquivos "main" da lista contam');
  repo.commitar({ 'scripts/site/publicar-a-landing.sh': '#!/bin/sh\n' }, 80, 'o script que a publica');
  const peloScript = await aLanding();
  assert(peloScript.atrasado && Math.abs(peloScript.horas - 80) < 0.1, 'mudar o script de publicação conta: a landing no ar pode ter sido montada pelo antigo');
  repo.commitar({ 'scripts/site/arvore-da-landing.txt': `${LISTA_DA_LANDING}main scripts/site/index.html index.html\n` }, 60, 'a lista ganha uma linha');
  assert(Math.abs((await aLanding()).horas - 80) < 0.1, 'o relógio é do primeiro commit que faltou, e a própria lista também conta');
  repo.commitar({ 'scripts/site/index.html': 'redireciona\n' }, 40, 'o arquivo que a lista acabou de ganhar');
  assert(Math.abs((await aLanding()).horas - 80) < 0.1, 'e um arquivo que entrou na lista nesse commit conta pela lista nova (lida do HEAD)');
  const depoisDe = repo.git('rev-parse', 'HEAD');
  const emDiaAgora = await conferir(ambienteDe(repo, { publicadoNaLanding: { commit: depoisDe } }));
  assert.strictEqual(item(emDiaAgora, 'Landing').estado, 'em-dia', 'com o commit de hoje no ar não falta nada');
  assert.match(item(emDiaAgora, 'Landing').detalhe, new RegExp(depoisDe.slice(0, 7)));
}

async function soMudarAListaDaLandingDeixaAtrasada() {
  const repo = repositorio();
  repo.commitar(BASE, 200, 'base');
  const noAr = repo.git('rev-parse', 'HEAD');
  const aLanding = () => conferir(ambienteDe(repo, { publicadoNaLanding: { commit: noAr } })).then(resultado => item(resultado, 'Landing'));
  assert.strictEqual((await aLanding()).estado, 'em-dia', 'a landing começa em dia');
  repo.commitar({ 'scripts/site/arvore-da-landing.txt': `${LISTA_DA_LANDING}main scripts/site/index.html index.html\n` }, 60, 'só a lista ganha uma linha');
  const soPelaLista = await aLanding();
  assert(soPelaLista.atrasado && Math.abs(soPelaLista.horas - 60) < 0.1, 'só a lista mudou e a landing no ar foi montada pela antiga: está atrasada desde esse commit');
}

async function aLandingSemVersaoNoArNaoEstaEmDia() {
  const { repo, enviada } = repositorioEmDia();
  const semArquivo = item(await conferir(ambienteDe(repo, { publicadoNoRelato: { commit: enviada }, publicadoNaLanding: { commit: null } })), 'Landing');
  assert.strictEqual(semArquivo.estado, 'desconhecido', 'sem versao.json no ar, "não deu para conferir", e nunca "em dia"');
  assert.match(semArquivo.detalhe, /versao\.json não existe/);
  const semRede = item(await conferir(ambienteDe(repo, { publicadoNaLanding: new Error('respondeu 521') })), 'Landing');
  assert.strictEqual(semRede.estado, 'desconhecido');
  assert.match(semRede.detalhe, /https:\/\/landing\.exemplo\/versao\.json: respondeu 521/);
  const resultado = await conferir(ambienteDe(repo, { publicadoNoRelato: { commit: enviada }, publicadoNaLanding: { commit: null } }));
  assert(!resultado.passou && !resultado.atrasados.length, 'o check fica vermelho, sem inventar atraso');
  const deOutroLugar = item(await conferir(ambienteDe(repo, { publicadoNaLanding: { commit: 'f'.repeat(40) } })), 'Landing');
  assert(deOutroLugar.atrasado, 'um commit que a main não conhece não vale como publicado');
  assert.match(deOutroLugar.detalhe, /que a main não conhece/);
}

function asExecucoesDoWorkflowEntramNaConta() {
  const hora = horas => new Date(AGORA - horas * HORA).toISOString();
  const execucao = (conclusion, horas, extra = {}) => ({ status: 'completed', conclusion, url: `https://x/runs/${horas}`, createdAt: hora(horas), event: 'workflow_run', ...extra });
  const desde = AGORA - 30 * HORA;
  const resumo = resumirExecucoes([execucao('success', 3), execucao('failure', 10), execucao('failure', 50)], desde);
  assert.strictEqual(resumo.ultima.url, 'https://x/runs/3');
  assert.strictEqual(resumo.ultimaQueFalhou.url, 'https://x/runs/10', 'a falha que importa é a mais recente depois de a versão esperar; a de antes dela não explica nada');
  assert.strictEqual(resumirExecucoes([execucao('failure', 30)], desde).ultimaQueFalhou?.url, 'https://x/runs/30', 'uma falha no mesmo instante do commit conta');
  assert.strictEqual(resumirExecucoes([execucao('failure', 31)], desde).ultimaQueFalhou, null);
  assert.strictEqual(resumirExecucoes([execucao('failure', 5, { event: 'pull_request' }), execucao('failure', 6, { status: 'in_progress' })], desde).ultimaQueFalhou, null, 'run de PR e run ainda andando não são a publicação que falhou');
  assert.strictEqual(resumirExecucoes([execucao('cancelled', 4)], desde).ultimaQueFalhou, null, 'cancelada não é falha');
  assert.strictEqual(resumirExecucoes([execucao('timed_out', 4)], desde).ultimaQueFalhou.url, 'https://x/runs/4', 'estourar o tempo é falha');
  assert.strictEqual(resumirExecucoes([], desde).ultima, null);
}

async function aIssueDizOQueEstaAtrasDesdeQuandoOLinkEOComando() {
  const { repo, velha } = repositorioComTudoAtrasado();
  const hora = horas => new Date(AGORA - horas * HORA).toISOString();
  const falhou = (arquivo, horas) => ({ status: 'completed', conclusion: 'failure', url: `https://github.com/dono/repo/actions/runs/${arquivo}-falhou`, createdAt: hora(horas), event: 'push' });
  const deuCerto = (arquivo, horas) => ({ status: 'completed', conclusion: 'success', url: `https://github.com/dono/repo/actions/runs/${arquivo}-ok`, createdAt: hora(horas), event: 'schedule' });
  const execucoes = {
    'publicar-no-ankiweb.yml': [falhou('ankiweb', 20)],
    'publicar-o-relato.yml': [deuCerto('relato', 2), falhou('relato', 27)],
    'publicar-na-loja.yml': [deuCerto('loja', 1)],
  };
  const resultado = await conferir(ambienteDe(repo, { versaoNoAnkiWeb: '0.4.57', publicadoNoRelato: { commit: velha }, publicadoNaLanding: { commit: velha }, execucoes: workflow => execucoes[workflow] }));
  const corpo = corpoDaIssue(resultado, 'https://github.com/dono/repo/actions/runs/99');
  const secao = parte => corpo.slice(corpo.indexOf(`## ${parte}`)).split('\n\n')[0];
  const ankiweb = secao('Conexão com o Anki no AnkiWeb');
  assert(ankiweb.includes('## Conexão com o Anki no AnkiWeb: ATRASADO há 30 h'), ankiweb);
  assert(ankiweb.includes('- O que está atrás: a main está na versão 0.4.58, o AnkiWeb serve a 0.4.57'), 'o que está atrás');
  assert(ankiweb.includes('- Desde: 2026-12-11 02:45 UTC'), `desde quando:\n${ankiweb}`);
  assert(ankiweb.includes('falhou em 2026-12-11 12:45 UTC: https://github.com/dono/repo/actions/runs/ankiweb-falhou'), `o link do run que falhou:\n${ankiweb}`);
  assert(ankiweb.includes('`gh workflow run publicar-no-ankiweb.yml --ref main --repo dono/repo`'), 'o comando para refazer');
  const relato = secao('Servidor de relatos');
  assert(relato.includes('Última execução do workflow: terminou sem erro em 2026-12-12 06:45 UTC: https://github.com/dono/repo/actions/runs/relato-ok'), relato);
  assert(relato.includes('Última que falhou desde então: falhou em 2026-12-11 05:45 UTC: https://github.com/dono/repo/actions/runs/relato-falhou'), 'a última execução deu certo mas não resolveu: a falha que a antecedeu continua visível');
  assert(relato.includes('`gh workflow run publicar-o-relato.yml --ref main --repo dono/repo`'));
  const loja = secao('Extensão na Chrome Web Store');
  assert(!loja.includes('Última que falhou'), 'sem falha desde então, só a última execução');
  assert(loja.includes('`gh workflow run publicar-na-loja.yml --ref main --repo dono/repo`'));
  const landing = secao('Landing perpetualminer.com');
  assert(landing.includes('cron da VPS') && !landing.includes('gh workflow run publicar'), 'a landing não tem workflow: o texto manda ir à VPS');
  assert(landing.includes('- Desde: 2026-12-11 07:45 UTC'), landing);
  assert(corpo.endsWith('Execução do check: https://github.com/dono/repo/actions/runs/99'));
  const semLer = await conferir(ambienteDe(repo, { versaoNoAnkiWeb: '0.4.57', publicadoNoRelato: { commit: velha }, execucoes: () => { throw new Error('gh sem permissão'); } }));
  assert(corpoDaIssue(semLer, 'https://x').includes('- Execuções do workflow: não consegui ler (gh sem permissão)'), 'sem conseguir ler as execuções a issue diz isso, e o atraso continua dito');
}

async function oQueNaoDeuParaConferirDizOComandoParaConferirDeNovo() {
  const { repo } = repositorioEmDia();
  const resultado = await conferir(ambienteDe(repo, { versaoNoAnkiWeb: new Error('sem rede') }));
  const corpo = corpoDaIssue(resultado, 'https://x/runs/1');
  assert(corpo.includes('## Conexão com o Anki no AnkiWeb: não deu para conferir'), corpo);
  assert(corpo.includes('- O que aconteceu: não li a versão que o AnkiWeb serve: sem rede'));
  assert(corpo.includes('`gh workflow run publicacao-em-dia.yml --ref main --repo dono/repo`'));
}

async function principal() {
  await aLandingSoContaOsArquivosDela();
  await soMudarAListaDaLandingDeixaAtrasada();
  await aLandingSemVersaoNoArNaoEstaEmDia();
  asExecucoesDoWorkflowEntramNaConta();
  await aIssueDizOQueEstaAtrasDesdeQuandoOLinkEOComando();
  await oQueNaoDeuParaConferirDizOComandoParaConferirDeNovo();
  console.log('publicacao-em-dia (landing e issue): ok');
}

principal().catch(erro => {
  console.error(erro);
  process.exit(1);
});
