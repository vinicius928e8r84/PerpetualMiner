'use strict';

const assert = require('assert');
const { carregar, gerador, propriedade, semTravar, LINHAS_DE_100_MIL_LETRAS } = require('./apoio-do-texto-gerado.js');

const { PalavraAutomatica, Mineracao } = carregar([
  'lib/idioma.js', 'lib/mineracao.js', 'lib/palavras-frequentes-en.js', 'lib/palavras-frequentes-ru.js', 'lib/palavras-frequentes.js',
  'lib/palavras-gramaticais.js', 'lib/palavra-em-duvida.js', 'lib/palavra-automatica.js',
]);

const plano = valor => JSON.parse(JSON.stringify(valor));
const STATUS = ['new', 'seen', 'recent', 'mixed', 'mature', '', 'constructor'];
const TIPOS = ['palavra', 'phrasal_verb', 'expressao', 'giria', 'nome'];
const NIVEIS = ['iniciante', 'intermediario', 'avancado', undefined];
const RECUSAS = ['low_quality_text', 'too_long_en', 'sem_vocabulario', 'linha_longa', 'nada_novo', 'nao_e_i_mais_1', 'fora_do_nivel'];

const palavrasDe = texto => Mineracao.tokenizar(texto).filter(token => token.isWord).map(token => token.clean);

function sortearVocabulario(g, texto) {
  const palavras = palavrasDe(texto);
  const conhecidas = palavras.filter(() => g.chance(0.4));
  const termos = g.vezes(3, () => {
    const inicio = g.inteiro(palavras.length + 1);
    return palavras.slice(inicio, inicio + 2 + g.inteiro(3)).join(' ');
  }).filter(Boolean);
  const informacoes = chaves => new Map(chaves.map(chave => [chave, g.chance(0.2) ? undefined : { status: g.um(STATUS) }]));
  return {
    available: g.chance(0.9),
    words: new Set(conhecidas),
    terms: new Set(termos),
    wordInfo: informacoes(conhecidas),
    termInfo: informacoes([...termos, ...palavras.slice(0, 3)]),
  };
}

function conferirAsMarcas(texto, marcadas, maximoDeGrupos) {
  if (marcadas.length === 0) return;
  const tokens = Mineracao.tokenizar(texto);
  const grupos = marcadas.join('\n').split('\n|\n').map(grupo => grupo.split('\n'));
  assert.ok(grupos.length <= maximoDeGrupos, `${grupos.length} grupos`);
  const posicoes = [];
  for (const item of grupos.flat()) {
    const achado = item.match(/^(.+)@(\d+)$/s);
    assert.ok(achado, `marca sem palavra ou posição: ${JSON.stringify(item)}`);
    assert.strictEqual(tokens[achado[2]]?.clean, achado[1], `${item} não aponta para a palavra no texto`);
    posicoes.push(achado[2]);
  }
  assert.strictEqual(new Set(posicoes).size, posicoes.length, 'a mesma palavra marcada duas vezes');
}

function escolherMarcaPalavrasDaLinha(g, anotar) {
  const texto = anotar(g.texto());
  const vocabulario = sortearVocabulario(g, texto);
  for (const lang of ['en', 'ru']) {
    const marcadas = plano(PalavraAutomatica.escolher(texto, lang, vocabulario, { limit: g.inteiro(4), requireVocabulary: g.chance(0.5) }));
    conferirAsMarcas(texto, marcadas, lang === 'ru' ? 3 : PalavraAutomatica.MAXIMO_DE_GRUPOS_EN);
  }
}

function sortearTermosDaIA(g, total) {
  const desfecho = g.inteiro(5);
  if (desfecho === 0) return () => Promise.reject(new Error('caiu'));
  if (desfecho === 1) return () => null;
  if (desfecho === 2) return undefined;
  const posicao = () => (g.chance(0.95) ? g.inteiro(total || 1) : g.um([-1, total, total + 7]));
  const posicoesComoAsDoServidor = () => [...new Set(g.vezes(4, posicao))].sort((a, b) => a - b);
  const termos = g.vezes(5, () => ({ posicoes: posicoesComoAsDoServidor(), tipo: g.um(TIPOS), comum: g.chance(0.5) }));
  return () => Promise.resolve(termos);
}

const pendentes = [];

function avaliarSempreResponde(g, anotar) {
  const texto = anotar(g.texto(g.um([4, 8, 40])));
  const vocabulario = sortearVocabulario(g, texto);
  const nivel = anotar(g.um(NIVEIS));
  const lang = anotar(g.um(['en', 'ru', 'xx']));
  const termos = sortearTermosDaIA(g, palavrasDe(texto).length);
  const conferir = resposta => {
    const { accept, reason, keywords } = plano(resposta);
    if (!accept) return assert.ok(RECUSAS.includes(reason), reason);
    assert.ok(keywords.length > 0, 'aceita sem marcar nada');
    conferirAsMarcas(texto, keywords, 1);
  };
  const entradas = JSON.stringify({ texto, nivel, lang });
  pendentes.push(PalavraAutomatica.avaliar(texto, lang, { vocabulario, nivel, termos }).then(conferir).catch(erro => {
    erro.message = `avaliar ${entradas}\n${erro.message}`;
    throw erro;
  }));
}

function asNormalizacoesSaoEstaveis(g, anotar) {
  const texto = anotar(g.texto());
  const chave = PalavraAutomatica.chaveDoTermo(texto);
  assert.strictEqual(PalavraAutomatica.chaveDoTermo(chave), chave);
  const normal = PalavraAutomatica.normalizarTexto(texto);
  assert.strictEqual(PalavraAutomatica.normalizarTexto(normal), normal);
  assert.strictEqual(normal.replace(/ /g, ''), texto.replace(/\s/g, ''));
}

async function nadaTravaCom100MilLetras() {
  const vocabulario = { available: true, words: new Set(), terms: new Set(), wordInfo: new Map(), termInfo: new Map() };
  for (const [nome, linha] of Object.entries(LINHAS_DE_100_MIL_LETRAS)) {
    for (const lang of ['palavras', 'barras'].includes(nome) ? ['en'] : ['en', 'ru']) {
      semTravar(`escolher ${lang} ${nome}`, () => PalavraAutomatica.escolher(linha, lang, vocabulario));
      const inicio = performance.now();
      await PalavraAutomatica.avaliar(linha, lang, { vocabulario, nivel: 'intermediario' });
      assert.ok(performance.now() - inicio < 1500, `avaliar ${lang} ${nome} levou mais de 1500 ms`);
    }
  }
  const g = gerador(7);
  const longa = Array.from({ length: 20000 }, () => g.pedaco()).join(' ');
  semTravar('escolher linha gerada', () => PalavraAutomatica.escolher(longa, 'en', sortearVocabulario(g, longa)));
}

(async () => {
  const casos = propriedade('escolher marca palavras da própria linha', 2500, escolherMarcaPalavrasDaLinha)
    + propriedade('avaliar sempre responde', 2500, avaliarSempreResponde)
    + propriedade('as normalizações são estáveis', 3000, asNormalizacoesSaoEstaveis);
  await Promise.all(pendentes);
  await nadaTravaCom100MilLetras();
  console.log(`ok: ${casos} casos da palavra automática e ${Object.keys(LINHAS_DE_100_MIL_LETRAS).length} linhas de 100 mil letras`);
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
