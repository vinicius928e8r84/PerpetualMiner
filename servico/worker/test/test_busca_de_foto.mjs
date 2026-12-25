import assert from 'node:assert/strict';
import test from 'node:test';
import { criarABuscaDeFoto, ehMiniatura } from '../src/busca-de-foto.mjs';
import { responder, semResposta, umPedido } from './falsos.mjs';

const MINIATURA = 'https://api.openverse.org/v1/images/11111111-2222-4333-8444-000000000001/thumb/';
const NO_COMMONS = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Drawer.jpg/500px-Drawer.jpg';

const doOpenverse = (extras = {}) => ({
  title: 'Empty drawer',
  creator: 'Autora Inventada',
  license: 'by-sa',
  license_version: '2.0',
  license_url: 'https://creativecommons.org/licenses/by-sa/2.0/',
  foreign_landing_url: 'https://fotos.invalid/pagina/1',
  url: 'https://fotos.invalid/1.jpg',
  thumbnail: MINIATURA,
  ...extras,
});

const doCommons = ({ licenca = 'CC BY 4.0', autor = '<a href="//x.invalid">Autor &amp; Filha</a>', index = 1, titulo = 'Drawer', miniatura = `${NO_COMMONS}?utm_source=x`, paginaDaLicenca = 'https://creativecommons.org/licenses/by/4.0' } = {}) => ({
  index,
  title: `File:${titulo}.jpg`,
  imageinfo: [{
    thumburl: miniatura,
    url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Drawer.jpg',
    descriptionurl: 'https://commons.wikimedia.org/wiki/File:Drawer.jpg',
    extmetadata: { LicenseShortName: { value: licenca }, Artist: { value: autor }, LicenseUrl: { value: paginaDaLicenca } },
  }],
});

const openverseCom = (...results) => responder({ results });
const commonsCom = (...pages) => responder({ query: { pages } });
const queda = async () => { throw new TypeError('a rede caiu'); };
const umaConsulta = (extras = {}) => ({ consulta: 'empty drawer', frase: umPedido().frase, ...extras });

function umaBusca({ openverse = openverseCom(doOpenverse()), commons = commonsCom(doCommons()) } = {}) {
  const chamadas = [];
  const buscar = (url, opcoes) => {
    chamadas.push({ url: new URL(url), opcoes });
    return (url.startsWith('https://api.openverse.org/') ? openverse : commons)(url, opcoes);
  };
  const hosts = () => chamadas.map(({ url }) => url.host);
  return { ...criarABuscaDeFoto({ buscar, prazoEmMs: 20 }), chamadas, hosts };
}

const OS_DOIS = ['api.openverse.org', 'commons.wikimedia.org'];

test('a foto do Openverse sai com autor, licenca e pagina, e a busca nao custa nada', async () => {
  const busca = umaBusca();
  assert.deepEqual(await busca.procurar(umaConsulta()), {
    fotos: [{
      miniatura: MINIATURA,
      original: 'https://fotos.invalid/1.jpg',
      pagina: 'https://fotos.invalid/pagina/1',
      titulo: 'Empty drawer',
      autor: 'Autora Inventada',
      licenca: 'CC BY-SA 2.0',
      paginaDaLicenca: 'https://creativecommons.org/licenses/by-sa/2.0/',
    }],
    nanos: 0,
  });
  assert.deepEqual(busca.hosts(), ['api.openverse.org']);
  const { url, opcoes } = busca.chamadas[0];
  assert.deepEqual(Object.fromEntries(url.searchParams), { q: 'empty drawer', page_size: '8', license: 'cc0,by,by-sa', mature: 'false' });
  assert.match(opcoes.headers['User-Agent'], /^PerpetualMiner\//);
});

test('do pedido do Cartao so a consulta sai: os campos Frase, Termo e Contexto nao entram em nenhum pedido de busca', async () => {
  const pedido = umPedido();
  const busca = umaBusca({ openverse: openverseCom() });
  await busca.procurar({ ...pedido, consulta: 'empty drawer' });
  assert.deepEqual(busca.hosts(), OS_DOIS);
  assert.deepEqual(busca.chamadas.map(({ url }) => url.searchParams.get('q') ?? url.searchParams.get('gsrsearch')), ['empty drawer', 'empty drawer filetype:bitmap']);
  const enviado = busca.chamadas.map(({ url, opcoes }) => decodeURIComponent(`${url} ${JSON.stringify(opcoes)}`).replaceAll('+', ' ').toLowerCase()).join('\n');
  for (const privado of [pedido.frase, pedido.termo, pedido.contexto, 'search after']) assert.ok(!enviado.includes(privado.toLowerCase()), privado);
});

const COPIAS_DA_FRASE = {
  'a Frase inteira': [umPedido().frase, umPedido().frase],
  'a Frase com outra pontuacao e outras maiusculas': ['SHE gave up -- the search, after an hour!', umPedido().frase],
  'a Frase no meio de outras palavras': [`photo of ${umPedido().frase}`, umPedido().frase],
  'cinco palavras seguidas da Frase': ['up the search after an', umPedido().frase],
  'quase toda a Frase curta': ['mother has breast cancer', 'My mother has breast cancer.'],
  'a Frase com uma palavra enfiada no meio': ['she gave up the x search after an hour', umPedido().frase],
  'a Frase em outra ordem': ['after an hour the search she gave up', umPedido().frase],
  'tres quartos das palavras da Frase': ['mother has cancer', 'Mother has breast cancer.'],
  'uma Frase curta': ['he runs park', 'He runs.'],
  'uma Frase em russo': ['Мы опоздали на поезд', 'Мы опоздали на поезд.'],
  'uma Frase com outro apostrofo': ["i don't know", 'I don’t know'],
  'uma Frase entre aspas simples curvas': ['my mother has cancer', '‘My mother has cancer.’'],
  'uma Frase entre aspas simples retas': ['he runs', "'He runs.'"],
  'uma Frase sem o apostrofo dela': ['she doesnt know', 'She doesn’t know.'],
  'uma Frase com hifen invisivel': ['my mother has cancer', 'My mother has can\u00ADcer.'],
  'uma Frase com acento tonico em russo': ['мы опоздали на поезд', 'Мы опозда\u0301ли на по\u0301езд.'],
  'uma Frase que nao veio': ['empty drawer', undefined],
};

for (const [caso, [consulta, frase]] of Object.entries(COPIAS_DA_FRASE)) {
  test(`a consulta com ${caso} nao sai para a rede`, async () => {
    const busca = umaBusca();
    assert.deepEqual(await busca.procurar({ consulta, frase }), { falha: 'foto_nao_achada', nanos: 0 });
    assert.equal(busca.chamadas.length, 0);
  });
}

test('ate menos de tres quartos das palavras da Frase ainda sao uma consulta', async () => {
  const saiu = async (consulta, frase) => Boolean((await umaBusca().procurar({ consulta, frase })).fotos);
  assert.equal(await saiu('dog sleeping on a sofa', 'The dog sleeps on the sofa.'), true);
  assert.equal(await saiu('breast cancer patient mother', 'My mother has breast cancer.'), true);
});

test('a consulta sai sem aspas e sem hifen invisivel, e guarda o apostrofo de dentro da palavra', async () => {
  const busca = umaBusca();
  await busca.procurar(umaConsulta({ consulta: '‘Farmer’s empty dra\u00ADwer’' }));
  assert.equal(busca.chamadas[0].url.searchParams.get('q'), "farmer's empty drawer");
});

test('quatro palavras seguidas da Frase ainda sao uma consulta', async () => {
  assert.equal((await umaBusca().procurar(umaConsulta({ consulta: 'the search after an' }))).fotos.length, 1);
});

for (const consulta of ['', ' ?! ', undefined, 'a'.repeat(101)]) {
  test(`a consulta ${JSON.stringify(consulta)?.slice(0, 12)} nao sai para a rede`, async () => {
    const busca = umaBusca();
    assert.deepEqual(await busca.procurar({ consulta, frase: umPedido().frase }), { falha: 'foto_nao_achada', nanos: 0 });
    assert.equal(busca.chamadas.length, 0);
  });
}

const NAO_SERVEM = {
  'de licenca nao comercial': { license: 'by-nc', license_url: 'https://creativecommons.org/licenses/by-nc/2.0/' },
  'de licenca que proibe adaptar': { license: 'by-nd', license_url: 'https://creativecommons.org/licenses/by-nd/2.0/' },
  'com a pagina de outra licenca': { license: 'by', license_url: 'https://creativecommons.org/licenses/by-nc/2.0/' },
  'com a pagina de outra versao': { license_url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  'com a pagina da licenca em outro servidor': { license_url: 'https://fotos.invalid/licenses/by-sa/2.0/' },
  'de licenca desconhecida': { license: 'constructor' },
  'sem licenca': { license: null },
  'sem autor': { creator: null },
  'sem a pagina da licenca': { license_url: null },
  'sem a pagina da foto': { foreign_landing_url: null },
  'com a miniatura em outro servidor': { thumbnail: 'https://fotos.invalid/thumb.jpg' },
};

for (const [caso, extras] of Object.entries(NAO_SERVEM)) {
  test(`a foto do Openverse ${caso} fica de fora`, async () => {
    const { fotos } = await umaBusca({ openverse: openverseCom(doOpenverse(extras), doOpenverse({ title: 'A que serve' })) }).procurar(umaConsulta());
    assert.deepEqual(fotos.map(foto => foto.titulo), ['A que serve']);
  });
}

const OPENVERSE_SEM_FOTO = {
  'sem resultado': openverseCom(),
  'so com foto que nao serve': openverseCom(doOpenverse({ license: 'by-nc' })),
  'com o limite do dia acabado': responder({ detail: 'x' }, 429),
  'com erro 500': responder({}, 500),
  'com corpo que nao e JSON': async () => new Response('<html>'),
  'com JSON sem resultados': responder({}),
  'com a rede caida': queda,
  'sem resposta ate o prazo': semResposta,
};

for (const [caso, openverse] of Object.entries(OPENVERSE_SEM_FOTO)) {
  test(`Openverse ${caso}: o Commons entra de reserva`, async () => {
    const busca = umaBusca({ openverse });
    assert.deepEqual(await busca.procurar(umaConsulta()), {
      fotos: [{
        miniatura: NO_COMMONS,
        original: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Drawer.jpg',
        pagina: 'https://commons.wikimedia.org/wiki/File:Drawer.jpg',
        titulo: 'Drawer.jpg',
        autor: 'Autor & Filha',
        licenca: 'CC BY 4.0',
        paginaDaLicenca: 'https://creativecommons.org/licenses/by/4.0',
      }],
      nanos: 0,
    });
    assert.deepEqual(busca.hosts(), OS_DOIS);
  });
}

test('do Commons so saem fotos de licenca comercial, com autor, na ordem da busca', async () => {
  const paginas = [
    doCommons({ titulo: 'Segunda', index: 2, licenca: 'CC0', paginaDaLicenca: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en' }),
    doCommons({ titulo: 'Primeira', index: 1, licenca: 'CC BY-SA 3.0 de', paginaDaLicenca: 'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en' }),
    doCommons({ licenca: 'CC BY-NC 2.0', paginaDaLicenca: 'https://creativecommons.org/licenses/by-nc/2.0' }),
    doCommons({ licenca: 'CC BY-ND 2.0', paginaDaLicenca: 'https://creativecommons.org/licenses/by-nd/2.0' }),
    doCommons({ paginaDaLicenca: 'https://creativecommons.org/licenses/by-nc/4.0' }),
    doCommons({ licenca: 'CC BY 4.0 NC' }),
    doCommons({ licenca: 'CC BY 4.0-NC' }),
    doCommons({ licenca: 'CC BY 4.0 (non-commercial)' }),
    doCommons({ licenca: 'GFDL' }),
    doCommons({ licenca: '' }),
    doCommons({ autor: '<span> </span>' }),
    doCommons({ miniatura: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Drawer.jpg' }),
    { index: 9, title: 'File:Vazia.jpg' },
  ];
  const { fotos } = await umaBusca({ openverse: openverseCom(), commons: commonsCom(...paginas) }).procurar(umaConsulta());
  assert.deepEqual(fotos.map(({ titulo, licenca }) => [titulo, licenca]), [['Primeira.jpg', 'CC BY-SA 3.0 de'], ['Segunda.jpg', 'CC0']]);
});

for (const estragado of [null, 'x', { license: 'by', title: { toString: 1 } }]) {
  test(`o item estragado ${JSON.stringify(estragado)} do Openverse nao derruba a foto boa`, async () => {
    const busca = umaBusca({ openverse: openverseCom(estragado, doOpenverse()) });
    assert.deepEqual((await busca.procurar(umaConsulta())).fotos.map(foto => foto.titulo), ['Empty drawer']);
    assert.deepEqual(busca.hosts(), ['api.openverse.org']);
  });
}

for (const estragada of [null, { index: 0, imageinfo: [null] }, doCommons({ miniatura: 7 })]) {
  test(`a pagina estragada ${JSON.stringify(estragada)?.slice(0, 40)} do Commons nao derruba as fotos boas`, async () => {
    const commons = commonsCom(doCommons({ titulo: 'Segunda', index: 2 }), estragada, doCommons({ titulo: 'Primeira', index: 1 }));
    const { fotos } = await umaBusca({ openverse: openverseCom(), commons }).procurar(umaConsulta());
    assert.deepEqual(fotos.map(foto => foto.titulo), ['Primeira.jpg', 'Segunda.jpg']);
  });
}

const RESERVA_SEM_FOTO = {
  'nao acha nada': [responder({ batchcomplete: true }), 'foto_nao_achada'],
  'esta ocupado e responde 200 com erro': [responder({ error: { code: 'cirrussearch-too-busy-error' } }), 'fornecedor_fora'],
  'responde 500': [responder({}, 500), 'fornecedor_fora'],
  'cai': [queda, 'fornecedor_fora'],
  'nao responde ate o prazo': [semResposta, 'fornecedor_fora'],
};

for (const [caso, [commons, falha]] of Object.entries(RESERVA_SEM_FOTO)) {
  test(`o Commons ${caso}: a busca diz ${falha}, e continua de graca`, async () => {
    assert.deepEqual(await umaBusca({ openverse: queda, commons }).procurar(umaConsulta()), { falha, nanos: 0 });
  });
}

test('miniatura e so a do Openverse e a de 500 px do Commons, no host de hoje e no antigo', () => {
  assert.deepEqual([MINIATURA, NO_COMMONS, NO_COMMONS.replace('thumb.', 'upload.')].map(ehMiniatura), [true, true, true]);
  assert.equal(ehMiniatura(NO_COMMONS.replace('500px-Drawer.jpg', 'lossy-page1-500px-Drawer.tif.jpg')), true);
  const outras = [
    undefined,
    MINIATURA.replace('https', 'http'),
    `${MINIATURA}?url=https://fotos.invalid`,
    MINIATURA.replace('openverse.org', 'openverse.org.fotos.invalid'),
    NO_COMMONS.replace('500px', '3840px'),
    NO_COMMONS.replace('thumb.', 'outro.'),
    NO_COMMONS.replace('500px', '1500px'),
    NO_COMMONS.replace('500px', '9500px'),
    NO_COMMONS.replace('/thumb/', '/thumb/../../en/thumb/'),
    NO_COMMONS.replace('Drawer.jpg/', '..\\..\\..\\..\\en/'),
    'https://upload.wikimedia.org/wikipedia/commons/a/ab/Drawer.jpg',
  ];
  assert.deepEqual(outras.map(ehMiniatura), outras.map(() => false));
});
