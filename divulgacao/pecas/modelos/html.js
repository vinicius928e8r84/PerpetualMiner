'use strict';

const fs = require('fs');
const path = require('path');

const TROCAS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapar = texto => String(texto).replace(/[&<>"']/g, letra => TROCAS[letra]);

const TOKENS_USADOS = [
  'bg', 'surface', 'surface-2', 'border', 'border-strong', 'text', 'muted', 'accent', 'accent-ink', 'accent-text',
  'kw-bg', 'success', 'fonte-ui', 'fonte-mono', 'raio-card', 'raio-painel', 'raio-pilula', 'raio-tecla-resumo',
];

function coresDaMarca(raiz) {
  const tokens = fs.readFileSync(path.join(raiz, 'veio/tokens.css'), 'utf8');
  const linhas = TOKENS_USADOS.map(nome => {
    const valor = tokens.match(new RegExp(`--veio-${nome}:\\s*([^;]+);`));
    if (!valor) throw new Error(`veio/tokens.css não tem mais o token --veio-${nome}`);
    return `--${nome}:${valor[1]}`;
  });
  return `:root{color-scheme:dark;${linhas.join(';')}}`;
}

const MARCA = '<svg class="marca" viewBox="30 10 68 108" aria-hidden="true"><path fill="#FFD27A" d="M64 14v100L38 92V36z"/>'
  + '<path fill="#D9901A" d="M64 14l26 22v56l-26 22z"/><path fill="#FFE3A6" d="M64 14l26 22-26 10-26-10z"/><path class="corte" d="M30 68h68v10H30z"/></svg>';

module.exports = { escapar, coresDaMarca, MARCA };
