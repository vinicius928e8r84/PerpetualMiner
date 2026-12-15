'use strict';

const diasComMineracao = (semana) => semana.dias.filter(Boolean).length;

function diferencaDaSemana(semana) {
  const diferenca = semana.frases - semana.anterior;
  if (!semana.frases) return 'semana parada';
  if (!diferenca) return 'igual à semana passada';
  return `${Math.abs(diferenca)} a ${diferenca > 0 ? 'mais' : 'menos'} que na semana passada`;
}

function topoDaSemana(semana, aoFechar, extra) {
  return h('header', { classe: 'semana__topo' },
    sobre('Sua semana', h('span', { classe: 'sobre__periodo' }, semana.periodo)),
    extra,
    botaoDeIcone('fechar', 'Fechar o cartão da semana', aoFechar));
}

function linhaDoIdioma([nome, frases, cartoes], maior) {
  return h('div', { classe: 'linha' },
    h('div', { classe: 'linha__topo' },
      h('span', { classe: 'linha__nome' }, nome),
      h('span', { classe: 'linha__valor' }, h('b', null, plural(frases, 'Frase', 'Frases')), ` · ${plural(cartoes, 'Cartão', 'Cartões')}`)),
    medidor(frases, maior));
}

function blocoDosIdiomas(semana) {
  const maior = Math.max(1, ...semana.idiomas.map(([, frases]) => frases));
  return h('div', { classe: 'bloco' }, sobre('Por Idioma'), semana.idiomas.map((idioma) => linhaDoIdioma(idioma, maior)));
}

function blocoDosTitulos(semana) {
  return h('div', { classe: 'bloco' }, sobre('Mais minerados'),
    h('ol', { classe: 'posicoes' }, semana.titulos.map(([titulo, frases], i) => h('li', { classe: 'posicao' },
      h('span', { classe: 'posicao__lugar' }, String(i + 1)),
      h('span', { classe: 'posicao__nome' }, titulo),
      h('span', { classe: 'linha__valor' }, plural(frases, 'Frase', 'Frases'))))));
}

function nichoDaSemana({ nicho }) {
  return h('div', { classe: 'nicho' },
    h('div', { classe: 'nicho__topo' }, sobre('Seu nicho'), selo('pede a IA juntar os Termos por assunto', 'info')),
    h('p', { classe: 'nicho__nome' }, nicho.nome),
    h('p', { classe: 'nicho__conta' }, `${nicho.maduros} de ${nicho.termos} Termos já maduros, quase todos de ${nicho.de}.`),
    medidor(nicho.maduros, nicho.termos),
    h('div', { classe: 'chips' }, nicho.exemplos.map((termo) => h('span', { classe: 'chip' }, termo))));
}

const sugestaoDaSemana = (semana) => h('p', { classe: 'sugestao' }, icone('picareta'), h('span', null, h('b', null, 'Sugestão. '), semana.sugestao));

function responder(conversa, botaoDaVez, [pergunta, resposta]) {
  conversa.closest('.tutor').querySelectorAll('.pergunta').forEach((outro) => outro.setAttribute('aria-pressed', String(outro === botaoDaVez)));
  trocar(conversa,
    h('p', { classe: 'tutor__pergunta' }, pergunta),
    h('p', { classe: 'tutor__resposta' }, resposta),
    h('p', { classe: 'tutor__aviso' }, 'Resposta fixa do protótipo, sem IA.'));
}

function botaoDePergunta(par, conversa) {
  const no = h('button', { classe: 'pergunta', type: 'button', 'aria-pressed': 'false' }, par[0]);
  no.addEventListener('click', () => responder(conversa, no, par));
  return no;
}

function tutorDaSemana(semana, forma) {
  const conversa = h('div', { classe: 'tutor__conversa', 'aria-live': 'polite' });
  const grupos = PERGUNTAS.filter(([grupo]) => semana.frases || grupo !== 'Seus números');
  return h('section', { classe: `tutor tutor--${forma}` },
    h('div', { classe: 'tutor__topo' }, icone('ia'), h('h3', { classe: 'tutor__titulo' }, 'Pergunte ao tutor')),
    grupos.map(([grupo, perguntas]) => h('div', { classe: 'tutor__grupo' },
      h('p', { classe: 'tutor__nome' }, grupo),
      h('div', { classe: 'tutor__perguntas' }, perguntas.map((par) => botaoDePergunta(par, conversa))))),
    conversa);
}

const semanaParada = (semana) => h('p', { classe: 'parada' }, `Nada minerado de ${semana.periodo}. Seus Cartões seguem no Anki, e as ${numeroBr(semana.maduras)} palavras Maduras continuam com você.`);

function itemDoTrio(numero, nome, nota, frente) {
  return h('div', { classe: frente ? 'trio__item trio__item--frente' : 'trio__item' },
    h('strong', { classe: 'trio__numero' }, numeroBr(numero)),
    h('span', { classe: 'trio__nome' }, nome),
    h('span', { classe: 'trio__nota' }, nota));
}

function semanaEmNumeros(semana, aoFechar) {
  return h('section', { classe: 'semana semana--a', 'aria-label': 'Sua semana' },
    topoDaSemana(semana, aoFechar),
    h('div', { classe: 'trio' },
      itemDoTrio(semana.frases, 'Frases mineradas', diferencaDaSemana(semana), true),
      itemDoTrio(semana.cartoes, 'Cartões no Anki', 'chegaram nesta semana'),
      itemDoTrio(semana.maduras, 'palavras Maduras', 'no total')),
    semana.frases ? h('div', { classe: 'duas' }, blocoDosIdiomas(semana), blocoDosTitulos(semana)) : semanaParada(semana),
    nichoDaSemana(semana),
    sugestaoDaSemana(semana),
    tutorDaSemana(semana, 'pilulas'));
}

function mancheteDaSemana(semana) {
  if (!semana.frases) return h('p', { classe: 'manchete' }, 'Você não minerou nesta semana. Suas ', h('b', null, `${numeroBr(semana.maduras)} palavras Maduras`), ' continuam com você.');
  return h('p', { classe: 'manchete' },
    'Você minerou ', h('b', null, plural(semana.frases, 'Frase', 'Frases')),
    ' em ', h('b', null, plural(diasComMineracao(semana), 'dia', 'dias')),
    `, ${diferencaDaSemana(semana)}. `,
    h('b', null, numeroBr(semana.cartoes)), ' viraram Cartões no Anki.');
}

const fato = (nome, valor) => h('div', { classe: 'fatos__linha' }, h('dt', null, nome), h('dd', null, valor));

function fatosDaSemana(semana) {
  const { nicho } = semana;
  const doIdioma = ([nome, frases, cartoes]) => fato(nome, `${plural(frases, 'Frase', 'Frases')} · ${plural(cartoes, 'Cartão', 'Cartões')}`);
  const doTitulo = ([titulo, frases]) => fato('Mais minerado', `${titulo}, ${plural(frases, 'Frase', 'Frases')}`);
  return h('dl', { classe: 'fatos' },
    semana.frases ? semana.idiomas.map(doIdioma) : null,
    semana.titulos.slice(0, 1).map(doTitulo),
    fato('Seu nicho', `${nicho.nome}: ${nicho.maduros} de ${nicho.termos} Termos já maduros`),
    fato('palavras Maduras', numeroBr(semana.maduras)));
}

function semanaEmManchete(semana, aoFechar) {
  return h('section', { classe: 'semana semana--b', 'aria-label': 'Sua semana' },
    topoDaSemana(semana, aoFechar),
    mancheteDaSemana(semana),
    fatosDaSemana(semana),
    sugestaoDaSemana(semana),
    tutorDaSemana(semana, 'lista'));
}

function colunaDoDia(semana, i, teto) {
  const agora = semana.dias[i];
  const forte = agora > 0 && agora === Math.max(...semana.dias);
  return h('div', { classe: forte ? 'dia dia--forte' : 'dia' },
    h('span', { classe: 'dia__valor' }, agora ? String(agora) : '·'),
    h('div', { classe: 'dia__colunas' },
      h('i', { classe: 'dia__antes', estilo: { height: `${semana.diasAntes[i] / teto * 100}%` } }),
      h('i', { classe: 'dia__agora', estilo: { height: `${agora / teto * 100}%` } })),
    h('span', { classe: 'dia__nome' }, DIAS_DA_SEMANA[i]));
}

function diasDaSemana(semana) {
  const teto = Math.max(1, ...semana.dias, ...semana.diasAntes);
  const descricao = `Frases por dia: ${semana.dias.map((n, i) => `${DIAS_DA_SEMANA[i]} ${n}`).join(', ')}.`;
  return h('div', { classe: 'ritmo' },
    h('div', { classe: 'dias', role: 'img', 'aria-label': descricao }, semana.dias.map((_, i) => colunaDoDia(semana, i, teto))),
    h('p', { classe: 'legenda' },
      h('span', { classe: 'legenda__item' }, h('i', { classe: 'legenda__agora' }), `esta semana, ${numeroBr(semana.frases)}`),
      h('span', { classe: 'legenda__item' }, h('i', { classe: 'legenda__antes' }), `semana passada, ${numeroBr(semana.anterior)}`)));
}

const azulejo = (legenda, numero) => h('div', { classe: 'veio-azulejo' }, h('span', { classe: 'veio-azulejo__legenda' }, legenda), h('span', { classe: 'veio-azulejo__numero' }, numero));

function partilhaDosIdiomas(semana) {
  return h('div', { classe: 'partilha' },
    h('div', { classe: 'partilha__barra' }, semana.idiomas.map(([, frases]) => h('i', { estilo: { 'flex-grow': String(frases) } }))),
    h('div', { classe: 'partilha__nomes' }, semana.idiomas.map(([nome, frases]) => h('span', null, h('b', null, nome), ` ${plural(frases, 'Frase', 'Frases')}`))));
}

function semanaEmDias(semana, aoFechar) {
  const total = h('span', { classe: 'semana__total' }, h('b', null, numeroBr(semana.frases)), ' Frases');
  return h('section', { classe: 'semana semana--c', 'aria-label': 'Sua semana' },
    topoDaSemana(semana, aoFechar, total),
    diasDaSemana(semana),
    h('div', { classe: 'azulejos' },
      azulejo('Cartões no Anki', numeroBr(semana.cartoes)),
      azulejo('palavras Maduras', numeroBr(semana.maduras)),
      azulejo('Dias com mineração', `${diasComMineracao(semana)} de 7`)),
    semana.frases ? partilhaDosIdiomas(semana) : semanaParada(semana),
    h('div', { classe: 'chips' }, semana.titulos.map(([titulo, frases]) => h('span', { classe: 'chip chip--titulo' }, titulo, h('b', null, String(frases))))),
    nichoDaSemana(semana),
    sugestaoDaSemana(semana),
    tutorDaSemana(semana, 'pilulas'));
}

const SEMANAS = { a: semanaEmNumeros, b: semanaEmManchete, c: semanaEmDias };

function semanaFechada(semana, aoAbrir) {
  return h('div', { classe: 'semana-fechada' },
    sobre('Sua semana', h('span', { classe: 'sobre__periodo' }, semana.periodo)),
    botao('link', 'Mostrar', aoAbrir));
}

function conviteDoAno(aoAbrir) {
  return h('div', { classe: 'convite' },
    marca(38),
    h('div', { classe: 'convite__texto' },
      h('strong', null, `Seu ano minerado de ${D.ano} está pronto`),
      h('span', null, 'Oito quadros e uma imagem para guardar.')),
    botao('primario', 'Abrir', aoAbrir));
}

function fraseDeTeste(frase) {
  return h('article', { classe: 'veio-frase veio-frase--na-ilha' },
    h('i', { classe: 'frase__marca' }),
    h('div', null,
      h('p', { classe: 'veio-frase__texto', lang: frase.idioma === 'Russo' ? 'ru' : 'en' }, frase.antes, h('mark', { classe: 'veio-palavra' }, frase.termo), frase.depois),
      h('p', { classe: 'veio-frase__contexto' }, frase.de, h('span', { classe: 'veio-selo' }, frase.idioma))),
    h('div', { classe: 'veio-frase__acoes' }));
}

const frasesDeTeste = () => [h('h2', { classe: 'veio-cabecalho-de-data' }, 'Hoje'), FRASES_DE_TESTE.map(fraseDeTeste)];
