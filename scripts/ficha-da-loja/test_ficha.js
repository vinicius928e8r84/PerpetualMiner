'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fichaDoRepositorio, camposQueDiferem, imagensQueMudaram, hashesDasImagens, impressaoDaFicha, justificativasDasPermissoes, hostPermission, colapsar, arquivosDaFicha } = require('./ficha.js');

const RAIZ = path.resolve(__dirname, '..', '..');

function fichaDoRepositorioReal() {
  const ficha = fichaDoRepositorio(RAIZ);
  const manifesto = JSON.parse(fs.readFileSync(path.join(RAIZ, 'manifest.json'), 'utf8'));
  assert.strictEqual(ficha.resumo, manifesto.description, 'o resumo é a descrição do manifest.json, que a loja lê do pacote');
  assert(ficha.descricao.length > 200 && ficha.descricao.length <= 16000, 'a descrição da loja tem texto, dentro do limite de 16000 caracteres');
  assert(ficha.resumo.length <= 132, 'o resumo cabe nos 132 caracteres que a loja aceita');
  assert(ficha.hostPermission.length <= 1000 && !ficha.hostPermission.includes('`'), 'a justificativa dos hosts cabe nos 1000 caracteres, sem as crases');
  const permissoes = [...manifesto.permissions, ...manifesto.optional_permissions];
  assert.deepStrictEqual(Object.keys(ficha.justificativas).sort(), permissoes.sort(), 'toda permissão do manifest tem justificativa em docs/loja/permissoes.md');
  for (const texto of Object.values(ficha.justificativas)) assert(texto.length > 20 && !texto.includes('`'), 'justificativa com texto e sem crases');
  assert.deepStrictEqual(Object.keys(ficha.imagens), ['icone', 'capturas', 'promoPequena', 'promoGrande']);
  assert.strictEqual(ficha.imagens.capturas.length, 5);
  for (const imagem of Object.values(ficha.imagens).flat()) assert(fs.existsSync(imagem.arquivo) && /^[0-9a-f]{64}$/.test(imagem.sha256), `a imagem ${imagem.nome} existe e tem impressão`);
  assert.match(ficha.politica, /^https:\/\/perpetualminer\.com\/privacidade$/);
  assert(ficha.finalidadeUnica.length > 20);
  return ficha;
}

function permissoesDoMarkdown() {
  const markdown = [
    '| Permissão | Justificativa |',
    '|---|---|',
    '| `storage` | Guarda `storage.local`. |',
    '| `nativeMessaging` (opcional) | Pedida só no clique. |',
    '| `tabs` |  |',
    '| Scripts de conteúdo | Não é permissão da API. |',
    '',
  ].join('\n');
  assert.deepStrictEqual(justificativasDasPermissoes(markdown, ['storage', 'nativeMessaging', 'tabs', 'alarms']), { storage: 'Guarda storage.local.', nativeMessaging: 'Pedida só no clique.' }, 'só as permissões do manifest, sem crases e sem linha vazia');
  assert.throws(() => hostPermission('sem o bloco'), /Host permission use/);
  assert.strictEqual(hostPermission('**Campo "Host permission use"** (algo)\n\n> `a` e `b`\n'), 'a e b');
}

function fichaDeMentira() {
  return { descricao: 'Texto um.\n\n• ponto', finalidadeUnica: 'Minerar.', hostPermission: 'Hosts.', politica: 'https://x.test/p/', justificativas: { storage: 'Guarda.', tabs: 'Abas.' } };
}

function oQueSoMudaNoEspacoNaoDifere() {
  const ficha = fichaDeMentira();
  const lido = { ...ficha, descricao: '  Texto  um.\r\n   • ponto  ', justificativas: { storage: 'Guarda. ', tabs: 'Abas.' } };
  assert.deepStrictEqual(camposQueDiferem(ficha, lido), { textos: [], permissoes: [] }, 'quebra de linha e espaço não contam como diferença');
  assert.strictEqual(colapsar(undefined), '');
}

function cadaCampoQueDifereApareceComOSeuNome() {
  const ficha = fichaDeMentira();
  for (const campo of ['descricao', 'finalidadeUnica', 'hostPermission', 'politica']) {
    assert.deepStrictEqual(camposQueDiferem(ficha, { ...ficha, justificativas: ficha.justificativas, [campo]: `${ficha[campo]} a mais` }), { textos: [campo], permissoes: [] }, `só ${campo} difere`);
  }
  assert.deepStrictEqual(camposQueDiferem(ficha, { ...ficha, justificativas: { storage: 'Guarda.', tabs: 'Outra.' } }), { textos: [], permissoes: ['tabs'] });
  assert.deepStrictEqual(camposQueDiferem(ficha, { ...ficha, justificativas: { storage: 'Guarda.' } }), { textos: [], permissoes: ['tabs'] }, 'justificativa que o painel não trouxe difere');
  assert.deepStrictEqual(camposQueDiferem(ficha, { ...ficha, descricao: undefined, justificativas: undefined }), { textos: ['descricao'], permissoes: ['storage', 'tabs'] }, 'sem as justificativas lidas, todas diferem');
}

function aImagemQueMudouSaiPeloConteudo() {
  const ficha = fichaDoRepositorioReal();
  const registradas = hashesDasImagens(ficha.imagens);
  assert.deepStrictEqual(imagensQueMudaram(ficha.imagens, registradas), [], 'as mesmas imagens não mudam');
  assert.deepStrictEqual(imagensQueMudaram(ficha.imagens, undefined), ['icone', 'capturas', 'promoPequena', 'promoGrande'], 'sem registro, todas contam como a enviar');
  const trocada = { ...registradas, promoGrande: ['0'.repeat(64)] };
  assert.deepStrictEqual(imagensQueMudaram(ficha.imagens, trocada), ['promoGrande']);
  const capturas = [...registradas.capturas].reverse();
  assert.deepStrictEqual(imagensQueMudaram(ficha.imagens, { ...registradas, capturas }), ['capturas'], 'a ordem das capturas conta');
  assert.deepStrictEqual(imagensQueMudaram(ficha.imagens, { ...registradas, capturas: registradas.capturas.slice(1) }), ['capturas'], 'uma captura a menos conta');
}

function aImpressaoDaFichaSegueSoOQueOComandoEscreve() {
  const ficha = fichaDoRepositorioReal();
  const antes = impressaoDaFicha(ficha);
  assert.match(antes, /^[0-9a-f]{64}$/);
  assert.strictEqual(impressaoDaFicha({ ...ficha, descricao: ` ${ficha.descricao}\r\n` }), antes, 'espaço e quebra de linha não contam');
  assert.strictEqual(impressaoDaFicha({ ...ficha, justificativas: Object.fromEntries(Object.entries(ficha.justificativas).reverse()) }), antes, 'a ordem das permissões no manifest não conta');
  assert.strictEqual(impressaoDaFicha({ ...ficha, resumo: 'outro' }), antes, 'o resumo vem do pacote: o comando não o escreve');
  for (const campo of ['descricao', 'finalidadeUnica', 'hostPermission', 'politica']) {
    assert.notStrictEqual(impressaoDaFicha({ ...ficha, [campo]: 'outro' }), antes, `${campo} conta`);
  }
  assert.notStrictEqual(impressaoDaFicha({ ...ficha, justificativas: { ...ficha.justificativas, tabs: 'outra' } }), antes, 'justificativa conta');
  assert.notStrictEqual(impressaoDaFicha({ ...ficha, imagens: { ...ficha.imagens, icone: [{ ...ficha.imagens.icone[0], sha256: '0' }] } }), antes, 'imagem conta');
}

function aImpressaoSegueOConteudoDoArquivo() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-ficha-'));
  try {
    fs.cpSync(path.join(RAIZ, 'docs', 'loja'), path.join(pasta, 'docs', 'loja'), { recursive: true });
    fs.cpSync(path.join(RAIZ, 'e2e', 'loja'), path.join(pasta, 'e2e', 'loja'), { recursive: true });
    fs.copyFileSync(path.join(RAIZ, 'manifest.json'), path.join(pasta, 'manifest.json'));
    const antes = hashesDasImagens(fichaDoRepositorio(pasta).imagens);
    fs.appendFileSync(path.join(pasta, 'docs', 'loja', 'captura-3.png'), 'x');
    const depois = hashesDasImagens(fichaDoRepositorio(pasta).imagens);
    assert.deepStrictEqual(imagensQueMudaram(fichaDoRepositorio(pasta).imagens, antes), ['capturas']);
    assert.notStrictEqual(antes.capturas[2], depois.capturas[2]);
    assert.strictEqual(antes.capturas[0], depois.capturas[0]);
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}

function osArquivosDaFichaSaoOsQueElaLe() {
  const arquivos = arquivosDaFicha(RAIZ, fichaDoRepositorio(RAIZ));
  for (const arquivo of ['manifest.json', 'docs/loja/descricao.txt', 'docs/loja/ficha.json', 'docs/loja/permissoes.md', 'e2e/loja/imagens.js', 'docs/loja/captura-3.png']) assert(arquivos.includes(arquivo), arquivo);
  assert.strictEqual(arquivos.filter(arquivo => arquivo.endsWith('.png')).length, 8, 'o ícone, as cinco capturas e as duas promocionais');
}

fichaDoRepositorioReal();
osArquivosDaFichaSaoOsQueElaLe();
permissoesDoMarkdown();
oQueSoMudaNoEspacoNaoDifere();
cadaCampoQueDifereApareceComOSeuNome();
aImagemQueMudouSaiPeloConteudo();
aImpressaoDaFichaSegueSoOQueOComandoEscreve();
aImpressaoSegueOConteudoDoArquivo();
console.log('ok test_ficha');
