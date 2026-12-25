import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { comEnfase, escapar, perguntas, secao, semEnfase } from './blocos.mjs';

export const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ = path.resolve(AQUI, '../..');
const ler = (...partes) => fs.readFileSync(path.join(...partes), 'utf8');

export const site = JSON.parse(ler(AQUI, 'site.json'));

const TEXTOS = {
  'pt-BR': { sobre: 'Sobre', privacidade: 'Privacidade', politica: 'Política de privacidade', codigo: 'Código', leia: 'Leia também', outro: 'Português' },
  en: { sobre: 'About', privacidade: 'Privacy', politica: 'Privacy policy', codigo: 'Source code', leia: 'Read next', outro: 'English' },
};

export function lerFichas(pasta = path.join(AQUI, 'fichas')) {
  return fs.readdirSync(pasta).filter(nome => nome.endsWith('.json')).sort()
    .map(nome => ({ ...JSON.parse(ler(pasta, nome)), slug: nome.replace(/\.json$/, '') }));
}

const enderecoDe = slug => `${site.endereco}${slug}.html`;

function estiloDaPagina() {
  const tokens = new Map([...ler(RAIZ, 'veio/tokens.css').split('[data-tema="claro"]')[0]
    .matchAll(/(--veio-[\w-]+):\s*([^;]+);/g)].map(([, nome, valor]) => [nome, valor]));
  const estilo = ler(AQUI, 'estilo.css');
  const usados = [...new Set(estilo.match(/--veio-[\w-]+/g))].sort();
  const semValor = usados.filter(nome => !tokens.has(nome));
  if (semValor.length) throw new Error(`veio/tokens.css não tem ${semValor.join(', ')}`);
  const compacto = estilo.replace(/\s*\n\s*/g, ' ').trim();
  return `:root{color-scheme:dark;${usados.map(nome => `${nome}:${tokens.get(nome)}`).join(';')}}\n${compacto}`;
}

export function dadosEstruturados(ficha) {
  const url = enderecoDe(ficha.slug);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage', '@id': url, url, name: ficha.titulo, description: ficha.descricao, inLanguage: ficha.idioma,
        about: { '@id': `${site.inicio}#app` },
      },
      {
        '@type': 'SoftwareApplication', '@id': `${site.inicio}#app`, name: 'PerpetualMiner', url: site.inicio,
        applicationCategory: 'EducationalApplication', operatingSystem: 'Google Chrome', isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
      },
      {
        '@type': 'FAQPage', '@id': `${url}#faq`, inLanguage: ficha.idioma,
        mainEntity: ficha.perguntas.itens.map(({ pergunta, resposta }) => ({
          '@type': 'Question', name: pergunta, acceptedAnswer: { '@type': 'Answer', text: semEnfase(resposta) },
        })),
      },
    ],
  };
}

function traducoes(ficha, fichas) {
  if (!ficha.traducao) return [];
  const outra = fichas.find(({ slug }) => slug === ficha.traducao);
  if (!outra) throw new Error(`${ficha.slug}: a tradução ${ficha.traducao} não existe`);
  return [ficha, outra];
}

function cabeca(ficha, fichas, icone) {
  const url = enderecoDe(ficha.slug);
  const alternativas = traducoes(ficha, fichas).map(({ idioma, slug }) => `<link rel="alternate" hreflang="${idioma}" href="${enderecoDe(slug)}">`);
  return [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapar(ficha.titulo)}</title>`,
    `<meta name="description" content="${escapar(ficha.descricao)}">`,
    `<link rel="canonical" href="${url}">`,
    ...alternativas,
    '<meta property="og:type" content="article">',
    `<meta property="og:title" content="${escapar(ficha.titulo)}">`,
    `<meta property="og:description" content="${escapar(ficha.descricao)}">`,
    `<meta property="og:url" content="${url}">`,
    `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icone)}">`,
    `<style>${estiloDaPagina()}</style>`,
    `<script type="application/ld+json">${JSON.stringify(dadosEstruturados(ficha)).replaceAll('<', '\\u003c')}</script>`,
  ].join('\n');
}

function topo(ficha, fichas, icone) {
  const textos = TEXTOS[ficha.idioma];
  const outra = traducoes(ficha, fichas)[1];
  const troca = outra ? `<a href="${outra.slug}.html" hreflang="${outra.idioma}" lang="${outra.idioma}">${TEXTOS[outra.idioma].outro}</a>` : '';
  return `<header class="topo">
<a class="marca" href="${site.inicio}">${icone.replace('<svg', '<svg width="40" height="40" aria-hidden="true"')}<span>Perpetual<b>Miner</b></span></a>
<nav><a href="${site.inicio}">${textos.sobre}</a><a href="${site.privacidade}">${textos.privacidade}</a>${troca}</nav>
</header>`;
}

function leiaTambem(ficha, fichas) {
  const vizinhas = (ficha.leia || []).map(slug => fichas.find(outra => outra.slug === slug));
  if (!vizinhas.length) return '';
  return `<section>\n<h2>${TEXTOS[ficha.idioma].leia}</h2>\n<ul>${vizinhas.map(({ slug, h1 }) => `<li><a href="${slug}.html">${escapar(h1)}</a></li>`).join('')}</ul>\n</section>`;
}

export function montarPagina(ficha, fichas) {
  const icone = ler(RAIZ, 'veio/icones/icone.svg').replace(/<!--[^]*?-->/g, '').replace(/\s*\n\s*/g, '');
  const textos = TEXTOS[ficha.idioma];
  return `<!DOCTYPE html>
<html lang="${ficha.idioma}">
<head>
${cabeca(ficha, fichas, icone)}
</head>
<body>
${topo(ficha, fichas, icone)}
<main>
<h1>${escapar(ficha.h1)}</h1>
<p class="resposta">${comEnfase(ficha.resposta)}</p>
<a class="botao" href="${site.botao.destino}">${site.botao[ficha.idioma]}</a>
<p class="nota">${comEnfase(ficha.notaDoBotao)}</p>
${ficha.secoes.map(secao).join('\n')}
${perguntas(ficha.perguntas)}
${leiaTambem(ficha, fichas)}
</main>
<footer class="rodape"><p>PerpetualMiner · <a href="${site.privacidade}">${textos.politica}</a> · <a href="${site.codigo}">${textos.codigo}</a></p></footer>
</body>
</html>
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const fichas = lerFichas();
  fs.mkdirSync(path.join(AQUI, 'paginas'), { recursive: true });
  for (const ficha of fichas) {
    fs.writeFileSync(path.join(AQUI, 'paginas', `${ficha.slug}.html`), montarPagina(ficha, fichas));
    process.stdout.write(`divulgacao/busca/paginas/${ficha.slug}.html\n`);
  }
}
