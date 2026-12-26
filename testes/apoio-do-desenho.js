'use strict';

const PROPRIEDADES = ['type', 'value', 'href', 'target', 'rel', 'htmlFor', 'tabIndex', 'alt', 'src', 'referrerPolicy'];
const MARCAS = ['hidden', 'disabled', 'checked'];

function cabecaDoNo(no) {
  const nome = `${no.localName}${no.id ? `#${no.id}` : ''}${no.className ? `.${no.className.split(' ').join('.')}` : ''}`;
  const propriedades = PROPRIEDADES.filter(p => no[p] !== undefined && no[p] !== '').map(p => `${p}=${no[p]}`);
  const marcas = MARCAS.filter(marca => no[marca]);
  const atributos = [...no.atributos.entries()].sort().map(([n, v]) => `@${n}=${v}`);
  const dados = Object.entries(no.dataset).map(([n, v]) => `data-${n}=${v}`);
  const estilo = Object.entries(no.style).map(([n, v]) => `style.${n}=${v}`);
  return [nome, ...propriedades, ...marcas, ...atributos, ...dados, ...estilo].join(' ');
}

function desenho(no, recuo = '') {
  if (no.nodeType === 3) return [`${recuo}"${no.data}"`];
  return [`${recuo}${cabecaDoNo(no)}`, ...no.childNodes.flatMap(filho => desenho(filho, `${recuo}  `))];
}

module.exports = { desenho };
