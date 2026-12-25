'use strict';

const assert = require('assert');
const segredo = require('./sem-segredo-novo');
const dado = require('./sem-dado-pessoal-novo');
const binario = require('./sem-binario-novo');
const depuracao = require('./sem-depuracao-nova');
const { achadosDaMudanca } = require('./apoio-teste-linhas-novas');

const j = (...pedacos) => pedacos.join('');

let total = 0;
function confere(obtido, esperado, porque) {
  assert.deepStrictEqual(obtido, esperado, porque);
  total++;
}

const criado = (regra, arquivo, conteudo) => achadosDaMudanca(regra, { depois: { [arquivo]: conteudo }, arquivo }).map(a => a.detalhe);
const linhaTem = segredoNaLinha => segredoNaLinha !== null;

confere(['package-lock.json', 'scripts/regras/analisador/package-lock.json', 'veio/fontes/a.woff2'].map(segredo.seAplica), [false, false, false],
  'o lock da raiz, o de uma subpasta e a fonte não são lidos');
confere(segredo.seAplica('lib/a.js'), true, 'o código é lido');
confere(linhaTem(segredo.segredoNaLinha(j('https://api.telegram.org/bot', '123456789', ':', 'Ab3_'.repeat(8), 'Xy9'))), true,
  'token do Telegram colado em `bot`, como na URL da API');
confere(segredo.segredoNaLinha(j('tok', 'en = "', 'zyxwvutsrqponmlkji', '"')), null, 'uma só classe de caractere não parece segredo');
confere(linhaTem(segredo.segredoNaLinha(j('tok', 'en = "', 'zyxWVU987tsrq', '!pon"'))), true, 'três classes em campo de segredo');

const tipos = linha => dado.tiposDaLinha(linha, null).map(([tipo]) => tipo);
confere(tipos(j('fulano', '@', 'maquina.localhost')), [], 'domínio reservado .localhost não é de ninguém');
confere(tipos(j('fulano', '@', 'empresa.com.br')), ['e-mail'], 'e-mail de verdade');
confere(tipos(j('c:', '\\users\\', 'joaosilva')), ['caminho com o nome de um usuário'], 'o caminho do Windows em minúsculas também vale');
confere(tipos(j('abc:', '\\Users\\', 'joaosilva')), [], '`abc:` não é uma letra de unidade');

for (const extensao of ['dmg', 'exe', 'msi', 'zip', 'tgz', 'gz', 'bz2', 'xz', '7z', 'rar', 'deb', 'rpm', 'pkg', 'appimage', 'tar',
  'iso', 'img', 'apk', 'ipa', 'jar', 'asar', 'dll', 'so', 'dylib', 'node', 'pyc', 'sqlite', 'db', 'crx', 'xpi']) {
  confere(criado(binario, `lib/a.${extensao}`, 'x'), [`arquivo novo que não deve entrar no repositório: extensão .${extensao}`], extensao);
}

for (const [motivo, bytes] of [
  ['executável Windows (MZ)', [0x4d, 0x5a]],
  ['executável Linux (ELF)', [0x7f, 0x45, 0x4c, 0x46]],
  ['Mach-O', [0xcf, 0xfa, 0xed, 0xfe]],
  ['Mach-O', [0xce, 0xfa, 0xed, 0xfe]],
  ['Mach-O universal', [0xca, 0xfe, 0xba, 0xbe]],
  ['arquivo ZIP', [0x50, 0x4b, 0x03, 0x04]],
  ['arquivo gzip', [0x1f, 0x8b]],
  ['pacote ar', [0x21, 0x3c, 0x61, 0x72, 0x63, 0x68, 0x3e]],
]) {
  const conteudo = Buffer.concat([Buffer.from(bytes), Buffer.from('resto')]);
  confere(criado(binario, 'scripts/programa', conteudo), [`arquivo novo que não deve entrar no repositório: ${motivo}`], `assinatura de ${motivo}`);
}

for (const arquivo of ['.DS_Store', 'docs/Thumbs.db', 'node_modules/a/b.js', 'a.bak', 'a.orig', 'a.rej', 'a.swp', 'a.log', 'a~', 'a.bak-1', 'a.antes-da-troca']) {
  confere(criado(binario, arquivo, 'x'), ['arquivo novo que não deve entrar no repositório: lixo de máquina ou de editor'], arquivo);
}

for (const arquivo of ['e2e/tests/a-snapshots/b.png.exe', 'e2e/pages/a.png.exe', 'docs/assets/a.png.exe', 'veio/icones/a.png.exe',
  'veio/fontes/a.woff2.exe', 'conexao/perpetualminer.ankiaddon.exe']) {
  confere(criado(binario, arquivo, 'x').length, 1, `a pasta permitida vale pelo nome inteiro: ${arquivo}`);
}

const MB = 1024 * 1024;
confere(criado(binario, 'docs/grande.txt', Buffer.alloc(8 * MB, 'a')), [], '8 MB ainda cabem');
confere(criado(binario, 'docs/grande.txt', Buffer.alloc(8 * MB + 1, 'a')), ['arquivo novo que não deve entrar no repositório: mais de 8 MB'], 'acima de 8 MB');

confere(depuracao.seAplica('vendor/a.js'), false, 'vendor/ na raiz não é código nosso');
const chamada = j('console', '.log(x);\n');
for (const arquivo of ['testes/a.js', '.claude/a.js', 'lib/a.spec.js', 'lib/a.test.mjs', 'preview/a.js', '.agents/a.js']) {
  confere(criado(depuracao, arquivo, chamada), [], `${arquivo} pode imprimir`);
}
confere(criado(depuracao, 'lib/a.js', chamada).length, 1, 'a extensão não pode');
confere(criado(depuracao, 'lib/a.js', j("const s = 'o \\'debug", "ger\\' fica no texto';\n")), [], 'aspas escapadas não abrem o texto');

console.log(`test_mutantes_linhas_novas: ${total} provas ok`);
