#!/usr/bin/env node
'use strict';

const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { conferir: conferirCommitVerde } = require('./commit-verde.js');
const { EMAIL_DO_DONO } = require('./autoria.js');
const { executarGh } = require('./gh.js');
const { decidirAnkiWeb } = require('./publicacao-decisao.js');
const { enviarAoAnkiWeb, esconder } = require('./ankiweb-navegador.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const SEGREDOS = ['ANKIWEB_USUARIO', 'ANKIWEB_SENHA'];
const PACOTE_EM_DIST = path.join('dist', 'perpetualminer.ankiaddon');
const TELA_DO_ENVIO = path.join('dist', 'ankiweb', 'tela-de-envio.png');
const ARQUIVO_DO_MOD = 'conexao/perpetualminer.ankiaddon';
const TENTATIVAS_DE_CONFERIR = 20;
const SEGUNDOS_ENTRE_TENTATIVAS = 15;
const LINHA_DA_VERSAO = /^VERSAO = "([^"]+)"/m;

const segredosQueFaltam = env => SEGREDOS.filter(nome => !(env[nome] || '').trim());

function mensagemDeSegredos(faltam) {
  return [
    `faltam segredos do repositório para publicar no AnkiWeb: ${faltam.join(', ')}.`,
    'Como criar: guarde em Settings › Secrets and variables › Actions (ou `gh secret set ANKIWEB_USUARIO`, `gh secret set ANKIWEB_SENHA`):',
    '- ANKIWEB_USUARIO: o e-mail da conta do AnkiWeb que é dona do complemento 1108882947 (a conta com que se entra em https://ankiweb.net/account/login);',
    '- ANKIWEB_SENHA: a senha dessa conta.',
    'Os dois só são lidos aqui, pelo navegador do workflow; nunca vão para arquivo, log nem para o print da tela de envio.',
    'Depois rode este workflow de novo (Actions › Publicar no AnkiWeb › Run workflow).',
  ].join('\n');
}

const versaoDaMain = texto => (LINHA_DA_VERSAO.exec(texto) || [])[1];

function corpoDaPr(versao, execucao) {
  return [
    '## Summary',
    '',
    `A Conexão ${versao} já está no ar no AnkiWeb (conferido na página pública, depois do envio). Esta PR refaz \`${ARQUIVO_DO_MOD}\` com o \`mod\` que o AnkiWeb deu à página (\`python3 complemento/empacotar.py --mod-do-ankiweb\`, ADR 0018): só o \`manifest.json\` de dentro do arquivo muda. Aberta sozinha pelo workflow "Publicar no AnkiWeb" (${execucao}).`,
    '',
    '## Evidence',
    '',
    `O workflow subiu o pacote de um commit verde, leu a versão ${versao} na página pública do AnkiWeb e só então refez o arquivo; \`empacotar.py --mod-do-ankiweb\` confere que o arquivo versionado e o servido são o mesmo, fora o \`manifest.json\`.`,
    '',
    '## Merge Danger',
    '',
    '**Door:** só o arquivo `conexao/perpetualminer.ankiaddon` muda; a Conexão instalada pela extensão passa a ter o `mod` que o AnkiWeb serve.',
    '',
    '**Blast Radius:** quem instala a Conexão pelo arquivo da extensão.',
    '',
    '**Atenção:** BAIXA',
    'O arquivo é refeito por um comando determinístico e conferido contra o que o AnkiWeb serve.',
    '',
    '**Política:** sem mudança: nenhum sinal de dados muda.',
    '',
    'Sem issue',
    '',
    'feature map unchanged',
  ].join('\n');
}

function executarGit(raiz, args, opcoes = {}) {
  return execFileSync('git', ['-C', raiz, ...args], { encoding: 'utf8', ...opcoes }).trim();
}

function abrirAPrDoMod({ versao, execucao, ambiente }) {
  if (!ambiente.arquivoMudou()) return { aberta: false, motivo: `o arquivo servido já é o versionado: nada a refazer para a ${versao}` };
  const ramo = `ankiweb/mod-da-${versao}`;
  ambiente.criarRamo(ramo);
  ambiente.commitar(`Conexão ${versao}: arquivo com o mod do AnkiWeb`);
  ambiente.empurrar(ramo);
  const endereco = ambiente.abrirPr({ ramo, titulo: `Conexão ${versao}: arquivo com o mod do AnkiWeb`, corpo: corpoDaPr(versao, execucao) });
  return { aberta: true, endereco, ramo };
}

async function confirmarNoAr({ versao, ambiente }) {
  let ultima = 'sem leitura';
  for (let tentativa = 0; tentativa < TENTATIVAS_DE_CONFERIR; tentativa++) {
    try {
      ultima = (await ambiente.versaoNoAnkiWeb()).versao;
      if (ultima === versao) return;
    } catch (erro) {
      ultima = erro.message;
    }
    await ambiente.dormir(SEGUNDOS_ENTRE_TENTATIVAS);
  }
  throw new Error(`o envio terminou, mas a página pública do AnkiWeb não passou a servir a versão ${versao} (última leitura: ${ultima}); confira em https://ankiweb.net/shared/info/1108882947 antes de rodar de novo`);
}

async function executar({ env, ensaio, ambiente }) {
  const naMain = versaoDaMain(ambiente.lerConfiguracao());
  const noAnkiWeb = (await ambiente.versaoNoAnkiWeb()).versao;
  const decisao = decidirAnkiWeb({ naMain, noAnkiWeb, ensaio });
  ambiente.registrar(decisao.motivo);
  if (!decisao.publicar) return { publicou: false, motivo: decisao.motivo };
  const verde = ambiente.verde();
  if (!verde.ok && !ensaio) return { publicou: false, motivo: `a ponta da main não está verde, então nada vai para o AnkiWeb agora: ${verde.mensagem}` };
  const faltam = segredosQueFaltam(env);
  if (faltam.length) throw new Error(mensagemDeSegredos(faltam));
  ambiente.mascarar([env.ANKIWEB_USUARIO, env.ANKIWEB_SENHA]);
  ambiente.empacotar(ensaio);
  const { enviado } = await ambiente.enviar({ ensaio, usuario: env.ANKIWEB_USUARIO, senha: env.ANKIWEB_SENHA });
  if (!enviado) return { publicou: false, ensaio: true, motivo: `ensaio: chegou à página de envio com o arquivo da versão ${naMain} e parou antes de enviar` };
  await confirmarNoAr({ versao: naMain, ambiente });
  ambiente.registrar(`a versão ${naMain} está no ar no AnkiWeb`);
  ambiente.refazerOMod();
  const pr = abrirAPrDoMod({ versao: naMain, execucao: ambiente.urlDaExecucao, ambiente });
  return { publicou: true, versao: naMain, pr };
}

module.exports = { SEGREDOS, segredosQueFaltam, mensagemDeSegredos, corpoDaPr, abrirAPrDoMod, confirmarNoAr, executar };

function lerAVersaoQueOAnkiWebServe() {
  const saida = spawnSync('python3', [path.join(__dirname, 'versao_no_ankiweb.py')], { encoding: 'utf8' });
  if (saida.status !== 0) throw new Error(saida.stderr.trim() || 'não li a versão que o AnkiWeb serve');
  return JSON.parse(saida.stdout);
}

function empacotarAoAmbiente(ensaio) {
  const ambiente = { ...process.env, ...(ensaio ? { PM_COMMIT_VERDE: 'avisar' } : {}) };
  const feito = spawnSync('python3', ['complemento/empacotar.py', PACOTE_EM_DIST], { cwd: RAIZ, env: ambiente, stdio: 'inherit' });
  if (feito.status !== 0) throw new Error('complemento/empacotar.py recusou empacotar (a ponta não é um commit verde, ou o pacote falhou); nada foi enviado');
}

function refazerOModDoAnkiWeb() {
  const feito = spawnSync('python3', ['complemento/empacotar.py', '--mod-do-ankiweb', ARQUIVO_DO_MOD], { cwd: RAIZ, stdio: 'inherit' });
  if (feito.status !== 0) throw new Error('a versão está no ar, mas "empacotar.py --mod-do-ankiweb" falhou; rode-o à mão e abra a PR do arquivo');
}

function oQueSeLeDoRepositorio() {
  return {
    lerConfiguracao: () => fs.readFileSync(path.join(RAIZ, 'complemento', 'configuracao.py'), 'utf8'),
    versaoNoAnkiWeb: async () => lerAVersaoQueOAnkiWebServe(),
    verde: () => conferirCommitVerde({ raiz: RAIZ, modo: 'exigir' }),
    arquivoMudou: () => spawnSync('git', ['-C', RAIZ, 'diff', '--quiet', '--', ARQUIVO_DO_MOD]).status === 1,
  };
}

function oQueSeEnviaAoAnkiWeb() {
  return {
    registrar: linha => console.log(linha),
    mascarar: segredos => segredos.filter(Boolean).forEach(segredo => console.log(`::add-mask::${segredo}`)),
    empacotar: empacotarAoAmbiente,
    enviar: ({ ensaio, usuario, senha }) => enviarAoAnkiWeb({ arquivo: path.join(RAIZ, PACOTE_EM_DIST), ensaio, usuario, senha, destinoDaTela: path.join(RAIZ, TELA_DO_ENVIO), avisar: console.log }),
    dormir: segundos => new Promise(resolver => setTimeout(resolver, segundos * 1000)),
    refazerOMod: refazerOModDoAnkiWeb,
  };
}

function oQueSeAbreNoGitHub(env) {
  const git = (...args) => executarGit(RAIZ, args);
  return {
    criarRamo: ramo => git('switch', '-c', ramo),
    commitar: assunto => {
      git('add', ARQUIVO_DO_MOD);
      git('-c', 'user.name=vinicius928e8r84', '-c', `user.email=${EMAIL_DO_DONO}`, 'commit', '-q', '-m', assunto);
    },
    empurrar: ramo => git('push', 'origin', `${ramo}:${ramo}`),
    abrirPr: ({ ramo, titulo, corpo }) => executarGh(['pr', 'create', '--base', 'main', '--head', ramo, '--title', titulo, '--body', corpo], { encoding: 'utf8' }).trim(),
    urlDaExecucao: `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`,
  };
}

const ambienteReal = env => ({ ...oQueSeLeDoRepositorio(), ...oQueSeEnviaAoAnkiWeb(), ...oQueSeAbreNoGitHub(env) });

if (require.main === module) {
  const ensaio = process.argv.includes('--ensaio') || process.env.ANKIWEB_ENSAIO === '1';
  const env = process.env;
  executar({ env, ensaio, ambiente: ambienteReal(env) }).then(resultado => {
    const linha = resultado.publicou
      ? `Publicado: a Conexão ${resultado.versao} está no ar no AnkiWeb${resultado.pr.aberta ? `; PR do arquivo com o mod: ${resultado.pr.endereco}` : `; ${resultado.pr.motivo}`}`
      : `Não enviou: ${resultado.motivo}`;
    console.log(linha);
    if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `### Publicação no AnkiWeb\n\n${linha}\n`);
  }, erro => {
    console.error(esconder(erro.message, [env.ANKIWEB_USUARIO, env.ANKIWEB_SENHA]));
    process.exit(1);
  });
}
