'use strict';

const assert = require('assert');
const { carregar, propriedade, semTravar, LINHAS_DE_100_MIL_LETRAS } = require('./apoio-do-texto-gerado.js');

const { TxtDeFrases, Mineracao } = carregar(['lib/idioma.js', 'lib/mineracao.js', 'lib/txt-de-frases.js']);

const plano = valor => JSON.parse(JSON.stringify(valor));
const juntar = texto => texto.replace(/\s+/g, ' ').trim();

const defeitoDivideSemPalavraMarcada = texto => /^:( |$)| :( |$)/.test(texto);
const defeitoDoContextoNoTexto = texto => texto.includes('[Contexto:');
const defeitoDaQuebraNoContexto = campo => /[\n\r\u2028\u2029]/.test(campo);
const defeitoDoCampoQueSomeNaVolta = campo => /^(desconhecido|null|undefined)$/i.test(campo.trim());
const campoQueVolta = campo => !defeitoDaQuebraNoContexto(campo) && !defeitoDoCampoQueSomeNaVolta(campo);
const tituloQueVolta = titulo => campoQueVolta(titulo) && !/(^|\s)-$/.test(titulo.trim());
const detalheQueVolta = detalhe => campoQueVolta(detalhe) && !/(^|\s)-(\s|$)/.test(detalhe.trim());

const ateServir = (fazer, serve, reserva) => {
  for (let tentativa = 0; tentativa < 8; tentativa++) {
    const valor = fazer();
    if (serve(valor)) return valor;
  }
  return reserva;
};

const tituloNaVolta = titulo => titulo.trim().split(' - ').map(parte => parte.trim()).join(' - ');

function sortearMarcas(g, texto) {
  const palavras = Mineracao.tokenizar(texto).map((token, indice) => ({ ...token, indice })).filter(token => token.isWord);
  if (palavras.length === 0 || g.chance(0.4)) return [];
  const marcadas = [];
  for (let grupo = 0; grupo <= g.inteiro(3); grupo++) {
    const escolhidas = palavras.filter(() => g.chance(0.3));
    if (escolhidas.length === 0) escolhidas.push(g.um(palavras));
    if (grupo > 0) marcadas.push('|');
    marcadas.push(...escolhidas.map(token => `${token.clean}@${token.indice}`));
  }
  return marcadas;
}

const semPosicao = palavras => palavras.map(item => item.replace(/@\d+$/, ''));

function conferirAsPalavras(lida) {
  const tokens = Mineracao.tokenizar(lida.texto);
  for (const item of lida.palavras.filter(palavra => palavra !== '|')) {
    const [, palavra, indice] = item.match(/^(.*)@(\d+)$/s);
    assert.strictEqual(tokens[indice]?.clean, palavra, `${item} não aponta para a palavra no texto`);
  }
}

function idaEVolta(g, anotar) {
  const texto = anotar(ateServir(() => g.texto(), t => juntar(t) && !defeitoDoContextoNoTexto(juntar(t)), 'a'));
  const marcadas = anotar(sortearMarcas(g, juntar(texto)));
  if (marcadas.length === 0 && defeitoDivideSemPalavraMarcada(juntar(texto))) return;
  const contexto = anotar({
    fonte: g.um(['web', 'netflix', 'youtube', 'pdf', 'manual', 'foto', 'importado']),
    titulo: ateServir(() => g.texto(8), tituloQueVolta, 'S - 1'),
    detalhe: ateServir(() => g.texto(5), detalheQueVolta, ''),
  });
  const lida = plano(TxtDeFrases.ler(TxtDeFrases.escreverParaOAnki({ texto, contexto }, marcadas)));
  assert.ok(lida, 'a linha exportada não voltou');
  assert.strictEqual(lida.texto, juntar(texto));
  assert.deepStrictEqual(lida.contexto, { fonte: contexto.fonte, titulo: tituloNaVolta(contexto.titulo), detalhe: contexto.detalhe.trim() });
  assert.deepStrictEqual(semPosicao(lida.palavras), semPosicao(marcadas));
  conferirAsPalavras(lida);
}

function qualquerLinha(g, anotar) {
  const linha = anotar(g.texto());
  const lida = TxtDeFrases.ler(linha);
  if (lida === null) return;
  assert.ok(lida.texto.length > 0 && lida.texto === lida.texto.trim());
  assert.deepStrictEqual(Object.keys(lida.contexto), ['fonte', 'titulo', 'detalhe']);
  assert.ok(lida.contexto.fonte);
  assert.ok(linha.includes(lida.texto), 'o texto lido não está na linha');
  if (lida.palavras) conferirAsPalavras(plano(lida));
}

const temContextoOuComecaEmDoisPontos = resto => defeitoDoContextoNoTexto(resto) || /^:( |$)/.test(resto);
let comSeparadorConferidas = 0;

function linhaSemMarcacaoEntraInteira(g, anotar) {
  const linha = anotar(g.texto());
  const resto = linha.trim();
  if (!resto || temContextoOuComecaEmDoisPontos(resto)) return;
  const lida = TxtDeFrases.ler(linha);
  if (resto.includes(':') && lida.palavras?.length) return;
  assert.strictEqual(lida.texto, resto);
  if (resto.includes(' : ')) comSeparadorConferidas++;
}

function osTokensNaoPerdemTexto(g, anotar) {
  const texto = anotar(g.texto());
  assert.strictEqual(Mineracao.tokenizar(texto).map(token => token.text).join(''), texto);
}

function nadaTravaCom100MilLetras() {
  const contexto = { fonte: 'web', titulo: 't', detalhe: '' };
  for (const [nome, linha] of Object.entries(LINHAS_DE_100_MIL_LETRAS)) {
    semTravar(`ler ${nome}`, () => TxtDeFrases.ler(linha));
    const escrita = semTravar(`escrever ${nome}`, () => TxtDeFrases.escreverParaOAnki({ texto: linha, contexto: { ...contexto, titulo: linha } }, []));
    const lida = semTravar(`ler de volta ${nome}`, () => TxtDeFrases.ler(escrita));
    assert.strictEqual(lida.texto, juntar(linha), nome);
  }
}

const casos = propriedade('ida e volta do TXT não perde texto', 6000, idaEVolta)
  + propriedade('qualquer linha é lida sem erro', 6000, qualquerLinha)
  + propriedade('linha sem marcação entra inteira', 4000, linhaSemMarcacaoEntraInteira)
  + propriedade('os tokens somados são o texto', 4000, osTokensNaoPerdemTexto);
nadaTravaCom100MilLetras();
assert.ok(comSeparadorConferidas >= casos / 200, `só ${comSeparadorConferidas} linhas com " : " conferidas`);

console.log(`ok: ${casos} casos do TXT de Frases e ${Object.keys(LINHAS_DE_100_MIL_LETRAS).length} linhas de 100 mil letras`);
