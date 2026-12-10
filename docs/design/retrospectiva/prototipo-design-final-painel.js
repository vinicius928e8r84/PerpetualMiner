'use strict';
const { iconeVeio, abrirModal } = PerpetualMiner.Veio;
const desenho = (nome) => iconeVeio(nome).outerHTML;
const SO_FRASES = 'No protótipo só a área de Frases abre.';
const NOMES_DAS_FONTES = { netflix: 'Netflix', youtube: 'YouTube' };
const FRASES_DO_PAINEL = [
  ['Hoje', [
    { texto: 'I couldn’t help but wonder what she meant.', termo: 'couldn’t help but', fonte: 'youtube', origem: 'Canal de teste' },
    { texto: 'Я давно хотел тебе это сказать.', termo: 'давно', auto: true, fonte: 'netflix', origem: 'Сериал (teste) · T1E4', enviada: true },
  ]],
  ['Ontem', [
    { texto: 'She ended up staying for the whole week.', termo: 'ended up', fonte: 'netflix', origem: 'Série de teste · T2E6', enviada: true },
    { texto: 'He refused to testify without a lawyer.', termo: 'testify', auto: true, fonte: 'netflix', origem: 'Série de teste · T2E6' },
  ]],
  ['Há 3 dias', [
    { texto: 'They let him get away with it again.', termo: 'get away with', fonte: 'youtube', origem: 'Canal de teste' },
  ]],
];

function ranque(lista) {
  const maior = Math.max(...lista.map(([, n]) => n));
  const linha = ([nome, n]) => `<li><span class="ranque-nome">${nome}</span>
    <span class="veio-medidor"><i style="width:${(n / maior * 100).toFixed(0)}%"></i></span><b class="num">${fmt(n)}</b></li>`;
  return `<ol class="ranque">${lista.map(linha).join('')}</ol>`;
}

function fraseDoPainel(f) {
  const [antes, depois] = f.texto.split(f.termo);
  const enviada = f.enviada ? '<span class="veio-selo veio-selo--ok">Enviada ao Anki</span>' : '';
  return `<article class="veio-frase veio-frase--na-ilha"><input type="checkbox" class="veio-checkbox" aria-label="Selecionar frase">
    <div class="frase-corpo"><div class="veio-frase__texto">${antes}<mark class="veio-palavra">${f.termo}</mark>${depois}</div>
      <div class="frase-chip"><span class="veio-chip-palavra"><small class="veio-chip-palavra__rotulo">${f.auto ? 'auto:' : 'termo:'}</small>${f.termo}</span></div>
      <div class="veio-frase__contexto"><span class="veio-selo">${desenho(f.fonte)}${NOMES_DAS_FONTES[f.fonte]}</span><span class="frase-origem">${f.origem}</span>${enviada}</div>
    </div></article>`;
}

const diaDoPainel = ([dia, frases]) => `<div class="veio-cabecalho-de-data">${dia}</div>${frases.map(fraseDoPainel).join('')}`;
const filtroDoPainel = (rotulo) => `<span class="veio-select"><select class="veio-campo frases-filtro" aria-label="${rotulo}"><option>${rotulo}</option></select></span>`;

function filtrosDoPainel() {
  return `<div class="frases-filtros">${['Todas as fontes', 'Todos os idiomas', 'Mais novas primeiro'].map(filtroDoPainel).join('')}
      <label class="veio-busca frases-busca"><span class="veio-busca__lupa">${desenho('busca')}</span><input class="veio-campo" type="search" placeholder="Buscar nas frases" aria-label="Buscar nas frases"></label>
      <label class="veio-toggle"><input type="checkbox" role="switch"><span class="veio-toggle__trilho"></span>Ocultar enviadas</label></div>
    <div class="frases-selecao"><label class="frases-selecao__pagina"><input type="checkbox" class="veio-checkbox">Selecionar página</label></div>`;
}

function cabecalhoDoPainel(tela, semanaAberta) {
  const ano = tela === 'ano' ? `<button class="veio-botao veio-botao--secundario" data-ano-abre>${desenho('foto')}Seu ano minerado</button>` : '';
  return `<header class="shell-cabecalho"><h1>Frases mineradas</h1><div class="cab-acoes">${ano}
    <button class="veio-botao veio-botao--secundario" data-semana-abre aria-expanded="${semanaAberta}">${desenho('picareta')}Sua semana</button>
    <button class="veio-botao veio-botao--primario" data-finge="${SO_FRASES}">Minerar frases${desenho('abaixo')}</button></div></header>`;
}

function montarConteudo(tela, topo) {
  $('#conteudo').innerHTML = `${cabecalhoDoPainel(tela, topo.semanaAberta)}<div class="topo">${topo.html}</div>
    ${filtrosDoPainel()}<div class="frases-lista">${FRASES_DO_PAINEL.map(diaDoPainel).join('')}</div>`;
}

document.querySelectorAll('[data-icone]').forEach((lugar) => lugar.replaceWith(iconeVeio(lugar.dataset.icone)));
