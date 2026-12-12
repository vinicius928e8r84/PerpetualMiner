'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const id = 'versoes-publicadas';

const guarda = 'uma `VERSAO` já publicada em complemento/versoes.json mantém o hash; a PR não toca `VERSAO`, versoes.json nem o .ankiaddon (a versão sai no merge, por complemento/versao_no_merge.py; o `.ankiaddon` com o mod do AnkiWeb vem da PR que o workflow "Publicar no AnkiWeb" abre)';

const ARQUIVO = 'complemento/versoes.json';

const CONFIGURACAO = 'complemento/configuracao.py';
const PACOTE = 'conexao/perpetualminer.ankiaddon';
const ASSUNTO_DA_VERSAO = /^Conexão \d+\.\d+\.\d+: versão dada no merge/;
const ASSUNTO_DO_MOD = /^Conexão \d+\.\d+\.\d+: arquivo com o mod do AnkiWeb/;
const RESERVADAS = 'complemento/versoes-reservadas.json';
const DO_COMMIT_DE_VERSAO = /^(complemento\/(configuracao\.py|versoes\.json|contrato\/[^/]+\.json)|conexao\/perpetualminer\.ankiaddon)$/;

const conserto = 'Volte o hash da versão publicada como está na base; a versão é dada no merge: numa PR não mexa em `VERSAO`, '
  + `${ARQUIVO} nem em ${PACOTE} (depois do merge, python3 complemento/versao_no_merge.py dá o número, o hash e o arquivo num commit só).`;

const seAplica = arquivo => arquivo === ARQUIVO;

function daBase(raiz, base) {
  try {
    const texto = execFileSync('git', ['show', `${base}:${ARQUIVO}`], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

const linhaDaChave = (fonte, chave) => {
  const indice = fonte.indexOf(`${JSON.stringify(chave)}:`);
  return indice < 0 ? 1 : fonte.slice(0, indice).split('\n').length;
};

const emPr = () => process.env.GITHUB_EVENT_NAME === 'pull_request' || process.env.REGRAS_PR === '1';

const git = (raiz, args) => {
  try {
    return { texto: execFileSync('git', args, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }), ok: true };
  } catch (erro) {
    return { texto: '', ok: false, status: erro.status };
  }
};

function reservadasDaBase(raiz, base) {
  const lida = git(raiz, ['show', `${base}:${RESERVADAS}`]);
  try {
    return lida.ok ? JSON.parse(lida.texto) : [];
  } catch {
    return [];
  }
}

const arquivosDoCommit = (raiz, sha) => git(raiz, ['show', '--name-only', '--format=', sha]).texto.split('\n').filter(Boolean);

const ehCommitDeVersao = (raiz, sha, assunto) => (ASSUNTO_DA_VERSAO.test(assunto) && arquivosDoCommit(raiz, sha).every(arquivo => DO_COMMIT_DE_VERSAO.test(arquivo)))
  || (ASSUNTO_DO_MOD.test(assunto) && arquivosDoCommit(raiz, sha).every(arquivo => arquivo === PACOTE));

const versaoDe = texto => (/^VERSAO = "([^"]+)"/m.exec(texto) || [])[1];

function versaoMexida(raiz, desde) {
  const antes = git(raiz, ['show', `${desde}:${CONFIGURACAO}`]);
  const agora = versaoDe(fs.readFileSync(path.join(raiz, CONFIGURACAO), 'utf8'));
  const temOQueComparar = antes.ok && Boolean(agora);
  if (!temOQueComparar || versaoDe(antes.texto) === agora) return null;
  return { mexido: 'na `VERSAO` de complemento/configuracao.py', novos: [agora] };
}

function chavesNovas(raiz, desde, publicadas, hoje) {
  const antigas = git(raiz, ['show', `${desde}:${ARQUIVO}`]);
  const registradas = antigas.ok ? JSON.parse(antigas.texto) : publicadas;
  const novasChaves = Object.keys(hoje).filter(versao => !(versao in registradas));
  return novasChaves.length ? { mexido: `no ${ARQUIVO}`, novos: novasChaves } : null;
}

function pacoteMexido(raiz, desde) {
  const mudou = git(raiz, ['diff', '--quiet', desde, '--', PACOTE]).status === 1;
  return mudou ? { mexido: `no ${PACOTE}`, novos: [] } : null;
}

function soCommitsDeVersao(raiz, desde) {
  const log = git(raiz, ['log', '--no-merges', '--format=%H %s', `${desde}..HEAD`, '--', CONFIGURACAO, ARQUIVO, PACOTE]);
  const commits = log.texto.split('\n').filter(Boolean).map(linha => [linha.slice(0, linha.indexOf(' ')), linha.slice(linha.indexOf(' ') + 1)]);
  return commits.length > 0 && commits.every(([sha, assunto]) => ehCommitDeVersao(raiz, sha, assunto));
}

function soVersoesReservadas(raiz, base, novos) {
  const reservadas = reservadasDaBase(raiz, base);
  return novos.length > 0 && novos.every(versao => reservadas.includes(versao));
}

function mexidoAMao(raiz, base, publicadas, hoje) {
  const origem = git(raiz, ['merge-base', base, 'HEAD']);
  if (!origem.ok) return [];
  const desde = origem.texto.trim();
  const mexidas = [versaoMexida(raiz, desde), chavesNovas(raiz, desde, publicadas, hoje), pacoteMexido(raiz, desde)].filter(Boolean);
  if (!mexidas.length) return [];
  if (soCommitsDeVersao(raiz, desde)) return [];
  if (soVersoesReservadas(raiz, base, mexidas.flatMap(mexida => mexida.novos))) return [];
  return mexidas.map(mexida => mexida.mexido);
}

const mexidoAMaoNaPr = (raiz, base, publicadas, hoje) => (emPr() ? mexidoAMao(raiz, base, publicadas, hoje) : []);

function achadoDaVersaoPublicada(fonte, hoje, [versao, hash]) {
  if (!(versao in hoje)) return [{ linha: 1, detalhe: `a versão ${versao} já estava registrada na base e sumiu do arquivo` }];
  if (hoje[versao] !== hash) return [{ linha: linhaDaChave(fonte, versao), detalhe: `o hash da versão ${versao}, já registrado na base, foi reescrito` }];
  return [];
}

function verificar(arquivo, fonte, raiz, base) {
  if (!base) return [];
  const publicadas = daBase(raiz, base);
  if (!publicadas) return [];
  let hoje;
  try {
    hoje = JSON.parse(fonte);
  } catch {
    return [{ linha: 1, detalhe: `${ARQUIVO} não é um JSON válido` }];
  }
  const aMao = mexidoAMaoNaPr(raiz, base, publicadas, hoje);
  const doMerge = aMao.length ? [{ linha: 1, detalhe: `a versão é dada no merge: esta PR mexe à mão ${aMao.join(', ')}` }] : [];
  return [...doMerge, ...Object.entries(publicadas).flatMap(publicada => achadoDaVersaoPublicada(fonte, hoje, publicada))];
}

module.exports = { id, guarda, conserto, seAplica, verificar };
