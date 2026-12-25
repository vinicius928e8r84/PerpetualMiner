import fs from 'node:fs';
import path from 'node:path';
import { escapar, semEnfase } from './blocos.mjs';
import { AQUI, RAIZ, lerFichas, montarPagina } from './gerar.mjs';

const TITULO = [30, 60];
const DESCRICAO = [110, 155];
const TETO_DE_BYTES = 20000;
const TETO_DE_REPETICAO = 0.15;
const PALAVRAS_POR_TRECHO = 5;
const TIPOS_ESPERADOS = ['WebPage', 'SoftwareApplication', 'FAQPage'];

const contar = (html, padrao) => (html.match(padrao) || []).length;
const fora = (texto, [minimo, maximo]) => texto.length < minimo || texto.length > maximo;
const achado = (falhou, mensagem) => (falhou ? [mensagem] : []);

const tamanhos = ({ ficha, html }) => [
  ...achado(fora(ficha.titulo, TITULO), `o título tem ${ficha.titulo.length} letras; use de ${TITULO.join(' a ')}`),
  ...achado(fora(ficha.descricao, DESCRICAO), `a descrição tem ${ficha.descricao.length} letras; use de ${DESCRICAO.join(' a ')}`),
  ...achado(Buffer.byteLength(html) >= TETO_DE_BYTES, `a página tem ${Buffer.byteLength(html)} bytes; o teto é ${TETO_DE_BYTES}`),
];

const estrutura = ({ ficha, html }) => {
  const tipos = ficha.secoes.flatMap(({ partes }) => partes.map(({ tipo }) => tipo));
  return [
    ...achado(contar(html, /<h1[ >]/g) !== 1, 'a página precisa de um h1 só'),
    ...achado(contar(html, /class="botao"|<button/g) !== 1, 'a página precisa de um botão só'),
    ...achado(!tipos.includes('passos'), 'falta o passo a passo'),
    ...achado(!tipos.includes('limites'), 'falta dizer o que o app não faz'),
    ...achado(ficha.perguntas.itens.length < 3, 'faltam perguntas frequentes'),
  ];
};

const semRede = ({ html }) => achado(
  /\ssrc=|rel="stylesheet"|@import|url\(/i.test(html), 'a página pede um arquivo de fora');

function dadosEstruturados({ ficha, html }) {
  const [, json] = html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/) || [];
  if (!json) return ['faltam os dados estruturados'];
  let grafo;
  try {
    grafo = JSON.parse(json)['@graph'];
  } catch (erro) {
    return [`os dados estruturados não são JSON: ${erro.message}`];
  }
  const doTipo = tipo => grafo.find(item => item['@type'] === tipo);
  const faltam = TIPOS_ESPERADOS.filter(tipo => !doTipo(tipo));
  if (faltam.length) return [`faltam nos dados estruturados: ${faltam.join(', ')}`];
  const naTela = ficha.perguntas.itens.map(({ pergunta, resposta }) => [pergunta, semEnfase(resposta)]);
  const nosDados = doTipo('FAQPage').mainEntity.map(({ name, acceptedAnswer }) => [name, acceptedAnswer.text]);
  return [
    ...achado(JSON.stringify(naTela) !== JSON.stringify(nosDados), 'as perguntas dos dados estruturados não são as da tela'),
    ...achado(naTela.some(([pergunta]) => !html.includes(`<summary>${escapar(pergunta)}</summary>`)), 'uma pergunta não aparece na tela'),
  ];
}

const provas = ({ ficha }) => ficha.provas.flatMap(({ afirma, arquivo, trecho }) => {
  const caminho = path.join(RAIZ, arquivo);
  const prova = trecho && fs.existsSync(caminho) && fs.readFileSync(caminho, 'utf8').includes(trecho);
  return achado(!prova, `“${afirma}” perdeu a prova: ${arquivo} não tem mais “${trecho}”`);
});

const ligacoes = ({ html }) => [...html.matchAll(/href="([\w-]+\.html)"/g)]
  .filter(([, destino]) => !fs.existsSync(path.join(AQUI, 'paginas', destino)))
  .map(([, destino]) => `o link ${destino} não abre`);

const emDia = ({ ficha, html }) => {
  const arquivo = path.join(AQUI, 'paginas', `${ficha.slug}.html`);
  return achado(!fs.existsSync(arquivo) || fs.readFileSync(arquivo, 'utf8') !== html, 'a página não é a da ficha: rode node divulgacao/busca/gerar.mjs');
};

const CONFERENCIAS = [tamanhos, estrutura, semRede, dadosEstruturados, provas, ligacoes, emDia];

function trechos({ html }) {
  const corpo = html.slice(html.indexOf('<main>'), html.indexOf('</main>'));
  const palavras = corpo.replace(/<[^>]+>/g, ' ').toLowerCase().match(/[\p{L}\p{N}]+/gu);
  return new Set(palavras.slice(PALAVRAS_POR_TRECHO - 1).map((_, i) => palavras.slice(i, i + PALAVRAS_POR_TRECHO).join(' ')));
}

function repeticao(uma, outra) {
  const [menor, maior] = [trechos(uma), trechos(outra)].sort((a, b) => a.size - b.size);
  return [...menor].filter(trecho => maior.has(trecho)).length / menor.size;
}

const fichas = lerFichas();
const paginas = fichas.map(ficha => ({ ficha, html: montarPagina(ficha, fichas) }));
const erros = paginas.flatMap(pagina => CONFERENCIAS.flatMap(conferir => conferir(pagina)).map(erro => `${pagina.ficha.slug}: ${erro}`));

paginas.forEach((uma, i) => paginas.slice(i + 1).forEach(outra => {
  const parte = repeticao(uma, outra);
  const par = `${uma.ficha.slug} e ${outra.ficha.slug}`;
  process.stdout.write(`${par}: ${(parte * 100).toFixed(1)}% de texto repetido\n`);
  if (parte > TETO_DE_REPETICAO) erros.push(`${par}: páginas parecidas demais; o teto é ${TETO_DE_REPETICAO * 100}%`);
}));

erros.forEach(erro => console.error(`FALHA ${erro}`));
process.stdout.write(erros.length ? `${erros.length} falha(s)\n` : `${paginas.length} páginas conferidas, sem falha\n`);
process.exitCode = erros.length ? 1 : 0;
