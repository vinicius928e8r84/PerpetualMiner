#!/usr/bin/env node
'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { conferir: conferirCommitVerde } = require('./commit-verde.js');
const { decidirAnkiWeb } = require('./publicacao-decisao.js');
const { enviarAoAnkiWeb, esconder } = require('./ankiweb-navegador.js');
const { camposQueDiferemNaPagina } = require('./ankiweb-pagina.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const SEGREDOS = ['ANKIWEB_USUARIO', 'ANKIWEB_SENHA'];
const PACOTE_EM_DIST = path.join('dist', 'perpetualminer.ankiaddon');
const TELA_DO_ENVIO = path.join('dist', 'ankiweb', 'tela-de-envio.png');
const ARQUIVO_DO_ANKIWEB = path.join('dist', 'ankiweb', 'perpetualminer-do-ankiweb.ankiaddon');
const AMBIENTE_DOS_SEGREDOS = 'publicacao';
const TENTATIVAS_DE_CONFERIR = 20;
const SEGUNDOS_ENTRE_TENTATIVAS = 15;
const LINHA_DA_VERSAO = /^VERSAO = "([^"]+)"/m;

const segredosQueFaltam = env => SEGREDOS.filter(nome => !(env[nome] || '').trim());

function mensagemDeSegredos(faltam) {
  return [
    `faltam segredos do Environment "${AMBIENTE_DOS_SEGREDOS}" para publicar no AnkiWeb: ${faltam.join(', ')}.`,
    `Como criar: em Settings › Environments › ${AMBIENTE_DOS_SEGREDOS} › Environment secrets (ou \`gh secret set ANKIWEB_USUARIO --env ${AMBIENTE_DOS_SEGREDOS}\`, \`gh secret set ANKIWEB_SENHA --env ${AMBIENTE_DOS_SEGREDOS}\`), não nos segredos do repositório:`,
    '- ANKIWEB_USUARIO: o e-mail da conta do AnkiWeb que é dona do complemento 1108882947 (a conta com que se entra em https://ankiweb.net/account/login);',
    '- ANKIWEB_SENHA: a senha dessa conta.',
    `O Environment "${AMBIENTE_DOS_SEGREDOS}" só libera os segredos a jobs que rodam na main; eles só são lidos aqui, pelo navegador do workflow, e nunca vão para arquivo, log nem para o print da tela de envio.`,
    'Depois rode este workflow de novo (Actions › Publicar no AnkiWeb › Run workflow).',
  ].join('\n');
}

const versaoDaMain = texto => (LINHA_DA_VERSAO.exec(texto) || [])[1];

async function leituraDaPagina(ambiente, versao) {
  const lida = (await ambiente.versaoNoAnkiWeb()).versao;
  if (lida !== versao) return { pronta: false, ultima: lida };
  const faltam = await ambiente.camposDiferentes();
  return faltam.length ? { pronta: false, ultima: `${lida}, mas o texto da página ainda difere do repositório em: ${faltam.join(', ')}` } : { pronta: true };
}

async function confirmarNoAr({ versao, ambiente }) {
  let ultima = 'sem leitura';
  for (let tentativa = 0; tentativa < TENTATIVAS_DE_CONFERIR; tentativa++) {
    try {
      const leitura = await leituraDaPagina(ambiente, versao);
      if (leitura.pronta) return;
      ultima = leitura.ultima;
    } catch (erro) {
      ultima = erro.message;
    }
    await ambiente.dormir(SEGUNDOS_ENTRE_TENTATIVAS);
  }
  throw new Error(`o envio terminou, mas a página pública do AnkiWeb não passou a servir a versão ${versao} com o texto do repositório (última leitura: ${ultima}); confira em https://ankiweb.net/shared/info/1108882947 antes de rodar de novo`);
}

async function camposQueDiferem(ambiente) {
  try {
    return await ambiente.camposDiferentes();
  } catch (erro) {
    ambiente.registrar(`não li o texto da página pública do AnkiWeb: ${erro.message}`);
    return [];
  }
}

async function executar({ env, ensaio, ambiente }) {
  const naMain = versaoDaMain(ambiente.lerConfiguracao());
  const noAnkiWeb = (await ambiente.versaoNoAnkiWeb()).versao;
  const decisao = decidirAnkiWeb({ naMain, noAnkiWeb, ensaio, camposDiferentes: await camposQueDiferem(ambiente) });
  ambiente.registrar(decisao.motivo);
  if (decisao.igual) {
    ambiente.guardarOArquivoDoAnkiWeb();
    return { publicou: false, motivo: `${decisao.motivo}; o arquivo que ele serve, com o mod dele, ficou guardado no artefato` };
  }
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
  ambiente.guardarOArquivoDoAnkiWeb();
  return { publicou: true, versao: naMain, soTexto: Boolean(decisao.soTexto) };
}

module.exports = { SEGREDOS, AMBIENTE_DOS_SEGREDOS, segredosQueFaltam, mensagemDeSegredos, confirmarNoAr, executar };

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

function guardarOArquivoDoAnkiWeb() {
  const feito = spawnSync('python3', ['complemento/empacotar.py', '--mod-do-ankiweb', ARQUIVO_DO_ANKIWEB], { cwd: RAIZ, stdio: 'inherit' });
  if (feito.status !== 0) throw new Error('o AnkiWeb serve a versão da main, mas "empacotar.py --mod-do-ankiweb" falhou; a próxima execução tenta de novo (ou rode o comando à mão)');
}

function oQueSeLeDoRepositorio() {
  return {
    lerConfiguracao: () => fs.readFileSync(path.join(RAIZ, 'complemento', 'configuracao.py'), 'utf8'),
    versaoNoAnkiWeb: async () => lerAVersaoQueOAnkiWebServe(),
    camposDiferentes: () => camposQueDiferemNaPagina({ lerArquivo: caminho => fs.readFileSync(path.join(RAIZ, caminho), 'utf8') }),
    verde: () => conferirCommitVerde({ raiz: RAIZ, modo: 'exigir' }),
  };
}

function oQueSeEnviaAoAnkiWeb() {
  return {
    registrar: linha => console.log(linha),
    mascarar: segredos => segredos.filter(Boolean).forEach(segredo => console.log(`::add-mask::${segredo}`)),
    empacotar: empacotarAoAmbiente,
    enviar: ({ ensaio, usuario, senha }) => enviarAoAnkiWeb({ arquivo: path.join(RAIZ, PACOTE_EM_DIST), ensaio, usuario, senha, destinoDaTela: path.join(RAIZ, TELA_DO_ENVIO), avisar: console.log }),
    dormir: segundos => new Promise(resolver => setTimeout(resolver, segundos * 1000)),
    guardarOArquivoDoAnkiWeb,
  };
}

const ambienteReal = () => ({ ...oQueSeLeDoRepositorio(), ...oQueSeEnviaAoAnkiWeb() });

if (require.main === module) {
  const ensaio = process.argv.includes('--ensaio') || process.env.ANKIWEB_ENSAIO === '1';
  const env = process.env;
  executar({ env, ensaio, ambiente: ambienteReal() }).then(resultado => {
    const linha = resultado.soTexto
      ? `Publicado: o texto da página do AnkiWeb foi reescrito com o do repositório; a versão ${resultado.versao} continua a mesma`
      : resultado.publicou
      ? `Publicado: a Conexão ${resultado.versao} está no ar no AnkiWeb; o arquivo que ele serve, com o mod dele, está no artefato "ankiweb-arquivo-com-o-mod"`
      : `Não enviou: ${resultado.motivo}`;
    console.log(linha);
    if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, `### Publicação no AnkiWeb\n\n${linha}\n`);
  }, erro => {
    console.error(esconder(erro.message, [env.ANKIWEB_USUARIO, env.ANKIWEB_SENHA]));
    process.exit(1);
  });
}
