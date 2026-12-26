'use strict';

const { escapar } = require('./html');

function legenda({ antes, destaque, depois, aviso, tecla }) {
  return `<figure class="cena video" aria-label="Exemplo: a legenda de um vídeo guardada com ${escapar(tecla)}">
<div class="ceu"></div>
<p class="aviso">${escapar(aviso)}</p>
<p class="fala" lang="en">${escapar(antes)} <mark>${escapar(destaque)}</mark> ${escapar(depois)}</p>
<div class="barra"><i></i></div>
</figure>
<p class="teclas">${tecla.split('+').map(parte => `<kbd>${escapar(parte)}</kbd>`).join('<span>+</span>')}</p>`;
}

const pares = lista => lista.map(([texto, cor]) => (cor ? `<b class="par-${escapar(cor)}">${escapar(texto)}</b>` : escapar(texto))).join(' ');
const OUVIR = '<span class="ouvir" aria-label="botão de áudio"></span>';

function cartao({ frase, pronuncia, literal, natural, palavra }) {
  return `<figure class="cena cartao" aria-label="Exemplo do verso de um cartão">
<p class="frase" lang="en">${pares(frase)} ${OUVIR}</p>
<hr>
<p class="pronuncia">${escapar(pronuncia)}</p>
<p>${pares(literal)}</p>
<p class="natural">${escapar(natural)}</p>
<p lang="en">${escapar(palavra)} ${OUVIR}</p>
<svg viewBox="0 0 240 110" role="img" aria-label="Lugar da imagem do cartão"><path class="fundo" d="M0 0h240v110H0z"/><circle cx="180" cy="32" r="14"/><path class="monte" d="M0 110l78-74 58 54 38-28 66 48z"/></svg>
</figure>`;
}

function livro({ linhas, livro: titulo }) {
  const pagina = linhas.map(([texto, marcada]) => (marcada ? `<u>${escapar(texto)}</u>` : escapar(texto))).join(' ');
  const achadas = linhas.filter(([, marcada]) => marcada).map(([texto]) => `<li>${escapar(texto)}</li>`).join('');
  return `<figure class="cena livro" aria-label="Exemplo: as frases sublinhadas na página viram uma lista">
<p class="papel" lang="en">${pagina}</p>
<div class="achadas"><p>${escapar(titulo)}</p><ul lang="en">${achadas}</ul></div>
</figure>`;
}

const DESENHOS = { legenda, cartao, livro };

const ESTILOS = {
  legenda: `.video{position:relative;aspect-ratio:16/10;border-radius:var(--raio-painel);overflow:hidden;background:linear-gradient(#4c6886,#8b7250 46%,#1b2530 47%,#10161c);display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:0 16px 20px}
.ceu{position:absolute;left:24%;top:16%;width:34%;aspect-ratio:1;border-radius:50%;background:radial-gradient(#f5b83d99,transparent 68%)}
.aviso{position:relative;background:var(--surface);border:1px solid var(--border);border-radius:var(--raio-pilula);padding:7px 14px;font-size:13px;font-weight:600;margin-bottom:10px}
.fala{position:relative;background:#000c;padding:6px 12px;font-size:clamp(17px,2vw,23px);line-height:1.4;text-align:center;border-bottom:3px solid var(--accent)}
mark{background:var(--kw-bg);color:inherit}
.barra{position:relative;width:100%;height:4px;background:#fff3;margin-top:24px}.barra i{display:block;width:38%;height:100%;background:var(--accent)}
.teclas{display:flex;gap:8px;align-items:center;justify-content:center;margin-top:20px;color:var(--muted)}
kbd{font:600 18px var(--fonte-mono);color:var(--text);background:var(--surface-2);border:1px solid var(--border-strong);border-bottom-width:4px;border-radius:var(--raio-tecla-resumo);padding:8px 16px}`,
  cartao: `.cartao{background:#fff;color:#1f2933;border-radius:var(--raio-painel);padding:26px 20px;text-align:center;display:grid;gap:10px;font-size:18px}
.cartao .frase{font-size:clamp(21px,2.2vw,27px)}.cartao hr{border:0;border-top:1px solid #c5cad1;width:100%}
.pronuncia{font-style:italic;color:#5c6672}.natural{font-weight:700}
.par-a{color:#b4540a}.par-b{color:#8a35d6}.par-c{color:#12803c}
.ouvir{display:inline-block;width:24px;height:24px;border-radius:50%;background:#dfe3e8;vertical-align:middle;position:relative}
.ouvir::after{content:"";position:absolute;left:9px;top:6px;border:6px solid transparent;border-left:9px solid #1f2933;border-right:0}
.cartao svg{width:min(240px,100%);margin:6px auto 0;border-radius:8px}.fundo{fill:#e2e5ea}.monte{fill:#98a1ad}.cartao circle{fill:#f5b83d}`,
  livro: `.livro{display:grid;gap:0}
.papel{background:#f4ecdc;color:#2b2620;font:italic 19px/1.9 Georgia,serif;padding:26px 24px 40px;border-radius:var(--raio-card) var(--raio-card) 0 0}
.papel u{text-decoration:underline 2.5px #4a4f57;text-underline-offset:5px}
.achadas{position:relative;margin:-18px 14px 0;background:var(--surface);border:1px solid var(--border-strong);border-radius:var(--raio-card);padding:16px 18px}
.achadas>p{color:var(--muted);font-size:14px;margin-bottom:8px}
.achadas li{list-style:none;padding:9px 0 9px 30px;position:relative;border-top:1px solid var(--border)}
.achadas li::before{content:"✓";position:absolute;left:0;top:10px;width:19px;height:19px;border-radius:5px;background:var(--accent);color:var(--accent-ink);font:700 13px/19px var(--fonte-ui);text-align:center}`,
};

function desenhar(visual) {
  const desenho = DESENHOS[visual.tipo];
  if (!desenho) throw new Error(`desenho desconhecido: "${visual.tipo}". Use um destes: ${Object.keys(DESENHOS).join(', ')}`);
  return { html: desenho(visual), css: ESTILOS[visual.tipo] };
}

module.exports = { desenhar };
