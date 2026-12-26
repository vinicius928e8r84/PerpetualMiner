const TROCAS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

export const escapar = texto => String(texto).replace(/[&<>"]/g, letra => TROCAS[letra]);

export const comEnfase = texto => escapar(texto)
  .replace(/\[\[(.+?)\]\]/g, '<mark>$1</mark>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/`(.+?)`/g, '<kbd>$1</kbd>')
  .replace(/__(.+?)__/g, '<u>$1</u>')
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>');

export const semEnfase = texto => String(texto)
  .replace(/\[\[(.+?)\]\]/g, '$1')
  .replace(/\*\*(.+?)\*\*/g, '$1')
  .replace(/`(.+?)`/g, '$1')
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1');

const lista = (itens, classe = '') => `<ul${classe && ` class="${classe}"`}>\n${itens.map(item => `<li>${comEnfase(item)}</li>`).join('\n')}\n</ul>`;
const paragrafos = textos => textos.map(texto => `<p>${comEnfase(texto)}</p>`).join('\n');
const emIdioma = lang => (lang ? ` lang="${escapar(lang)}"` : '');
const figura = (miolo, legenda) => `<figure>\n${miolo}\n<figcaption>${comEnfase(legenda)}</figcaption>\n</figure>`;

const passo = ({ titulo, texto }) => `<li><h3>${comEnfase(titulo)}</h3><p>${comEnfase(texto)}</p></li>`;
const linhaDoVerso = ([rotulo, texto, lang]) => `<div><dt>${escapar(rotulo)}</dt><dd${emIdioma(lang)}>${comEnfase(texto)}</dd></div>`;
const linhaDaTabela = (celulas, tag) => `<tr>${celulas.map(celula => `<${tag}>${comEnfase(celula)}</${tag}>`).join('')}</tr>`;

const DESENHOS = {
  texto: ({ paragrafos: textos }) => paragrafos(textos),
  passos: ({ itens }) => `<ol class="passos">\n${itens.map(passo).join('\n')}\n</ol>`,
  lista: ({ itens }) => lista(itens),
  limites: ({ itens }) => lista(itens, 'limites'),
  tabela: ({ cabecalho, linhas }) => `<div class="tabela"><table>\n<thead>${linhaDaTabela(cabecalho, 'th')}</thead>\n<tbody>\n${linhas.map(linha => linhaDaTabela(linha, 'td')).join('\n')}\n</tbody></table></div>`,
  cartao: ({ frente, lang, verso, legenda }) => figura(
    `<div class="cartao"><div class="frente"${emIdioma(lang)}>${comEnfase(frente)}</div>\n<dl class="verso">\n${verso.map(linhaDoVerso).join('\n')}\n</dl></div>`, legenda),
  video: ({ fala, lang, aviso, legenda }) => figura(
    `<div class="video"><div class="cena"><p class="fala"${emIdioma(lang)}>${comEnfase(fala)}</p><div class="tempo"><i></i></div></div>\n<p class="aviso">${comEnfase(aviso)}</p></div>`, legenda),
  folha: ({ paragrafos: textos, lang, legenda }) => figura(`<div class="folha"${emIdioma(lang)}>\n${paragrafos(textos)}\n</div>`, legenda),
};

const pedaco = parte => {
  const desenhar = DESENHOS[parte.tipo];
  if (!desenhar) throw new Error(`tipo de bloco desconhecido: ${parte.tipo}`);
  return desenhar(parte);
};

export const secao = ({ titulo, partes }) => `<section>\n<h2>${comEnfase(titulo)}</h2>\n${partes.map(pedaco).join('\n')}\n</section>`;

export const perguntas = ({ titulo, itens }) => `<section>\n<h2>${escapar(titulo)}</h2>\n${itens
  .map(({ pergunta, resposta }) => `<details><summary>${escapar(pergunta)}</summary><p>${comEnfase(resposta)}</p></details>`).join('\n')}\n</section>`;
