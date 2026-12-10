'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const contexto = {};
contexto.globalThis = contexto;
vm.createContext(contexto);
const arquivo = 'lib/contexto-do-site.js';
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', arquivo), 'utf8'), contexto, { filename: arquivo });
const { lembraOUltimo, ler } = contexto.PerpetualMiner.ContextoDoSite;

const HOSTS_QUE_LEEM_QUANDO_O_MOUSE_MEXE = ['www.netflix.com', 'www.primevideo.com', 'www.amazon.com'];
const HOSTS_QUE_NAO_LEEM = ['www.youtube.com', 'play.max.com', 'www.disneyplus.com', 'hd.kinopoisk.ru', 'example.com', ''];

function soANetflixEOPrimePedemALeituraDepoisDoMouse() {
  HOSTS_QUE_LEEM_QUANDO_O_MOUSE_MEXE.forEach(host => assert.strictEqual(lembraOUltimo(host), true, `${host} lê o Contexto quando o mouse mexe`));
  HOSTS_QUE_NAO_LEEM.forEach(host => assert.strictEqual(lembraOUltimo(host), false, `${host || '(sem host)'} não lê o Contexto quando o mouse mexe`));
}

const CAMPOS_DO_EPISODIO_1 = { '.atvwebplayersdk-title-text': 'The Boys', '.atvwebplayersdk-subtitle-text': 'Season 1, Ep. 1' };

function paginaDoPrime({ campos = {}, duracoes = [] }) {
  return {
    title: 'Prime Video: The Boys',
    location: { pathname: '/detail/0ABC' },
    querySelector: seletor => (campos[seletor] ? { innerText: campos[seletor] } : null),
    querySelectorAll: seletor => (seletor === 'video' ? duracoes.map(duration => ({ duration })) : []),
  };
}

const lerOPrime = pagina => ({ ...ler('www.primevideo.com', paginaDoPrime(pagina)) });

function noPrimeOEpisodioQueComecaSozinhoNaoHerdaODetalheDoAnterior() {
  assert.deepStrictEqual(lerOPrime({ campos: CAMPOS_DO_EPISODIO_1, duracoes: [3600.2] }),
    { fonte: 'primevideo', titulo: 'The Boys', detalhe: 'S01E01' });
  assert.deepStrictEqual(lerOPrime({ duracoes: [3600.4] }),
    { fonte: 'primevideo', titulo: 'The Boys', detalhe: 'S01E01' }, 'o mesmo episódio, com os controles escondidos, lembra o Detalhe');
  assert.deepStrictEqual(lerOPrime({ duracoes: [3420] }),
    { fonte: 'primevideo', titulo: 'The Boys', detalhe: '' }, 'outro episódio na mesma página não herda o Detalhe');
  assert.deepStrictEqual(lerOPrime({ duracoes: [3600] }),
    { fonte: 'primevideo', titulo: 'The Boys', detalhe: 'S01E01' }, 'a mesma duração faz a memória voltar');
}

function oVideoPrincipalEOMaisLongoDaPagina() {
  lerOPrime({ campos: CAMPOS_DO_EPISODIO_1, duracoes: [30, 3600] });
  assert.strictEqual(lerOPrime({ duracoes: [3600, 15] }).detalhe, 'S01E01', 'um anúncio curto ao lado não muda o vídeo principal');
}

function semADuracaoDoVideoAMemoriaNaoVale() {
  lerOPrime({ campos: CAMPOS_DO_EPISODIO_1, duracoes: [3600] });
  assert.strictEqual(lerOPrime({ duracoes: [] }).detalhe, '', 'sem <video>');
  assert.strictEqual(lerOPrime({ duracoes: [NaN] }).detalhe, '', 'o <video> ainda sem duração');
  lerOPrime({ campos: CAMPOS_DO_EPISODIO_1, duracoes: [NaN] });
  assert.strictEqual(lerOPrime({ duracoes: [NaN] }).detalhe, '', 'lido sem duração, não é lembrado');
}

function oDetalheGuardaOEpisodioInteiroAteQuatroDigitos() {
  const casos = {
    'Season 1, Ep. 1': 'S01E01',
    'T1:E7': 'S01E07',
    'T4 Ep.1 Cidade do Amor Fraternal': 'S04E01',
    'Season 2, Ep. 12': 'S02E12',
    'Season 1, Ep. 105': 'S01E105',
    'S2:E123': 'S02E123',
    'Temporada 3 Episódio 214': 'S03E214',
    'Season 1, Ep. 1024': 'S01E1024',
    '1x105': 'S01E105',
  };
  for (const [subtitulo, detalhe] of Object.entries(casos)) {
    const campos = { '.atvwebplayersdk-title-text': 'Show', '.atvwebplayersdk-subtitle-text': subtitulo };
    assert.strictEqual(lerOPrime({ campos }).detalhe, detalhe, `"${subtitulo}" dá ${detalhe}`);
  }
}

soANetflixEOPrimePedemALeituraDepoisDoMouse();
noPrimeOEpisodioQueComecaSozinhoNaoHerdaODetalheDoAnterior();
oVideoPrincipalEOMaisLongoDaPagina();
semADuracaoDoVideoAMemoriaNaoVale();
oDetalheGuardaOEpisodioInteiroAteQuatroDigitos();
console.log('test_contexto_do_site: ok');
