'use strict';

const { escapar, coresDaMarca, MARCA } = require('./html');
const { desenhar } = require('./visual');

const ESTILO = `*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--text);font:17px/1.6 var(--fonte-ui)}
.folha{max-width:1120px;margin:0 auto;padding:0 24px}
header{padding:22px 0}.nome{display:inline-flex;align-items:center;gap:10px;font-weight:700;color:var(--text);text-decoration:none}
.marca{width:17px;height:27px}.corte{fill:var(--bg)}
.abre{display:grid;gap:36px;padding:28px 0 56px}
h1{font-size:clamp(32px,4.4vw,52px);line-height:1.12;letter-spacing:-.02em;text-wrap:balance}
.dor{color:var(--muted);margin:20px 0 28px;max-width:56ch;font-size:18px}
.botao{display:inline-block;background:var(--accent);color:var(--accent-ink);font-weight:700;text-decoration:none;padding:13px 24px;border-radius:var(--raio-pilula)}
.botao:hover{filter:brightness(1.08)}a:focus-visible{outline:3px solid var(--text);outline-offset:3px}
h2{font-size:26px;line-height:1.25;letter-spacing:-.01em;margin-bottom:22px}
.passos{border-top:1px solid var(--border);padding:44px 0}
ol{list-style:none;display:grid;gap:26px}ol li{display:grid;grid-template:auto 1fr/22px 1fr;gap:4px 12px}
ol b{font:600 20px/1.5 var(--fonte-mono);color:var(--accent-text);grid-row:span 2}h3{font-size:19px}ol p,.saber p{color:var(--muted)}
.fim{font-size:20px;margin-top:34px;max-width:60ch}
.saber{border-top:1px solid var(--border);padding:44px 0;display:grid;gap:28px}.saber h2{font-size:19px;margin-bottom:8px}
.chama{background:var(--surface);border-radius:var(--raio-painel);padding:36px 28px;margin-bottom:40px;display:grid;gap:20px;justify-items:start}.chama h2{margin:0}
footer{color:var(--muted);font-size:14px;padding-bottom:32px}
@media(min-width:860px){.abre{grid-template-columns:1.05fr .95fr;gap:64px;align-items:center;padding:44px 0 76px}ol{grid-template-columns:repeat(3,1fr);gap:40px}.saber{grid-template-columns:1fr 1fr;gap:56px}.chama{grid-template-columns:1fr auto;align-items:center;padding:40px 44px}}`;

const passoEmHtml = (passo, i) => `<li><b>${i + 1}</b><h3>${escapar(passo.curto)}</h3><p>${escapar(passo.texto)}</p></li>`;

function fazerPagina(ficha, produto, raiz) {
  const desenho = desenhar(ficha.visual);
  const { solucao, dor, passos, resultado, precisa, cuidado, convite } = ficha;
  const ir = `<a class="botao" href="${escapar(produto.endereco)}">Ver como instalar</a>`;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapar(solucao.titulo)} · ${escapar(produto.nome)}</title>
<meta name="description" content="${escapar(solucao.texto)}">
<style>${coresDaMarca(raiz)}
${ESTILO}
${desenho.css}</style>
</head>
<body>
<div class="folha">
<header><a class="nome" href="${escapar(produto.endereco)}">${MARCA}${escapar(produto.nome)}</a></header>
<main>
<section class="abre">
<div><h1>${escapar(solucao.titulo)}</h1><p class="dor">${escapar(dor.texto)}</p>${ir}</div>
<div>${desenho.html}</div>
</section>
<section class="passos">
<h2>Como funciona</h2>
<ol>${passos.map(passoEmHtml).join('\n')}</ol>
<p class="fim">${escapar(resultado.texto)}</p>
</section>
<section class="saber">
<div><h2>Do que você precisa</h2><p>${escapar(precisa.texto)}</p></div>
<div><h2>Bom saber</h2><p>${escapar(cuidado.texto)}</p></div>
</section>
<section class="chama"><h2>${escapar(convite)}</h2>${ir}</section>
</main>
<footer>${escapar(produto.assinatura.texto)}</footer>
</div>
</body>
</html>
`;
}

module.exports = { fazerPagina };
