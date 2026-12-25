'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const { arquivosDoPacote } = require('../scripts/arquivos-do-pacote.js');
require('../lib/arquivos-da-extensao.js');
const { arquivosDaExtensao } = globalThis.PerpetualMiner;

const RAIZ = path.join(__dirname, '..');
const LIMITES_DA_LOJA = { name: 75, description: 132 };
const EM_PORTUGUES = { name: 'PerpetualMiner', description: 'Minerador de legendas com histórico em tempo real e painel de estudos.' };
const EM_INGLES = { name: 'PerpetualMiner', description: 'Mine sentences from video captions, with a real-time history and a study panel.' };
const TEXTOS = { pt_BR: EM_PORTUGUES, pt_PT: EM_PORTUGUES, en: EM_INGLES };
const TEXTOS_POR_LINGUA_DO_CHROME = { 'pt-BR': EM_PORTUGUES, 'pt-PT': EM_PORTUGUES, 'en-US': EM_INGLES, es: EM_INGLES };
const PERMISSOES = {
  permissions: ['alarms', 'storage', 'unlimitedStorage', 'activeTab', 'tabs', 'contextMenus', 'identity'],
  optional_permissions: ['nativeMessaging'],
  host_permissions: [
    'http://127.0.0.1:8766/*', 'http://localhost:8766/*', 'https://generativelanguage.googleapis.com/*', 'https://firestore.googleapis.com/*',
    'https://www.googleapis.com/*', 'https://securetoken.googleapis.com/*', 'https://identitytoolkit.googleapis.com/*',
    'https://relato.perpetualminer.com/*', '<all_urls>',
  ],
  optional_host_permissions: undefined,
};

const lerJson = arquivo => JSON.parse(fs.readFileSync(path.join(RAIZ, arquivo), 'utf8'));
const mensagensDe = lingua => `_locales/${lingua}/messages.json`;
const manifesto = lerJson('manifest.json');

function textoDoManifest(campo, mensagens) {
  const chave = /^__MSG_(\w+)__$/.exec(manifesto[campo])?.[1];
  assert(chave, `o ${campo} do manifest vem de _locales`);
  return mensagens[chave]?.message;
}

function pastaQueOChromeLe(linguaDoChrome) {
  const exata = linguaDoChrome.replace('-', '_');
  const candidatas = [exata, exata.split('_')[0], manifesto.default_locale];
  return candidatas.find(pasta => fs.existsSync(path.join(RAIZ, mensagensDe(pasta))));
}

assert.strictEqual(manifesto.manifest_version, 3);
assert.strictEqual(manifesto.default_locale, 'en', 'quem usa o Chrome numa língua que não temos lê em inglês');
for (const [linguaDoChrome, textos] of Object.entries(TEXTOS_POR_LINGUA_DO_CHROME)) {
  const descricao = textoDoManifest('description', lerJson(mensagensDe(pastaQueOChromeLe(linguaDoChrome))));
  assert.strictEqual(descricao, textos.description, `a descrição com o Chrome em ${linguaDoChrome}`);
}
for (const [lingua, textos] of Object.entries(TEXTOS)) {
  const mensagens = lerJson(mensagensDe(lingua));
  for (const [campo, limite] of Object.entries(LIMITES_DA_LOJA)) {
    const texto = textoDoManifest(campo, mensagens);
    assert.strictEqual(texto, textos[campo], `${campo} em ${lingua}`);
    assert(texto.length <= limite, `${campo} em ${lingua} passa dos ${limite} caracteres da loja`);
  }
}

for (const [campo, esperado] of Object.entries(PERMISSOES)) assert.deepStrictEqual(manifesto[campo], esperado, `${campo} do manifest mudou`);
assert.deepStrictEqual(manifesto.content_scripts.map(script => script.matches), [['<all_urls>']], 'os sites dos scripts de conteúdo mudaram');

const mensagensDasLinguas = Object.keys(TEXTOS).map(mensagensDe).sort();
const deLocales = arquivos => arquivos.filter(arquivo => arquivo.startsWith('_locales/'));
assert.deepStrictEqual(deLocales(arquivosDoPacote(RAIZ)), mensagensDasLinguas, 'sem _locales no pacote, o Chrome recusa a extensão');

arquivosDaExtensao(async arquivo => fs.readFileSync(path.join(RAIZ, arquivo), 'utf8')).then(arquivos => {
  assert.deepStrictEqual(deLocales(arquivos), mensagensDasLinguas, 'o recarregamento automático vigia os textos de todas as línguas');
  console.log('manifest nas linguas tests passed');
});
