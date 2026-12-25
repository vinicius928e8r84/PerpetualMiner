'use strict';

const { LIMITES } = require('../medidas');
const { segundos } = require('./short');
const { escapar, coresDaMarca, MARCA } = require('./html');

const ESTILO = `*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--text);font:15px/1.55 var(--fonte-ui);padding:28px 24px 48px}
.folha{max-width:1318px;margin:0 auto}
.marca{width:15px;height:24px;flex:none}.corte{fill:var(--bg)}
h1{font-size:26px;display:flex;gap:12px;align-items:center;letter-spacing:-.01em}
.folha>p{color:var(--muted);margin-top:8px;max-width:70ch}
.funcao{margin-top:44px}.funcao>h2{font-size:21px;margin-bottom:14px}
.tres{display:grid;gap:20px}
article{background:var(--surface);border:1px solid var(--border);border-radius:var(--raio-card);display:flex;flex-direction:column;overflow:hidden;min-width:0}
.topo{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid var(--border)}
h3{font-size:15px}.medida{font:600 12.5px var(--fonte-mono);color:var(--success)}
.corpo{height:560px;overflow:auto}.texto{padding:18px 16px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px}
.cena{padding:12px 16px;border-bottom:1px solid var(--border)}.cena small{font:600 12.5px var(--fonte-mono);color:var(--accent-text)}
.cena .diz{font-size:16px;font-weight:600;margin:3px 0}.cena .tela{color:var(--muted);font-size:14px}
iframe{border:0;width:100%;height:100%;display:block}
.pe{border-top:1px solid var(--border);padding:12px 16px;display:flex;gap:14px;align-items:center;margin-top:auto}
button,.pe a{font:600 14px var(--fonte-ui);border-radius:var(--raio-pilula);padding:8px 16px;cursor:pointer;text-decoration:none}
button{background:var(--accent);color:var(--accent-ink);border:0}.pe a{color:var(--text);border:1px solid var(--border-strong)}
:focus-visible{outline:3px solid var(--text);outline-offset:2px}
details{margin-top:12px;color:var(--muted);font-size:14px}summary{cursor:pointer}details li{margin:4px 0 4px 20px;overflow-wrap:anywhere}code{font:13px var(--fonte-mono);color:var(--text)}
@media(min-width:1000px){.tres{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:999px){body{padding:22px 16px 40px}.corpo{height:auto}.pagina .corpo{height:620px}}`;

const COPIAR = `document.addEventListener('click', async evento => {
  const botao = evento.target.closest('button');
  if (!botao) return;
  const texto = document.getElementById(botao.dataset.copia);
  const antes = botao.textContent;
  try {
    await navigator.clipboard.writeText(texto.textContent);
    botao.textContent = 'Copiado';
  } catch {
    getSelection().selectAllChildren(texto);
    botao.textContent = 'Selecionado: use Ctrl+C';
  }
  setTimeout(() => { botao.textContent = antes; }, 2000);
});`;

const cenaEmHtml = cena => `<div class="cena"><small>${segundos(cena.de)} a ${segundos(cena.ate)} s · ${escapar(cena.nome)}</small><p class="diz">${escapar(cena.fala)}</p><p class="tela">${escapar(cena.tela)}</p></div>`;

function cartaz({ tipo, titulo, medida, corpo, pe }) {
  return `<article class="${tipo}"><div class="topo"><h3>${titulo}</h3><span class="medida">${medida}</span></div>${corpo}<div class="pe">${pe}</div></article>`;
}

function provasEmHtml(provas) {
  const linhas = Object.values(provas).map(({ arquivo, trecho }) => `<li>${escapar(arquivo)}: <code>${escapar(trecho)}</code></li>`);
  return `<details><summary>Onde o código prova o que está escrito</summary><ul>${linhas.join('')}</ul></details>`;
}

function funcaoEmHtml({ ficha, post, short, pagina }) {
  const { slug } = ficha;
  return `<section class="funcao"><h2>${escapar(ficha.nome)}</h2><div class="tres">
${cartaz({
    tipo: 'post',
    titulo: 'Post para o X',
    medida: `${post.letras} de ${LIMITES.letrasDoPost} letras`,
    corpo: `<div class="corpo"><p class="texto" id="post-${slug}">${escapar(post.texto)}</p></div>`,
    pe: `<button type="button" data-copia="post-${slug}">Copiar o post</button><a href="${slug}/post.txt">Abrir</a>`,
  })}
${cartaz({
    tipo: 'short',
    titulo: 'Roteiro do Short',
    medida: `${segundos(short.segundos)} de ${LIMITES.segundosDoShort} s`,
    corpo: `<div class="corpo" id="short-${slug}">${short.cenas.map(cenaEmHtml).join('')}</div>`,
    pe: `<a href="${slug}/short.md">Abrir o roteiro</a>`,
  })}
${cartaz({
    tipo: 'pagina',
    titulo: 'Página curta',
    medida: `${Math.ceil(Buffer.byteLength(pagina) / 1000)} de ${LIMITES.bytesDaPagina / 1000} KB`,
    corpo: `<div class="corpo"><iframe src="${slug}/pagina.html" title="Página: ${escapar(ficha.nome)}" loading="lazy"></iframe></div>`,
    pe: `<a href="${slug}/pagina.html">Abrir a página</a>`,
  })}
</div>${provasEmHtml(ficha.provas)}</section>`;
}

function fazerIndice(conjuntos, produto, raiz) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Peças de divulgação · ${escapar(produto.nome)}</title>
<style>${coresDaMarca(raiz)}
${ESTILO}</style>
</head>
<body>
<div class="folha">
<h1>${MARCA}Peças de divulgação</h1>
<p>Cada função tem um post, um roteiro e uma página. Nada aqui foi publicado: copie, leia em voz alta e poste quando quiser.</p>
${conjuntos.map(funcaoEmHtml).join('\n')}
</div>
<script>${COPIAR}</script>
</body>
</html>
`;
}

module.exports = { fazerIndice };
