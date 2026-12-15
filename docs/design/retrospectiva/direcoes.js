'use strict';

const VARIANTES = {
  semana: { a: 'Números', b: 'Manchete', c: 'Dias' },
  ano: { a: 'Ficha', b: 'Cristal', c: 'Anel' },
};
const LETRAS = ['a', 'b', 'c'];
const TELAS = { semana: 'Semana', ano: 'Ano' };
const TRES_SEGUNDOS = 3000;

const estado = {
  tela: 'semana',
  variantes: { semana: 'a', ano: 'a' },
  quadro: 0,
  serie: true,
  parada: false,
  fechado: false,
  notas: false,
  menu: false,
};

const varianteDaVez = () => estado.variantes[estado.tela];

function lerEndereco() {
  const busca = new URLSearchParams(location.search);
  const doHash = /^#(semana|ano)-([abc])$/.exec(location.hash) || [];
  const tela = doHash[1] || busca.get('tela');
  const variante = doHash[2] || busca.get('variant');
  if (TELAS[tela]) estado.tela = tela;
  if (LETRAS.includes(variante)) estado.variantes[estado.tela] = variante;
}

function guardarEndereco() {
  try {
    history.replaceState(null, '', `#${estado.tela}-${varianteDaVez()}`);
  } catch (erro) {
    estado.semEndereco = true;
  }
}

const SO_COMANDOS = ['menu', 'notas'];
const Cena = { quadro: null };

function mudar(mudanca) {
  Object.assign(estado, mudanca);
  const soComandos = Object.keys(mudanca).every((nome) => SO_COMANDOS.includes(nome));
  if (soComandos) desenharComandos();
  else desenhar();
}

function mudarVariante(letra) {
  estado.variantes[estado.tela] = letra;
  desenhar();
}

function girarVariante(passo) {
  const i = LETRAS.indexOf(varianteDaVez());
  mudarVariante(LETRAS[(i + passo + LETRAS.length) % LETRAS.length]);
}

const limitar = (quadro) => Math.max(0, Math.min(ULTIMO_QUADRO, quadro));
const acoesDoAno = {
  passo: (passo) => mudar({ quadro: limitar(estado.quadro + passo) }),
  ir: (quadro) => mudar({ quadro: limitar(quadro) }),
  serie: (serie) => mudar({ serie }),
  fechar: () => mudar({ tela: 'semana' }),
};

function abrirTela(tela) {
  mudar({ tela, menu: false, quadro: tela === 'ano' ? estado.quadro : 0 });
  if (tela === 'ano') $('#ano').focus();
}

function alternarTema() {
  const raiz = document.documentElement;
  raiz.dataset.tema = raiz.dataset.tema === 'claro' ? 'escuro' : 'claro';
  desenhar();
}

function mostrarVeu(titulo, texto, botoes) {
  const veu = $('#veu');
  trocar(veu, h('div', { classe: 'veu__dentro', role: 'alertdialog', 'aria-label': titulo },
    h('h2', { classe: 'veu__titulo' }, titulo),
    h('p', { classe: 'veu__texto' }, texto),
    h('div', { classe: 'veu__botoes' }, botoes.map(([rotulo, aoClicar, variante]) => botao(variante || 'secundario', rotulo, aoClicar)))));
  veu.hidden = false;
  $('button', veu).focus();
}

function esconderVeu() {
  $('#veu').hidden = true;
}

function cobrirDepoisDeOlhar() {
  esconderVeu();
  setTimeout(() => mostrarVeu('O que você entendeu?', 'Diga em voz alta antes de olhar de novo. O que ficou é o que a tela diz em 3 segundos.',
    [['Ver de novo', cobrirDepoisDeOlhar], ['Fechar', esconderVeu, 'primario']]), TRES_SEGUNDOS);
}

function testeDosTresSegundos() {
  mudar({ menu: false });
  mostrarVeu('Teste dos 3 segundos', 'Você vê a tela por 3 segundos. Depois ela é coberta, e você diz o que entendeu.',
    [['Agora não', esconderVeu], ['Começar', cobrirDepoisDeOlhar, 'primario']]);
}

function itemDoMenu(desenho, rotulo, aoClicar, ligado) {
  return h('button', { classe: 'menu__item', type: 'button', 'aria-pressed': ligado == null ? null : String(ligado), aoClicar },
    icone(desenho), h('span', null, rotulo), ligado && selo('ligado', 'parte'));
}

function desenharMenu() {
  const menu = $('#menu');
  menu.hidden = !estado.menu;
  const claro = document.documentElement.dataset.tema === 'claro';
  trocar(menu,
    itemDoMenu('tema', claro ? 'Tema escuro' : 'Tema claro', alternarTema),
    itemDoMenu('info', 'Notas da direção', () => mudar({ notas: !estado.notas, menu: false }), estado.notas),
    estado.tela === 'semana' && itemDoMenu('atualizar', 'Semana parada', () => mudar({ parada: !estado.parada, fechado: false }), estado.parada),
    itemDoMenu('foto', 'Teste dos 3 segundos', testeDosTresSegundos));
}

function botaoDaTela(tela) {
  return h('button', { classe: 'barra__tela', type: 'button', 'aria-pressed': String(estado.tela === tela), aoClicar: () => abrirTela(tela) }, TELAS[tela]);
}

function desenharBarra() {
  const letra = varianteDaVez();
  const mais = botaoDeIcone('configuracoes', 'Mais opções do protótipo', () => mudar({ menu: !estado.menu }));
  mais.setAttribute('aria-expanded', String(estado.menu));
  trocar($('#barra'),
    h('div', { classe: 'barra__telas' }, Object.keys(TELAS).map(botaoDaTela)),
    h('div', { classe: 'barra__variante' },
      botaoDeIcone('anterior', 'Direção anterior', () => girarVariante(-1)),
      h('span', { classe: 'barra__nome', 'aria-live': 'polite' }, h('b', null, letra.toUpperCase()), VARIANTES[estado.tela][letra]),
      botaoDeIcone('proxima', 'Próxima direção', () => girarVariante(1))),
    mais);
}

function desenharNotas() {
  const notas = $('#notas');
  notas.hidden = !estado.notas;
  if (!estado.notas) return;
  const letra = varianteDaVez();
  const nota = NOTAS[estado.tela][letra];
  trocar(notas,
    h('div', { classe: 'notas__topo' },
      sobre(`Direção ${letra.toUpperCase()} · ${VARIANTES[estado.tela][letra]}`),
      botaoDeIcone('fechar', 'Fechar as notas', () => mudar({ notas: false }))),
    h('p', { classe: 'notas__aposta' }, nota.aposta),
    h('p', { classe: 'notas__pergunta' }, h('b', null, 'Para você reagir: '), nota.pergunta),
    h('ul', { classe: 'notas__lista' }, NOTAS[estado.tela].sempre.map((linha) => h('li', null, linha))));
}

function desenharComandos() {
  desenharBarra();
  desenharMenu();
  desenharNotas();
}

function desenharSemana() {
  const semana = estado.parada ? SEMANA_PARADA : SEMANA;
  const fechar = () => mudar({ fechado: true });
  const cartao = estado.fechado ? semanaFechada(semana, () => mudar({ fechado: false })) : SEMANAS[estado.variantes.semana](semana, fechar);
  trocar($('#semana'), cartao);
}

function desenhar() {
  const noAno = estado.tela === 'ano';
  document.documentElement.dataset.tela = estado.tela;
  $('#palco').inert = noAno;
  $('#ano').hidden = !noAno;
  desenharSemana();
  Cena.quadro = noAno ? desenharAno($('#ano'), { quadro: estado.quadro, variante: estado.variantes.ano, serie: estado.serie }, acoesDoAno) : null;
  desenharComandos();
  guardarEndereco();
}

function repintar() {
  const quadro = Cena.quadro;
  if (!quadro || estado.quadro === ULTIMO_QUADRO) return;
  if (quadro.pintar) quadro.pintar();
}

const TECLAS = {
  ArrowRight: () => (estado.tela === 'ano' ? acoesDoAno.passo(1) : girarVariante(1)),
  ArrowLeft: () => (estado.tela === 'ano' ? acoesDoAno.passo(-1) : girarVariante(-1)),
  1: () => mudarVariante('a'),
  2: () => mudarVariante('b'),
  3: () => mudarVariante('c'),
  Escape: () => (estado.tela === 'ano' ? acoesDoAno.fechar() : mudar({ menu: false, notas: false })),
};

const CAMPOS_DE_TEXTO = 'input:not([type="checkbox"]), textarea, select';
const escrevendo = (alvo) => Boolean(alvo.closest) && Boolean(alvo.closest(CAMPOS_DE_TEXTO));

function aoTeclar(evento) {
  const tecla = TECLAS[evento.key];
  if (!tecla || escrevendo(evento.target)) return;
  if (!$('#veu').hidden) return;
  evento.preventDefault();
  tecla();
}

function montarPalco() {
  trocar($('#lateral'),
    h('div', { classe: 'lateral__marca' }, marca(30), nomeDaMarca()),
    h('span', { classe: 'lateral__item', 'aria-current': 'page' }, icone('frases'), 'Frases'),
    h('span', { classe: 'lateral__item' }, icone('anki'), 'Anki'),
    h('span', { classe: 'lateral__item' }, icone('automatica'), 'Mineração automática'),
    h('div', { classe: 'lateral__pe' },
      h('span', { classe: 'lateral__item' }, icone('configuracoes'), 'Configurações'),
      h('span', { classe: 'lateral__chip' }, icone('conta'), 'Perfil de teste')));
  trocar($('#convite'), conviteDoAno(() => abrirTela('ano')));
  trocar($('#frases'), frasesDeTeste());
}

function comecar() {
  lerEndereco();
  montarPalco();
  desenhar();
  document.addEventListener('keydown', aoTeclar);
  window.addEventListener('resize', () => requestAnimationFrame(repintar));
  window.addEventListener('hashchange', () => {
    lerEndereco();
    desenhar();
  });
  prepararFontes().then(() => {
    Poster.chave = '';
    desenhar();
  });
}

comecar();
