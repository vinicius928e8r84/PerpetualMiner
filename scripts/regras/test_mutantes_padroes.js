'use strict';

const assert = require('assert');
const { REGRAS } = require('./verificar');
const { segredoNaLinha } = require('./sem-segredo-novo');

const regra = Object.fromEntries(REGRAS.map(r => [r.id, r]));
const j = (...pedacos) => pedacos.join('');
const linhas = (...textos) => `${textos.join('\n')}\n`;

let total = 0;
function confere(obtido, esperado, porque) {
  assert.deepStrictEqual(obtido, esperado, porque);
  total++;
}
const achados = (id, arquivo, fonte) => regra[id].verificar(arquivo, fonte);
const quantos = (id, arquivo, fonte) => achados(id, arquivo, fonte).length;
const numeros = (id, arquivo, fonte) => achados(id, arquivo, fonte).map(a => a.linha);
const aplica = (id, arquivos) => arquivos.map(arquivo => Boolean(regra[id].seAplica(arquivo)));
const todos = (id, arquivos, valor) => confere(aplica(id, arquivos), arquivos.map(() => valor), `${id} seAplica ${valor}: ${arquivos}`);

for (const propriedade of ['color', 'background', 'background-color', 'background-image', 'border', 'border-top', 'border-left-color', 'border-inline', 'outline', 'outline-color',
  'fill', 'stroke', 'box-shadow', 'text-shadow', 'caret-color', 'accent-color', 'text-decoration', 'text-decoration-color', 'column-rule', 'column-rule-color']) {
  confere(quantos('tokens-veio', 'popup/a.css', `.a { ${propriedade}: #ff0000; }\n`), 1, `cor literal em ${propriedade}`);
}
for (const unidade of ['px', 'rem', 'pt']) {
  confere(quantos('tokens-veio', 'popup/a.css', `.a { font: 12${unidade} sans-serif; }\n`), 1, `letra em ${unidade} no atalho font`);
}

confere(quantos('gravacao-de-frases', 'painel/a.js', 'chrome.storage.local.set({ outrasfrases: x });\n'), 0, 'outra chave que termina em `frases` não é o Histórico');
confere(quantos('gravacao-de-frases', 'painel/a.js', 'chrome.storage.local.set({frases: x});\n'), 1, 'a chave sem espaço');

todos('idioma-solto', ['e2e/tests/a.spec.js', 'scripts/a.js', 'lib/idioma.js'], false);
confere(quantos('idioma-solto', 'lib/a.js', 'const r = /[\\u0400-\\u045F]/;\n'), 1, 'faixa que começa no U+0400 e não vai até o fim do bloco');
confere(quantos('idioma-solto', 'lib/a.js', 'const r = /[\\u0410-\\u04FF]/;\n'), 1, 'faixa que termina no U+04FF');

todos('teste-le-codigo', ['complemento/contest_a.py'], false);
for (const abertura of ['t = caminho.read_text()', 't = caminho.read_bytes()', 't = open(caminho).read()', 't = caminho.read_text ()', 't = open (caminho).read()', 't = caminho.read_bytes ()']) {
  const fonte = linhas("CAMINHO_PY = 'envio.py'", 'def test_a():', `    ${abertura.replace('caminho', 'CAMINHO_PY')}`);
  confere(numeros('teste-le-codigo', 'complemento/test_a.py', fonte), [3], `leitura do código: ${abertura}`);
}

todos('doc-datado', ['x/docs/a.md', 'x/complemento/a.md', 'x/.agents/skills/a.md'], false);
todos('doc-datado', ['docs/a.md', 'complemento/a.md', '.agents/skills/a/b.md'], true);
for (const frase of ['Uma modesta rodada de testes.', 'Vale nesta primeira vez.', 'Leia this property.', 'Um caminho honesta PRoposta.']) {
  confere(quantos('doc-datado', 'docs/a.md', `${frase}\n`), 0, `sem PR nem rodada: ${frase}`);
}
confere(numeros('doc-datado', 'docs/a.md', linhas('a', 'Isso muda nesta PR.', 'b', 'São 12 testes.')), [2, 4], 'a linha do achado');

const voz = fonte => achados('texto-fora-da-voz', 'painel/a.js', fonte);
todos('texto-fora-da-voz', ['lib/contest_a.js'], true);
todos('texto-fora-da-voz', ['lib/test_a.js'], false);
confere(voz("el.setAttribute('title','Foto');\n").length, 1, 'setAttribute sem espaço');
confere(voz("el.textContent='Foto';\n").map(a => a.detalhe), [j('.textContent recebe o literal "Foto": o texto vem de textoDaVoz(', "'<ID>')")], 'o detalhe mostra o literal');
confere(voz("el.title = 'D\\'ouro';\n").map(a => a.detalhe.includes("D\\'ouro")), [true], 'aspas escapadas fazem parte do literal');
confere(voz(`el.title = '${'a'.repeat(31)}';\n`)[0].detalhe.includes(`"${'a'.repeat(30)}…"`), true, 'o literal longo é cortado');
confere(voz(`el.title = '${'a'.repeat(30)}';\n`)[0].detalhe.includes(`"${'a'.repeat(30)}"`), true, 'o literal de 30 letras sai inteiro');
confere(voz("el.setAttribute('title', 'Um');\nel.textContent = 'Dois';\n").map(a => a.linha), [1, 2], 'os achados saem na ordem das linhas');

confere(quantos('html-cru', 'lib/a.js', 'el.innerHTML=x;\n'), 1, 'innerHTML sem espaço');
confere(quantos('html-cru', 'lib/a.js', 'el.outerHTML+=x;\n'), 1, 'outerHTML sem espaço');
confere(quantos('html-cru', 'lib/a.js', 'mydocument.write(x);\n'), 0, 'um objeto que só termina em `document`');
for (const chamada of ['confirm', 'window.confirm', 'globalThis.alert', 'self.prompt']) {
  confere(quantos('dialogo-nativo', 'lib/a.js', `${chamada}('a');\n`), 1, `diálogo nativo: ${chamada}`);
}

const glossario = (...textos) => quantos('glossario-so-linguagem', 'glossary.md', linhas(...textos));
confere(glossario('**Frase**:', 'Um. Dois.', '**Cartão**:', 'Três.'), 0, 'o termo seguinte encerra a definição, mesmo sem linha em branco');
confere(glossario('**Frase**:', 'Um. Dois. Três.'), 1, 'três frases');
confere(glossario('veja **Frase**:', 'Um. Dois. Três.'), 0, 'o negrito no meio de um parágrafo não é um termo');
confere(glossario('_NOME NO CÓDIGO_: x'), 1, 'a linha vale em qualquer caixa');
confere(glossario('Não escreva _Nome no código_ aqui.'), 0, 'a menção no meio da linha não é a linha');

todos('sem-codescene-no-repositorio', ['a.js', 'a.mjs', 'a.cjs', 'a.jsx', 'a.ts', 'a.tsx', 'a.py', 'a.css', 'a.html', 'a.sh', 'a.yml', 'a.yaml', 'scripts/ganchos/pre-push',
  'code-health-rules.json', 'x/code-health-rules.json', '.codescene/a'], true);
todos('sem-codescene-no-repositorio', ['a.json', 'x/scripts/ganchos/pre-push', 'code-health-rules.jsonx'], false);

todos('sem-comentario-novo', ['a.js', 'a.mjs', 'a.cjs', 'a.jsx', 'a.ts', 'a.tsx', 'a.py', 'a.css', 'a.html', 'a.sh'], true);
const comentarios = (arquivo, fonte) => regra['sem-comentario'].linhasDeComentario(arquivo, fonte).length;
confere(comentarios('e2e/tests/a.spec.js', '// um comentário comum\n'), 1, 'num teste, só a marca conhecida passa');
confere(comentarios('e2e/fakes/a.js', '// um comentário comum\n'), 1, 'num fake, só a marca conhecida passa');
confere(comentarios('e2e/fakes/a.js', '// @estado-guardado\n'), 0, 'a marca do fake passa');
confere(comentarios('e2e/fakes/a.jsx', '// @estado-guardado\n'), 1, 'a marca do fake só vale em .js');

for (const [abre, fecha] of [['"""', '"""'], ["'''", "'''"], ['"', '"'], ["'", "'"], ['r"""', '"""'], ["u'''", "'''"]]) {
  confere(achados('sem-comentario', 'a.py', linhas('def f():', `    ${abre} Faz x. ${fecha}`, '    return 1')).map(a => a.detalhe), ['comentário: “Faz x.”'], `docstring ${abre}`);
}
confere(achados('sem-comentario', 'a.py', linhas('def f():', '    """Diz "sim" e r"nao" no meio', '    dos textos."""', '    return 1')).map(a => a.detalhe),
  ['comentário: “Diz "sim" e r"nao" no meio”', 'comentário: “dos textos.”'], 'as aspas do meio ficam');
confere(numeros('sem-comentario', 'a.py', linhas('def f():', '    """Faz x."""', '    return 1', '# depois')), [2, 4], 'docstring e comentário na ordem das linhas');

confere(quantos('relogio-fora-da-fixture', 'e2e/tests/a.spec.js', 'await meuclock.install();\n'), 0, 'um nome que só termina em `clock`');
confere(quantos('relogio-fora-da-fixture', 'e2e/tests/a.spec.js', 'const {clock} = page;\n'), 1, 'desestruturado sem espaço');
confere(quantos('relogio-fora-da-fixture', 'e2e/tests/a.spec.js', 'const { clock }= page;\n'), 1, 'desestruturado sem espaço antes do =');
confere(quantos('relogio-fora-da-fixture', 'e2e/tests/a.spec.js', 'await page?.clock.install();\n'), 1, 'o acesso opcional conta uma vez só');

todos('e2e-estado-final', ['e2e/tests/a.spec.json'], false);
const semConferir = ajudante => linhas(ajudante, "test('x', async ({ page }) => {", '  await agir(page);', '});');
for (const ajudante of ["let agir = async page => { await page.click('a'); };", "const agir=async page => { await page.click('a'); };", "const agir = page => page.click('a');"]) {
  confere(quantos('e2e-estado-final', 'e2e/tests/a.spec.js', semConferir(ajudante)), 1, `a ação escondida no ajudante: ${ajudante}`);
}

todos('limite-de-linhas', ['a.js', 'a.mjs', 'a.cjs', 'a.jsx', 'a.ts', 'a.tsx', 'a.py', 'a.html', 'a.css', 'a.sh', 'a.bash'], true);
todos('saude-do-codigo', ['lib/a.min.js.d/b.js'], true);

const PY = 'lib/a.py';
const depurou = (arquivo, texto) => {
  const { achadosDaMudanca } = require('./apoio-teste-linhas-novas');
  return achadosDaMudanca(regra['sem-depuracao-nova'], { depois: { [arquivo]: `${texto}\n` }, arquivo }).length;
};
confere(depurou(PY, "print('somewhere')"), 0, '`here` dentro de outra palavra não é print de depuração');
confere(depurou(PY, "print('here')"), 1, 'print de depuração');
confere(depurou('lib/a.js', j('const s = "o \\"debug', 'ger\\" fica no texto";')), 0, 'aspas duplas escapadas');
confere(depurou('lib/a.js', j('const s = `o \\`debug', 'ger\\` fica no texto`;')), 0, 'crase escapada');

const temSegredo = texto => segredoNaLinha(texto) !== null;
confere(temSegredo(j('tok', 'en = "', 'sample', 'ABCxyz987!#', '"')), false, 'um valor que se diz amostra');
confere(temSegredo(j('tok', 'en = "', '9f8e7d6c'.repeat(4), '"')), true, '32 dígitos hexadecimais, mesmo com só duas classes');
confere(temSegredo(j('tok', 'en = "', 'aB3!'.repeat(3), 'cD5#', '"')), true, 'oito caracteres diferentes já bastam');
confere(temSegredo(j('tok', 'en = "', 'aB3!'.repeat(3), 'cD5c', '"')), false, 'sete caracteres diferentes não bastam');

console.log(`test_mutantes_padroes: ${total} provas ok`);
