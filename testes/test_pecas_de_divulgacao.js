'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { FichaRecusada, fazerPecas, fazerTudo, velhos } = require('../divulgacao/pecas/gerar');
const { fazerIndice } = require('../divulgacao/pecas/modelos/indice');
const { letrasNoX, segundosDeFala } = require('../divulgacao/pecas/medidas');

const PASTA = path.join(__dirname, '../divulgacao/pecas');
const lerJson = nome => JSON.parse(fs.readFileSync(path.join(PASTA, nome), 'utf8'));
const produto = lerJson('produto.json');

function legendaCom(mudar) {
  const ficha = lerJson('fichas/legenda.json');
  mudar(ficha);
  return () => fazerPecas(ficha, produto);
}

const recusa = (mudar, motivo) => assert.throws(legendaCom(mudar), erro => erro instanceof FichaRecusada && motivo.test(erro.message));

test('as fichas do repositório têm prova e as peças prontas estão em dia', () => {
  const { conjuntos, arquivos } = fazerTudo();
  assert.ok(conjuntos.length >= 3);
  assert.deepEqual(velhos(arquivos), []);
});

test('promessa sem prova é recusada', () => {
  recusa(ficha => { ficha.solucao.prova = []; }, /promessa sem prova em "solucao"/);
  recusa(ficha => { delete ficha.passos[1].prova; }, /promessa sem prova em "passos\[2\]"/);
  recusa(ficha => { ficha.precisa.prova.push('inventada'); }, /cita a prova "inventada"/);
});

test('prova que saiu do código, que não existe ou que é documento é recusada', () => {
  recusa(ficha => { ficha.provas.aviso.trecho = 'Frase guardada para sempre'; }, /"aviso" não está mais em lib\/voz\/catalogo\.js/);
  recusa(ficha => { ficha.provas.aviso.arquivo = 'lib/nao-existe.js'; }, /arquivo que não existe/);
  recusa(ficha => { ficha.provas.aviso.arquivo = '../fora.js'; }, /arquivo que não existe/);
  recusa(ficha => { ficha.provas.aviso = { arquivo: 'README.md', trecho: 'O PerpetualMiner é uma extensão' }; }, /não é código do produto/);
  recusa(ficha => { ficha.provas.aviso.trecho = 'const'; }, /curto demais/);
});

test('número sem fonte, exagero e dor que promete são recusados', () => {
  recusa(ficha => { ficha.resultado.texto = 'Aprenda 300 frases por mês.'; }, /diz 300/);
  recusa(ficha => { ficha.dor.texto = 'Você perde 3 horas por semana.'; }, /número sem fonte/);
  recusa(ficha => { ficha.solucao.texto = 'Fique fluente vendo série.'; }, /promessa exagerada/);
  recusa(ficha => { ficha.convite = 'A extensão faz tudo por você.'; }, /isso pede prova/);
});

test('peça fora do tamanho é recusada', () => {
  recusa(ficha => { ficha.solucao.texto = 'frase '.repeat(60); }, /o post tem \d+ letras; o limite é 280/);
  recusa(ficha => { ficha.dor.gancho = 'Você também pausou a série de novo?'; }, /o gancho dura 3 segundos; o limite é 2/);
  recusa(ficha => { ficha.dor.fala = 'fala '.repeat(60); }, /o Short dura [\d.]+ segundos; o limite é 40/);
});

test('o post conta letras como o X e a fala conta 2,5 palavras por segundo', () => {
  assert.equal(letrasNoX('Olá, você'), 9);
  assert.equal(letrasNoX('veja https://perpetualminer.com/uma/pagina/bem/comprida'), 28);
  assert.equal(letrasNoX('oi 🙂'), 5);
  assert.equal(segundosDeFala('Pausou a série de novo?'), 2);
  assert.equal(segundosDeFala('Você pausou a série de novo?'), 2.5);
});

test('o texto da ficha entra na página como texto, e a página não busca nada na rede', () => {
  const { pagina } = legendaCom(ficha => { ficha.dor.texto = 'Um <script>ataque</script> aqui.'; })();
  assert.ok(pagina.includes('&lt;script&gt;ataque'));
  assert.doesNotMatch(pagina, /<script|\ssrc=|<link|@import|url\(/);
});

test('as peças levam à extensão da loja, e nenhuma ensina a instalar por pasta', () => {
  const { conjuntos } = fazerTudo();
  assert.ok(produto.provas.loja.trecho.includes(`'${path.basename(produto.endereco)}'`));
  for (const { post, short, pagina } of conjuntos) {
    assert.ok(post.texto.endsWith(produto.endereco));
    assert.match(short.cenas.at(-1).fala, /Procure PerpetualMiner na Chrome Web Store\.$/);
    assert.deepEqual(new Set(pagina.match(/href="[^"]*"/g)), new Set([`href="${produto.endereco}"`]));
    assert.doesNotMatch([post.texto, short.texto, pagina].join('\n'), /github|modo do desenvolvedor|sem compactação/i);
  }
});

test('no índice, cada peça tem um botão, e a página única leva as páginas dentro', () => {
  const { conjuntos, arquivos } = fazerTudo();
  const unica = fazerIndice(conjuntos, produto, path.join(__dirname, '..'), { embutir: true });
  for (const indice of [arquivos['index.html'], unica]) {
    const cartazes = indice.split('<article').slice(1);
    assert.equal(cartazes.length, conjuntos.length * 3);
    for (const cartaz of cartazes) assert.equal(cartaz.match(/<button|class="botao" href/g).length, 1);
  }
  assert.doesNotMatch(unica, /<iframe src=/);
});
