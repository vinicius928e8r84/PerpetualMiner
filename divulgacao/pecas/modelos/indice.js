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
.texto{padding:18px 16px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px}
.cena{padding:12px 16px;border-bottom:1px solid var(--border)}.cena small{font:600 12.5px var(--fonte-mono);color:var(--accent-text)}
.cena .diz{font-size:16px;font-weight:600;margin:3px 0}.cena .tela{color:var(--muted);font-size:14px}
iframe{border:0;width:100%;min-height:640px;flex:1;display:block}
.pe{border-top:1px solid var(--border);padding:14px 16px;display:grid;gap:12px;justify-items:start;font-size:14px;color:var(--muted)}.pe b,.pe span{color:var(--text)}.post{align-self:start}
button,.botao{font:600 14px var(--fonte-ui);border-radius:var(--raio-pilula);padding:8px 16px;cursor:pointer;text-decoration:none}
.botao,button{background:var(--accent);color:var(--accent-ink);border:0}
:focus-visible{outline:3px solid var(--text);outline-offset:2px}
details{margin-top:12px;color:var(--muted);font-size:14px}summary{cursor:pointer}details li{margin:4px 0 4px 20px;overflow-wrap:anywhere}
@media(min-width:1000px){.tres{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:999px){body{padding:22px 16px 40px}}`;

const COPIAR = `document.addEventListener('click', async evento => {
  const botao = evento.target.closest('button');
  if (!botao) return;
  const alvo = document.getElementById(botao.dataset.copia);
  const antes = botao.textContent;
  try {
    await navigator.clipboard.writeText(alvo.innerText);
    botao.textContent = 'Copiado';
  } catch {
    getSelection().selectAllChildren(alvo);
    botao.textContent = 'Selecionado: agora copie';
  }
  setTimeout(() => { botao.textContent = antes; }, 2000);
});`;

function cenaEmHtml({ de, ate, nome, tela, letreiro, fala }) {
  const naTela = letreiro ? `<p class="tela">Letreiro: ${escapar(letreiro)}</p>` : '';
  return `<div class="cena"><small>${segundos(de)} a ${segundos(ate)} s · ${escapar(nome)}</small><p class="diz">Fala: ${escapar(fala)}</p><p class="tela">Na tela: ${escapar(tela)}</p>${naTela}</div>`;
}

function cartaz({ tipo, titulo, medida, corpo, lugar, botao }) {
  return `<article class="${tipo}"><div class="topo"><h3>${titulo}</h3><span class="medida">${medida}</span></div>${corpo}<div class="pe"><p><b>Onde vai:</b> ${lugar}</p>${botao}</div></article>`;
}

function provasEmHtml(provas) {
  const arquivos = [...new Set(Object.values(provas).map(({ arquivo }) => arquivo))];
  const linhas = arquivos.map(arquivo => `<li>${escapar(arquivo)}</li>`);
  return `<details><summary>Onde o código prova o que está escrito</summary><ul>${linhas.join('')}</ul></details>`;
}

const postNoX = texto => `https://x.com/intent/tweet?text=${encodeURIComponent(texto)}`;

function funcaoEmHtml({ ficha, post, short, pagina }, produto, embutir) {
  const { slug } = ficha;
  const endereco = `${produto.site}/${slug}/`;
  const origem = embutir ? `srcdoc="${escapar(pagina)}"` : `src="${slug}/pagina.html"`;
  return `<section class="funcao"><h2>${escapar(ficha.nome)}</h2><div class="tres">
${cartaz({
    tipo: 'post',
    titulo: 'Post para o X',
    medida: `${post.letras} de ${LIMITES.letrasDoPost} letras`,
    corpo: `<p class="texto">${escapar(post.texto)}</p>`,
    lugar: 'no X, no seu perfil. O botão abre o post escrito, e só vai ao ar se você clicar em Postar lá.',
    botao: `<a class="botao" href="${escapar(postNoX(post.texto))}" target="_blank" rel="noopener">Abrir no X</a>`,
  })}
${cartaz({
    tipo: 'short',
    titulo: 'Roteiro do Short',
    medida: `${segundos(short.segundos)} de ${LIMITES.segundosDoShort} s`,
    corpo: `<div id="short-${slug}">${short.cenas.map(cenaEmHtml).join('')}</div>`,
    lugar: 'no YouTube, como Short. Falta gravar o vídeo.',
    botao: `<button type="button" data-copia="short-${slug}">Copiar o roteiro</button>`,
  })}
${cartaz({
    tipo: 'pagina',
    titulo: 'Página curta',
    medida: `${Math.ceil(Buffer.byteLength(pagina) / 1000)} de ${LIMITES.bytesDaPagina / 1000} KB`,
    corpo: `<iframe ${origem} title="Página: ${escapar(ficha.nome)}"></iframe>`,
    lugar: `em ${endereco}, e ainda não está no ar. O botão copia este texto, para você mandar: <span id="sim-${slug}">Sim, pode pôr no ar a página “${escapar(ficha.nome)}” em ${endereco}</span>`,
    botao: `<button type="button" data-copia="sim-${slug}">Copiar o meu sim</button>`,
  })}
</div>${provasEmHtml(ficha.provas)}</section>`;
}

function fazerIndice(conjuntos, produto, raiz, { embutir = false } = {}) {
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
<p>São ${conjuntos.length * 3} peças, cada uma com o lugar dela e um botão. Nada foi publicado: só vai ao ar o que você mandar.</p>
${conjuntos.map(conjunto => funcaoEmHtml(conjunto, produto, embutir)).join('\n')}
</div>
<script>${COPIAR}</script>
</body>
</html>
`;
}

module.exports = { fazerIndice };
