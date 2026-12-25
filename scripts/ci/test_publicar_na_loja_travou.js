'use strict';

const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ENV } = require('./loja-de-teste.js');
const { ambienteDoGhFalso, escreverGhFalso } = require('./gh-de-teste.js');
const { esperados } = require('./commit-verde.js');

const HORA = 3600 * 1000;
const SCRIPTS = path.resolve(__dirname, '..');
const TUDO_PASSOU = esperados().map((name, id) => ({ id, app: 'github-actions', name, status: 'completed', conclusion: 'success', started_at: '2026-12-02T10:00:00Z' }));
const comO = (name, resto) => [...TUDO_PASSOU, { id: 900, app: 'github-actions', name, status: 'completed', conclusion: 'success', started_at: '2026-12-02T11:00:00Z', ...resto }];

const REDE_FALSA = `'use strict';
const responder = corpo => ({ ok: true, status: 200, text: async () => JSON.stringify(corpo) });
globalThis.fetch = async endereco => {
  const url = String(endereco);
  if (url.includes('/token')) return responder({ access_token: 'token-de-mentira' });
  if (url.endsWith(':fetchStatus')) return responder(JSON.parse(process.env.PM_TESTE_ESTADO_DA_LOJA));
  if (url.endsWith(':upload')) return responder({ uploadState: 'SUCCEEDED' });
  if (url.endsWith(':publish')) return responder({ state: 'PENDING_REVIEW' });
  throw new Error('rota que a loja de mentira não conhece: ' + url);
};
`;

const EMPACOTADOR_FALSO = `import fs from 'node:fs';
import path from 'node:path';
const [, pasta, , versao] = process.argv.slice(2);
fs.writeFileSync(path.join(pasta, 'perpetualminer-' + versao + '.zip'), 'zip de mentira');
`;

function repositorio({ haHoras, arquivo = 'popup/popup.js', verde = false }) {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-loja-travou-'));
  const escrever = (nome, texto) => {
    fs.mkdirSync(path.dirname(path.join(raiz, nome)), { recursive: true });
    fs.writeFileSync(path.join(raiz, nome), texto);
  };
  const git = (args, quando = Date.now()) => execFileSync('git', ['-C', raiz, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { env: { ...process.env, GIT_COMMITTER_DATE: new Date(quando).toISOString() } });
  const commit = (mensagem, quando) => {
    git(['add', '-A'], quando);
    git(['commit', '-q', '-m', mensagem], quando);
  };
  fs.cpSync(path.join(SCRIPTS, 'ci'), path.join(raiz, 'scripts', 'ci'), { recursive: true });
  fs.copyFileSync(path.join(SCRIPTS, 'arquivos-do-pacote.js'), path.join(raiz, 'scripts', 'arquivos-do-pacote.js'));
  escrever('scripts/empacotar-extensao.mjs', EMPACOTADOR_FALSO);
  escrever('manifest.json', JSON.stringify({ version: '5.0.1' }));
  git(['init', '-q']);
  commit('enviado', Date.now() - 200 * HORA);
  git(['tag', 'extensao/v5.0.2']);
  escrever(arquivo, 'mudou');
  commit('ainda não enviado', Date.now() - haHoras * HORA);
  escrever('docs/nota.md', 'a ponta da main é mais nova que a mudança que espera');
  commit('ponta', Date.now() - Math.min(haHoras, 0.1) * HORA);
  if (verde) git(['tag', 'verde/2026-12-02-ponta']);
  return raiz;
}

function rodada({ checks = TUDO_PASSOU, emRevisao = false, env = {}, ...historia }) {
  const raiz = repositorio(historia);
  const fora = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-loja-travou-fora-'));
  const rede = path.join(fora, 'rede-falsa.js');
  const resumo = path.join(fora, 'resumo.md');
  fs.writeFileSync(rede, REDE_FALSA);
  const lista = checks && `console.log(${JSON.stringify(checks.map(check => JSON.stringify(check)).join('\n'))});`;
  const gh = escreverGhFalso(fora, `if (args[0] === 'api') { ${lista || "console.error('gh sem acesso'); process.exit(1);"} }`);
  const estado = { publishedItemRevisionStatus: { state: 'PUBLISHED', distributionChannels: [{ crxVersion: '5.0.2' }] }, ...(emRevisao && { submittedItemRevisionStatus: { state: 'PENDING_REVIEW', distributionChannels: [{ crxVersion: '5.0.2' }] } }) };
  const { status, stdout, stderr } = spawnSync(process.execPath, ['--require', rede, path.join(raiz, 'scripts', 'ci', 'publicar-na-loja.js')], {
    encoding: 'utf8',
    env: { ...ambienteDoGhFalso(gh), ...ENV, GITHUB_REPOSITORY: 'dono/repo', GITHUB_EVENT_NAME: 'schedule', GITHUB_STEP_SUMMARY: resumo, CWS_SO_DECIDIR: '0', PM_TESTE_ESTADO_DA_LOJA: JSON.stringify(estado), ...env },
  });
  const linhas = `${stdout}${stderr}`.trim().split('\n');
  return { codigo: status, linhas, linha: linhas.join('\n'), resumo: fs.existsSync(resumo) ? fs.readFileSync(resumo, 'utf8') : '' };
}

function travou(r, causa) {
  assert.strictEqual(r.codigo, 1, `a rodada travada termina vermelha: ${r.linha}`);
  assert.strictEqual(r.linhas.length, 1, `a causa cabe em uma linha: ${r.linha}`);
  assert.match(r.linha, /^Travou: /);
  assert.match(r.linha, causa);
  assert.ok(r.resumo.includes(r.linha), 'e a mesma linha está no resumo da execução');
}

function terminouBem(r, linha) {
  assert.strictEqual(r.codigo, 0, r.linha);
  assert.match(r.linha, linha);
}

const CASOS = {
  enviou() {
    terminouBem(rodada({ haHoras: 151, verde: true }), /^Publicado: a versão 5\.0\.3 foi enviada/);
  },
  esperandoOsTestesDentroDoPrazo() {
    terminouBem(rodada({ haHoras: 5.9 }), /^Esperando os testes: .*há 5 h.*até 6 h/);
  },
  passouDoPrazoComCheckVermelho() {
    travou(rodada({ haHoras: 151, checks: comO('Regras', { conclusion: 'failure' }) }), /há 151 h.*até 6 h.*check vermelho: Regras$/);
    travou(rodada({ haHoras: 6.1 }), /há 6 h/);
  },
  aPropriaRodadaVermelhaNaoViraACausa() {
    const checks = [...comO('Regras', { conclusion: 'failure' }), { ...TUDO_PASSOU[0], id: 901, name: 'Publicar na Chrome Web Store', conclusion: 'failure' }];
    travou(rodada({ haHoras: 30, checks }), /check vermelho: Regras$/);
  },
  tudoPassouMasFaltaATagVerde() {
    travou(rodada({ haHoras: 30 }), /todos os checks passaram.*tag verde\/\*.*Commit verde/);
  },
  semConseguirLerOsChecksContinuaVermelha() {
    travou(rodada({ haHoras: 30, checks: null }), /não tem tag verde\/\*.*não li os checks/);
  },
  oQueNaoEntraNoPacoteNaoTrava() {
    terminouBem(rodada({ haHoras: 151, arquivo: 'docs/outra.md' }), /^Esperando os testes: /);
  },
  comVersaoEmRevisaoQuemSeguraEALoja() {
    terminouBem(rodada({ haHoras: 151, emRevisao: true }), /^Esperando a loja: .*em revisão/);
  },
  soDecidirContaQueTravouSemFicarVermelho() {
    terminouBem(rodada({ haHoras: 151, env: { CWS_SO_DECIDIR: '1' } }), /^Só decidir: .*Decisão: travou: .*há 151 h/);
  },
};

for (const caso of Object.values(CASOS)) caso();
console.log(`publicar-na-loja travou: ${Object.keys(CASOS).length} casos ok`);
