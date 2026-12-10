'use strict';

const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { compararVersoes, proximaVersao, nomeDaTag, ultimaEnviada, decidir } = require('./loja-decisao.js');
const { segredosQueFaltam } = require('./loja-api.js');
const { ENV, lojaFalsa } = require('./loja-de-teste.js');
const { executar, criarRelease, lerGit } = require('./publicar-na-loja.js');
const { escreverGhFalso } = require('./gh-de-teste.js');

const SHA_NOVO = 'b'.repeat(40);
const SHA_ENVIADO = 'a'.repeat(40);
const VERDE = { ok: true, mensagem: 'bbbbbbb é um commit verde (verde/2026-12-02-bbbbbbb)' };
const VERMELHO = { ok: false, mensagem: 'commit sem registro de verde: bbbbbbb não tem tag verde/*' };
const CORPO_REAL_DA_LOJA = { publishedItemRevisionStatus: { state: 'PUBLISHED', distributionChannels: [{ crxVersion: '5.0.1' }] } };
const SO_DECIDIR_NA_PR = { ...ENV, CWS_SO_DECIDIR: '1', GITHUB_EVENT_NAME: 'pull_request' };

assert.strictEqual(compararVersoes('5.0.10', '5.0.9') > 0, true, 'compara número a número, não texto');
assert.strictEqual(compararVersoes('5.0', '5.0.0'), 0);
assert.strictEqual(proximaVersao(['5.0.1']), '5.0.2');
assert.strictEqual(proximaVersao(['5.0.1', '5.0.9', null, undefined]), '5.0.10', 'sobe a maior das versões conhecidas');
assert.strictEqual(proximaVersao(['5.0.1', '5.1']), '5.2', 'sobe o último número, seja qual for o tamanho');
assert.strictEqual(nomeDaTag('5.0.2'), 'extensao/v5.0.2');

const tags = [{ nome: 'extensao/v5.0.2', sha: 'x' }, { nome: 'extensao/v5.0.10', sha: SHA_ENVIADO }, { nome: 'extensao/vteste', sha: 'y' }];
assert.deepStrictEqual(ultimaEnviada(tags), { versao: '5.0.10', sha: SHA_ENVIADO }, 'a última é a maior versão, e uma tag que não é número não conta');
assert.strictEqual(ultimaEnviada([]), null);

const ultima = { versao: '5.0.2', sha: SHA_ENVIADO };
assert.strictEqual(decidir({ headSha: SHA_NOVO, verde: VERDE, ultima, emRevisao: false }).publicar, true, 'main mudou e verde: publica');
assert.strictEqual(decidir({ headSha: SHA_NOVO, verde: VERDE, ultima: null, emRevisao: false }).publicar, true, 'primeira vez: publica');
const parada = decidir({ headSha: SHA_ENVIADO, verde: VERDE, ultima, emRevisao: false });
assert(!parada.publicar && /não mudou desde a versão 5\.0\.2/.test(parada.motivo), parada.motivo);
const vermelha = decidir({ headSha: SHA_NOVO, verde: VERMELHO, ultima, emRevisao: false });
assert(!vermelha.publicar && /não está verde/.test(vermelha.motivo) && /sem registro de verde/.test(vermelha.motivo), vermelha.motivo);
const emRevisao = decidir({ headSha: SHA_NOVO, verde: VERDE, ultima, emRevisao: true });
assert(!emRevisao.publicar && /em revisão/.test(emRevisao.motivo), emRevisao.motivo);
assert(/não mudou/.test(decidir({ headSha: SHA_ENVIADO, verde: VERMELHO, ultima, emRevisao: true }).motivo), 'sem mudança é o primeiro motivo');

assert.deepStrictEqual(segredosQueFaltam(ENV), []);
assert.deepStrictEqual(segredosQueFaltam({ ...ENV, CWS_REFRESH_TOKEN: '  ', CWS_CLIENT_ID: undefined }), ['CWS_CLIENT_ID', 'CWS_REFRESH_TOKEN']);

function mundo({ loja = lojaFalsa(), verde = VERDE, tagsDoRepo = tags.slice(0, 1).map(tag => ({ ...tag, sha: SHA_ENVIADO })), manifesto = '5.0.1' } = {}) {
  const feito = { empacotado: [], releases: [], refs: [] };
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-loja-teste-'));
  const ambiente = {
    loja: loja.cliente,
    lerGit: ({ ref }) => {
      feito.refs.push(ref);
      return { headSha: SHA_NOVO, verde, tags: tagsDoRepo };
    },
    manifesto: () => ({ version: manifesto }),
    empacotar: versao => {
      feito.empacotado.push(versao);
      const zip = path.join(pasta, `perpetualminer-${versao}.zip`);
      fs.writeFileSync(zip, `zip da ${versao}`);
      return zip;
    },
    criarRelease: pedido => feito.releases.push(pedido),
  };
  return { loja, feito, ambiente };
}

const chamouNaLoja = (loja, ...rotas) => loja.chamadas.some(chamada => rotas.some(rota => chamada.endsWith(rota)));
const mexeuNaLoja = loja => chamouNaLoja(loja, ':upload', ':publish');

const rodar = (m, env = ENV) => executar({ env, ambiente: m.ambiente });

function repositorioComAMainVerdeEUmaPr() {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-loja-git-'));
  const git = (...args) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' }).trim();
  const commit = mensagem => {
    git('commit', '-q', '--allow-empty', '-m', mensagem);
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q');
  commit('enviado');
  git('tag', 'extensao/v5.0.1');
  const main = commit('ponta da main');
  git('tag', 'verde/2026-12-02-ponta');
  git('update-ref', 'refs/remotes/origin/main', main);
  const pr = commit('merge commit da PR');
  git('tag', 'extensao/v9.9.9');
  return { repo, main, pr };
}

const CASOS = {
  async publicaDaUltimaVersaoEnviada() {
    const m = mundo();
    const r = await rodar(m);
    assert.strictEqual(r.publicou, true);
    assert.strictEqual(r.versao, '5.0.3', 'sobe da última versão enviada (5.0.2), não do manifest');
    assert.deepStrictEqual(m.loja.chamadas, ['POST /token', 'GET /v2/item:fetchStatus', 'POST /upload/v2/item:upload', 'POST /v2/item:publish']);
    assert.strictEqual(m.loja.enviado.toString(), 'zip da 5.0.3', 'o que sobe é o pacote montado com a versão nova');
    assert.deepStrictEqual(m.feito.empacotado, ['5.0.3']);
    assert.deepStrictEqual(m.feito.releases.map(({ versao, sha, anterior }) => ({ versao, sha, anterior })), [{ versao: '5.0.3', sha: SHA_NOVO, anterior: '5.0.2' }]);
  },
  async primeiraVezSobeDoManifest() {
    const m = mundo({ tagsDoRepo: [], manifesto: '5.0.1' });
    assert.strictEqual((await rodar(m)).versao, '5.0.2', 'sem nenhuma versão enviada, sobe a do manifest');
  },
  async passaDaVersaoQueALojaJaTem() {
    const m = mundo({ tagsDoRepo: [], loja: lojaFalsa({ versaoPublicada: '5.0.7' }) });
    assert.strictEqual((await rodar(m)).versao, '5.0.8', 'a loja já tem 5.0.7: a versão nova tem de passar dela');
  },
  async versaoEmRevisaoSoRegistra() {
    const m = mundo({ loja: lojaFalsa({ submetida: 'PENDING_REVIEW' }) });
    const r = await rodar(m);
    assert.strictEqual(r.publicou, false);
    assert(/em revisão/.test(r.motivo), r.motivo);
    assert(!mexeuNaLoja(m.loja), 'com versão em revisão não há upload nem publish');
    assert.deepStrictEqual([m.feito.empacotado, m.feito.releases], [[], []]);
  },
  async mainQueNaoEstaVerdeNaoVai() {
    const m = mundo({ verde: VERMELHO });
    const r = await rodar(m);
    assert(!r.publicou && /não está verde/.test(r.motivo), r.motivo);
    assert(!mexeuNaLoja(m.loja) && !m.feito.empacotado.length, 'main que não está verde não vai à loja');
  },
  async mainQueNaoMudouNaoVai() {
    const m = mundo({ tagsDoRepo: [{ nome: 'extensao/v5.0.2', sha: SHA_NOVO }] });
    const r = await rodar(m);
    assert(!r.publicou && /não mudou/.test(r.motivo), r.motivo);
    assert(!mexeuNaLoja(m.loja) && !m.feito.releases.length);
  },
  async faltaDeSegredoFalhaSemFalarComALoja() {
    const m = mundo();
    await assert.rejects(rodar(m, { ...ENV, CWS_CLIENT_SECRET: '', CWS_EXTENSION_ID: undefined }), /faltam segredos.*CWS_EXTENSION_ID, CWS_CLIENT_SECRET.*docs\/loja\/publicacao\.md/);
    assert.deepStrictEqual(m.loja.chamadas, [], 'sem segredo nem se fala com a loja');
  },
  async tokenRecusadoFalhaComMensagemClara() {
    const m = mundo({ loja: lojaFalsa({ tokenValido: false }) });
    await assert.rejects(rodar(m), /token de acesso.*CWS_REFRESH_TOKEN.*400/);
    assert(!mexeuNaLoja(m.loja));
  },
  async envioQueDemoraEEsperado() {
    const m = mundo({ loja: lojaFalsa({ esperasDoEnvio: 2 }) });
    assert.strictEqual((await rodar(m)).publicou, true);
    assert.strictEqual(m.loja.chamadas.filter(chamada => chamada.endsWith(':fetchStatus')).length, 4);
  },
  async envioQueFalhouNaoPublica() {
    const m = mundo({ loja: lojaFalsa({ uploadState: 'FAILED' }) });
    await assert.rejects(rodar(m), /envio do pacote.*FAILED/);
    assert(!chamouNaLoja(m.loja, ':publish') && !m.feito.releases.length, 'envio que falhou não publica nem cria release');
  },
  async publicacaoRecusadaNaoCriaRelease() {
    const m = mundo({ loja: lojaFalsa({ estadoDoPublish: 'REJECTED' }) });
    await assert.rejects(rodar(m), /publicação.*REJECTED/);
    assert(!m.feito.releases.length, 'sem publicação aceita não há tag nem release');
  },
  async publicacaoRecusadaPelaFichaMostraTodoODetalheDaLoja() {
    const detalhe = { reason: 'INVALID_ITEM_METADATA', domain: 'chromewebstore.googleapis.com', metadata: { itemId: 'i'.repeat(32), publisherId: 'p'.repeat(36), campo: 'o-que-a-loja-diz-no-fim' } };
    const recusa = { error: { code: 400, message: `Your submission does not meet the requirements to be published in the store. ${'x'.repeat(400)}`, status: 'INVALID_ARGUMENT', details: [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', ...detalhe }] } };
    const m = mundo({ loja: lojaFalsa({ respostaDoPublish: { corpo: recusa, status: 400 } }) });
    await assert.rejects(rodar(m), erro => {
      assert(/pedido de publicação: a Chrome Web Store respondeu 400/.test(erro.message), erro.message);
      assert(erro.message.includes('INVALID_ITEM_METADATA'), erro.message);
      assert(erro.message.includes('o-que-a-loja-diz-no-fim'), `o fim do detalhe da loja não pode sumir: ${erro.message}`);
      return true;
    });
    assert(!m.feito.releases.length);
  },
  async respostaRealDaLojaSemRevisaoELidaComoLivre() {
    const loja = lojaFalsa({ corpoDoEstado: CORPO_REAL_DA_LOJA });
    assert.deepStrictEqual(await loja.cliente.estado(), { emRevisao: false, versaoPublicada: '5.0.1', versaoSubmetida: null }, 'sem submittedItemRevisionStatus não há nada em revisão');
    const doisCanais = { publishedItemRevisionStatus: { state: 'PUBLISHED', distributionChannels: [{ crxVersion: '5.0.9' }, { crxVersion: '5.0.10' }, {}] } };
    assert.strictEqual((await lojaFalsa({ corpoDoEstado: doisCanais }).cliente.estado()).versaoPublicada, '5.0.10', 'a versão publicada é a maior dos canais');
    assert.deepStrictEqual(await lojaFalsa({ corpoDoEstado: {} }).cliente.estado(), { emRevisao: false, versaoPublicada: null, versaoSubmetida: null }, 'item sem nada publicado');
  },
  async versaoAprovadaEsperandoPublicacaoTambemNaoEnvia() {
    const m = mundo({ loja: lojaFalsa({ submetida: 'STAGED' }) });
    const r = await rodar(m);
    assert(!r.publicou && /em revisão/.test(r.motivo), r.motivo);
    assert(!mexeuNaLoja(m.loja), 'STAGED já ocupa a vez da próxima versão: nada sobe');
  },
  async submetidaRecusadaNaoSegura() {
    for (const submetida of ['REJECTED', 'CANCELLED']) {
      const r = await rodar(mundo({ loja: lojaFalsa({ submetida }) }));
      assert.strictEqual(r.publicou, true, `uma submissão ${submetida} não está na fila da loja`);
    }
  },
  async passaDaVersaoQueALojaTemSubmetida() {
    const m = mundo({ tagsDoRepo: [], loja: lojaFalsa({ submetida: 'REJECTED', versaoSubmetida: '5.0.4' }) });
    assert.strictEqual((await rodar(m)).versao, '5.0.5', 'a loja já recebeu 5.0.4 numa submissão: a versão nova passa dela');
  },
  async soDecidirNaPrPedeAPontaDaMain() {
    const m = mundo({ tagsDoRepo: [], loja: lojaFalsa({ corpoDoEstado: CORPO_REAL_DA_LOJA }) });
    const r = await rodar(m, SO_DECIDIR_NA_PR);
    assert(r.soDecidir && !r.publicou);
    assert.deepStrictEqual(m.feito.refs, ['origin/main'], 'na PR, a decisão lê a ponta da main, não o commit da PR');
    assert(/Avaliado: origin\/main em bbbbbbb\. Decisão: publicaria a versão 5\.0\.2/.test(r.motivo), r.motivo);
    assert(!/Se a ponta fosse/.test(r.motivo), 'nenhuma decisão hipotética');
    assert.deepStrictEqual(m.loja.chamadas, ['POST /token', 'GET /v2/item:fetchStatus'], 'só decidir só lê o estado da loja');
    assert.deepStrictEqual([m.feito.empacotado, m.feito.releases], [[], []], 'nem pacote, nem tag, nem release');
  },
  async foraDaPrAvaliaOProprioCommit() {
    const m = mundo();
    await rodar(m);
    await rodar(m, { ...ENV, CWS_SO_DECIDIR: '1' });
    await rodar(m, { ...ENV, GITHUB_EVENT_NAME: 'pull_request' });
    assert.deepStrictEqual(m.feito.refs, ['HEAD', 'HEAD', 'HEAD'], 'só o modo só decidir da PR troca o commit avaliado; o envio de verdade publica o que está no checkout');
  },
  async lerGitDaPontaDaMainIgnoraOCommitDaPr() {
    const { repo, main, pr } = repositorioComAMainVerdeEUmaPr();
    const daMain = lerGit({ raiz: repo, ref: 'origin/main' });
    assert.strictEqual(daMain.headSha, main);
    assert(daMain.verde.ok && /verde\/2026-12-02-ponta/.test(daMain.verde.mensagem), daMain.verde.mensagem);
    assert.deepStrictEqual(daMain.tags.map(({ nome }) => nome), ['extensao/v5.0.1'], 'só as tags que a main alcança');
    const daPr = lerGit({ raiz: repo, ref: 'HEAD' });
    assert.strictEqual(daPr.headSha, pr);
    assert(!daPr.verde.ok, 'o commit da PR não tem verde/*');
    const m = mundo({ loja: lojaFalsa({ corpoDoEstado: CORPO_REAL_DA_LOJA }) });
    m.ambiente.lerGit = ({ ref }) => lerGit({ raiz: repo, ref });
    const r = await rodar(m, SO_DECIDIR_NA_PR);
    assert(r.motivo.includes(`Avaliado: origin/main em ${main.slice(0, 7)}. Decisão: publicaria a versão 5.0.2`), r.motivo);
  },
  async soDecidirDeUmaPontaVerdeDizQuePublicaria() {
    const m = mundo({ tagsDoRepo: [] });
    const r = await rodar(m, { ...ENV, CWS_SO_DECIDIR: '1' });
    assert(/Decisão: publicaria a versão 5\.0\.2/.test(r.motivo), r.motivo);
    assert(!mexeuNaLoja(m.loja) && !m.feito.empacotado.length);
  },
  async soDecidirComVersaoEmRevisaoDizQueNaoPublicaria() {
    const m = mundo({ loja: lojaFalsa({ submetida: 'PENDING_REVIEW' }) });
    const r = await rodar(m, { ...ENV, CWS_SO_DECIDIR: '1' });
    assert(/Decisão: já há uma versão em revisão/.test(r.motivo), r.motivo);
    assert(!mexeuNaLoja(m.loja));
  },
  async soDecidirSemSegredoFalhaComoSempre() {
    await assert.rejects(rodar(mundo(), { CWS_SO_DECIDIR: '1' }), /faltam segredos/);
  },
  async releaseSaiDoGh() {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-loja-gh-'));
    const registro = path.join(pasta, 'chamadas.json');
    const gh = escreverGhFalso(pasta, `fs.appendFileSync(${JSON.stringify(registro)}, JSON.stringify(args) + '\\n');`);
    const antes = process.env.PM_GH;
    process.env.PM_GH = gh;
    try {
      criarRelease({ versao: '5.0.3', sha: SHA_NOVO, zip: '/tmp/perpetualminer-5.0.3.zip', anterior: '5.0.2' });
      criarRelease({ versao: '5.0.2', sha: SHA_NOVO, zip: '/tmp/perpetualminer-5.0.2.zip', anterior: undefined });
    } finally {
      if (antes === undefined) delete process.env.PM_GH;
      else process.env.PM_GH = antes;
    }
    const [com, sem] = fs.readFileSync(registro, 'utf8').trim().split('\n').map(linha => JSON.parse(linha));
    assert.deepStrictEqual(com, ['release', 'create', 'extensao/v5.0.3', '/tmp/perpetualminer-5.0.3.zip', '--target', SHA_NOVO, '--title', 'Extensão 5.0.3', '--generate-notes', '--notes-start-tag', 'extensao/v5.0.2']);
    assert(!sem.includes('--notes-start-tag'), 'sem versão anterior não há de onde contar as notas');
  },
};

(async () => {
  for (const caso of Object.values(CASOS)) await caso();
  console.log(`publicar-na-loja: ${Object.keys(CASOS).length} casos ok`);
})().catch(erro => { console.error(erro); process.exit(1); });
