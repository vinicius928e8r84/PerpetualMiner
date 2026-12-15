'use strict';

const QUADROS = [
  { id: 'capa', sobre: `PerpetualMiner · ${D.ano}`, titulo: 'Seu ano minerado', frase: D.desde,
    linhas: [['Idiomas', D.idiomas.map(([nome]) => nome).join(' · ')], ['período', PERIODO_DO_ANO]],
    centro: [String(D.ano), `de ${PERIODO_DO_ANO}`], cristal: 'rocha', anel: 'vazio' },
  { id: 'termos', sobre: 'Você minerou', numero: D.termosNovos, nome: 'Termos novos',
    frase: `em ${D.diasAtivos} dias com mineração, o primeiro em ${D.primeiroDia}.`,
    linhas: [['dias com mineração', D.diasAtivos], ['primeiro dia', D.primeiroDia]],
    centro: [D.termosNovos, 'Termos novos'], cristal: 'camadas', anel: 'dias' },
  { id: 'idiomas', sobre: 'Seus Idiomas', chamada: D.idiomas.map(([nome]) => nome).join(' e '), frase: 'Termos novos em cada Idioma.',
    lista: D.idiomas, colunas: 2, centro: [D.idiomas.length, 'Idiomas'], cristal: 'camadas', anel: 'dias', nomes: true },
  { id: 'titulos', sobre: 'Mais minerados', chamada: D.titulos[0][0], frase: 'Termos novos por título.',
    lista: D.titulos, colunas: 2, centro: [D.titulos[0][1], `Termos de ${D.titulos[0][0]}`], cristal: 'camadas', anel: 'dias', nomes: true },
  { id: 'como', sobre: 'Como você minerou', numero: '70%', nome: 'das Frases você escolheu', frase: 'As outras 30% vieram da Mineração automática.',
    linhas: [['escolhidas por você', '70%'], ['Mineração automática', '30%']],
    centro: ['70%', 'escolhidas por você'], cristal: 'camadas', anel: 'dias', nomes: true },
  { id: 'ritmo', sobre: 'Seu ritmo', numero: D.sequencia.dias, nome: 'dias seguidos',
    frase: `De 1 a 23 de novembro. O dia mais forte foi ${D.melhorDia.quando}, com ${D.melhorDia.frases} Frases.`,
    linhas: [['maior sequência', '1 a 23 de novembro'], ['dia mais forte', D.melhorDia.quando], ['Frases nesse dia', D.melhorDia.frases]],
    centro: [D.sequencia.dias, 'dias seguidos'], cristal: 'ritmo', anel: 'sequencia', nomes: true },
  { id: 'cartoes', sobre: 'No Anki', numero: D.cartoes, nome: 'Cartões no Anki',
    lista: [['Maduro', D.anki.maduro], ['Recente', D.anki.recente], ['Novo', D.anki.novo]], colunas: 3,
    centro: [D.cartoes, 'Cartões no Anki'], cristal: 'ouro', anel: 'sequencia', nomes: true },
  { id: 'estudo', sobre: 'Do estudo', numero: D.doEstudo.amadureceram, nome: `palavras amadureceram em ${D.ano}`,
    lista: [['dias de estudo', D.doEstudo.diasDeEstudo], ['revisões', D.doEstudo.revisoes]], colunas: 2, selo: 'pede ler as revisões do Anki',
    centro: [D.doEstudo.amadureceram, 'amadureceram'], cristal: 'ouro', anel: 'sequencia', nomes: true },
  { id: 'imagem' },
];

const ULTIMO_QUADRO = QUADROS.length - 1;
const TELA_DO_CRISTAL = [800, 560];
const TELA_DO_ANEL = [700, 700];
const ARQUIVO_DA_IMAGEM = `seu-ano-minerado-${D.ano}.png`;

const itemEmColuna = ([nome, valor]) => h('div', { classe: 'q__coluna' },
  h('b', null, textoDoNumero(valor)),
  h('span', null, nome));

const linhaPontilhada = ([nome, valor]) => h('div', { classe: 'q__linha' },
  h('span', null, nome),
  h('i', { classe: 'q__fio' }),
  h('b', null, textoDoNumero(valor)));

const PARTES = {
  sobre: (v) => h('p', { classe: 'q__sobre' }, v),
  titulo: (v) => h('h2', { classe: 'q__titulo' }, v),
  chamada: (v) => h('p', { classe: 'q__chamada' }, v),
  numero: (v) => h('p', { classe: 'q__numero' }, textoDoNumero(v)),
  nome: (v) => h('p', { classe: 'q__nome' }, v),
  frase: (v) => h('p', { classe: 'q__frase' }, v),
  selo: (v) => selo(v, 'info'),
  lista: (v, q) => h('div', { classe: `q__colunas q__colunas--${q.colunas}` }, v.map(itemEmColuna)),
};

function textoDoQuadro(q, partes) {
  return h('div', { classe: 'q__texto' }, partes.filter((nome) => q[nome]).map((nome) => PARTES[nome](q[nome], q)));
}

function carimbo() {
  return h('div', { classe: 'carimbo', 'aria-hidden': 'true' },
    h('span', null, 'minerado em'),
    h('b', null, String(D.ano)),
    h('span', null, PERIODO_DO_ANO));
}

function quadroDaFicha(q, i) {
  const linhas = q.linhas || q.lista || [];
  return h('div', { classe: `q q--ficha q--${q.id}` },
    h('p', { classe: 'q__pagina' }, h('span', null, 'Ficha de mineração'), h('span', null, `Nº ${i + 1} de ${QUADROS.length}`)),
    h('div', { classe: 'q__meio' }, textoDoQuadro(q, ['sobre', 'titulo', 'chamada', 'numero', 'nome', 'frase', 'selo']), q.id === 'capa' && carimbo()),
    h('div', { classe: 'q__linhas' }, linhas.map(linhaPontilhada)));
}

function pintarCristal(canvas, q) {
  pintarTela(canvas, TELA_DO_CRISTAL, (t) => {
    const gemas = desenharCristais(t, { x: 60, y: 6, l: 680, a: 490 }, q.cristal);
    if (!q.nomes) return;
    gemas.forEach((gema) => escrever(t, gema.nome, [gema.x, gema.chao + 50], { fonte: ui(700, 34), cor: '--veio-text', alinhar: 'center' }));
  });
}

function quadroDoCristal(q) {
  const canvas = h('canvas', { classe: 'q__arte', role: 'img', 'aria-label': 'Um cristal por Idioma, com uma camada por mês.' });
  const no = h('div', { classe: `q q--cristal q--${q.id}` }, canvas, textoDoQuadro(q, ['sobre', 'titulo', 'numero', 'nome', 'lista', 'frase', 'selo']));
  no.pintar = () => pintarCristal(canvas, q);
  return no;
}

function pintarAnel(canvas, q) {
  pintarTela(canvas, TELA_DO_ANEL, (t) => desenharAnel(t, { x: 0, y: 0, l: TELA_DO_ANEL[0], a: TELA_DO_ANEL[1] }, q.anel));
}

function quadroDoAnel(q) {
  const canvas = h('canvas', { role: 'img', 'aria-label': 'Um anel com um traço para cada dia do ano.' });
  const no = h('div', { classe: `q q--anel q--${q.id}` },
    h('div', { classe: 'q__anel' }, canvas,
      h('div', { classe: 'q__centro' }, h('strong', null, textoDoNumero(q.centro[0])), h('span', null, q.centro[1]))),
    textoDoQuadro(q, ['sobre', 'titulo', 'lista', 'frase', 'selo']));
  no.pintar = () => pintarAnel(canvas, q);
  return no;
}

const QUADRO_DA_VARIANTE = { a: quadroDaFicha, b: quadroDoCristal, c: quadroDoAnel };
const NOME_DA_IMAGEM = { a: 'uma ficha com os números do ano', b: 'um cristal por Idioma', c: 'um anel com os dias do ano' };

function gerarPoster(variante, comSerie) {
  const canvas = document.createElement('canvas');
  canvas.width = POSTER.l;
  canvas.height = POSTER.a;
  desenharPoster(tintaDe(canvas.getContext('2d')), variante, comSerie);
  return new Promise((pronto) => canvas.toBlob(pronto, 'image/png'));
}

const Poster = { blob: null, url: '', chave: '' };

function guardarPoster(blob, chave) {
  if (Poster.url) URL.revokeObjectURL(Poster.url);
  Object.assign(Poster, { blob, chave, url: URL.createObjectURL(blob) });
  return Poster.url;
}

function quadroDaImagem(variante, comSerie) {
  const chave = [variante, comSerie, document.documentElement.dataset.tema].join('-');
  const imagem = h('img', { classe: 'q__poster', alt: `Seu ano minerado de ${D.ano}: ${NOME_DA_IMAGEM[variante]}, só com números e Idiomas.` });
  const no = h('div', { classe: 'q q--imagem' }, imagem);
  if (Poster.chave === chave) imagem.src = Poster.url;
  else no.pintar = () => gerarPoster(variante, comSerie).then((blob) => { imagem.src = guardarPoster(blob, chave); });
  return no;
}

function baixarImagem() {
  if (!Poster.blob) return;
  Entrega.salvar(Poster.blob, ARQUIVO_DA_IMAGEM)
    .then((aviso) => avisar(aviso || 'Imagem pronta para guardar.'))
    .catch(() => avisar('Não deu para baixar aqui. Segure o dedo na imagem para guardar.'));
}

function entregaDoAno(ano, acoes) {
  const caixa = h('input', { type: 'checkbox', checked: ano.serie, aoMudar: () => acoes.serie(caixa.checked) });
  return h('div', { classe: 'ano__entrega' },
    h('label', { classe: 'ano__serie' }, caixa, 'Mostrar o nome da série mais minerada'),
    botao('primario veio-botao--bloco', 'Baixar imagem', baixarImagem, 'arquivo'),
    h('p', { classe: 'ano__nota' }, 'Feita neste computador, só com números e Idiomas. Nenhuma Frase sua vai nela. ', D.desde));
}

function passosDoAno(ano) {
  const classe = (i) => ['passo', i < ano.quadro && 'passo--feito', i === ano.quadro && 'passo--agora'].filter(Boolean).join(' ');
  return h('ol', { classe: 'ano__passos', 'aria-hidden': 'true' }, QUADROS.map((_, i) => h('li', { classe: classe(i) })));
}

function controlesDoAno(ano, acoes) {
  const naImagem = ano.quadro === ULTIMO_QUADRO;
  const volta = botaoDeIcone('anterior', 'Quadro anterior', () => acoes.passo(-1));
  const segue = botaoDeIcone('proxima', 'Próximo quadro', () => acoes.passo(1));
  volta.disabled = ano.quadro === 0;
  segue.disabled = naImagem;
  return h('div', { classe: 'ano__controles' },
    volta,
    h('span', { classe: 'ano__conta', 'aria-live': 'polite' }, `${ano.quadro + 1} de ${QUADROS.length}`),
    segue,
    naImagem ? botao('link', 'Ver do começo', () => acoes.ir(0)) : botao('link', 'Pular para a imagem', () => acoes.ir(ULTIMO_QUADRO)));
}

function toquesDoAno(acoes) {
  return [
    h('button', { classe: 'toque toque--volta', type: 'button', 'aria-label': 'Quadro anterior', tabindex: '-1', aoClicar: () => acoes.passo(-1) }),
    h('button', { classe: 'toque toque--segue', type: 'button', 'aria-label': 'Próximo quadro', tabindex: '-1', aoClicar: () => acoes.passo(1) }),
  ];
}

function desenharAno(raiz, ano, acoes) {
  const q = QUADROS[ano.quadro];
  const naImagem = ano.quadro === ULTIMO_QUADRO;
  const conteudo = naImagem ? quadroDaImagem(ano.variante, ano.serie) : QUADRO_DA_VARIANTE[ano.variante](q, ano.quadro);
  trocar(raiz,
    h('div', { classe: 'ano__dentro' },
      h('div', { classe: 'ano__topo' }, marca(26), h('h1', { classe: 'ano__titulo' }, 'Seu ano minerado'), botaoDeIcone('fechar', 'Fechar', acoes.fechar)),
      passosDoAno(ano),
      h('div', { classe: `quadro quadro--${ano.variante}` }, conteudo, !naImagem && toquesDoAno(acoes)),
      controlesDoAno(ano, acoes),
      naImagem && entregaDoAno(ano, acoes)));
  if (conteudo.pintar) conteudo.pintar();
  return conteudo;
}
