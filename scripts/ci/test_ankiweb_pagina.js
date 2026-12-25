'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { decidirAnkiWeb } = require('./publicacao-decisao.js');
const { executar, confirmarNoAr } = require('./publicar-no-ankiweb.js');
const { camposDoRepositorio, decodificarInformacao, lerPaginaPublica, diferencas, camposQueDiferemNaPagina } = require('./ankiweb-pagina.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const lerDoRepo = caminho => fs.readFileSync(path.join(RAIZ, caminho), 'utf8');
const NO_REPO = camposDoRepositorio(lerDoRepo);

const varint = numero => {
  const bytes = [];
  let resto = numero;
  while (resto >= 0x80) {
    bytes.push((resto % 0x80) | 0x80);
    resto = Math.floor(resto / 0x80);
  }
  return Buffer.from([...bytes, resto]);
};
const comTamanho = (numero, conteudo) => Buffer.concat([varint(numero * 8 + 2), varint(conteudo.length), conteudo]);
const texto = (numero, valor) => comTamanho(numero, Buffer.from(valor, 'utf8'));

function respostaDoAnkiWeb(pagina, { extras = [] } = {}) {
  const interno = Buffer.concat([texto(5, pagina.titulo), texto(6, pagina.tags), varint(7 * 8), varint(195707), texto(9, pagina.descricao), texto(11, 'versões'), texto(12, pagina.suporte), varint(13 * 8), varint(1), ...extras]);
  return new Uint8Array(comTamanho(1, interno));
}

const comoServeOAnkiWeb = pagina => ({
  titulo: pagina.titulo,
  tags: ` ${pagina.tags} `,
  suporte: pagina.suporte,
  descricao: `\n${pagina.descricao.replace(/<a href=/g, '<a rel="noopener noreferrer" href=')}`,
});

function leituraDoProtobuf() {
  const pagina = decodificarInformacao(respostaDoAnkiWeb(NO_REPO));
  assert.deepStrictEqual(pagina, { titulo: NO_REPO.titulo, tags: NO_REPO.tags, descricao: NO_REPO.descricao, suporte: NO_REPO.suporte });
  assert.throws(() => decodificarInformacao(respostaDoAnkiWeb(NO_REPO).subarray(0, 40)), /cortado|não traz/);
  assert.throws(() => decodificarInformacao(new Uint8Array()), /não traz a página/);
  const semSuporte = Buffer.concat([texto(5, 'a'), texto(6, 'b'), texto(9, 'c')]);
  assert.throws(() => decodificarInformacao(new Uint8Array(comTamanho(1, semSuporte))), /não traz página de suporte/, 'campo que sumiu da resposta não vira texto vazio');
  assert.strictEqual(decodificarInformacao(respostaDoAnkiWeb({ ...NO_REPO, titulo: 'Título · ç' })).titulo, 'Título · ç', 'UTF-8 inteiro');
}

function oQueOAnkiWebMudaNaoEDiferenca() {
  assert.deepStrictEqual(diferencas(NO_REPO, comoServeOAnkiWeb(NO_REPO)), [], 'rel nos links, quebra de linha no começo e espaços nas tags são do AnkiWeb, não do repositório');
  assert.deepStrictEqual(diferencas({ ...NO_REPO, tags: 'mining english russian' }, comoServeOAnkiWeb(NO_REPO)), [], 'a ordem das tags não importa');
  assert.deepStrictEqual(diferencas({ ...NO_REPO, descricao: `<!-- do repositório -->\n${NO_REPO.descricao}` }, comoServeOAnkiWeb(NO_REPO)), [], 'comentário HTML só do repositório');
  const lerComComentario = caminho => (caminho.endsWith('.html') ? `<!-- do repositório -->\n${lerDoRepo(caminho)}` : lerDoRepo(caminho));
  assert.strictEqual(camposDoRepositorio(lerComComentario).descricao, NO_REPO.descricao, 'o comentário HTML do repositório não vai para o formulário');
  const servida = comoServeOAnkiWeb(NO_REPO);
  assert.deepStrictEqual(diferencas(NO_REPO, { ...servida, descricao: servida.descricao.split('\n').join('\n\n') }), [], 'linhas em branco entre os blocos: o AnkiWeb no ar serve a descrição com outras quebras de linha que o pagina.html');
}

function cadaCampoQueMudaApareceComONome() {
  const serve = comoServeOAnkiWeb(NO_REPO);
  assert.deepStrictEqual(diferencas(NO_REPO, { ...serve, titulo: 'PerpetualMiner' }), ['título']);
  assert.deepStrictEqual(diferencas(NO_REPO, { ...serve, tags: 'english russian' }), ['tags']);
  assert.deepStrictEqual(diferencas(NO_REPO, { ...serve, suporte: 'https://x' }), ['página de suporte']);
  assert.deepStrictEqual(diferencas(NO_REPO, { ...serve, descricao: serve.descricao.replace('Needs', 'Precisa') }), ['descrição'], 'uma palavra a menos na descrição já é diferença');
  assert.deepStrictEqual(diferencas(NO_REPO, { titulo: '', tags: '', suporte: '', descricao: '' }), ['título', 'tags', 'página de suporte', 'descrição']);
}

async function lerAPaginaPublica() {
  const pedidos = [];
  const buscar = async (url, opcoes) => {
    pedidos.push({ url, opcoes });
    return { ok: true, status: 200, arrayBuffer: async () => respostaDoAnkiWeb(comoServeOAnkiWeb(NO_REPO)).buffer };
  };
  const pagina = await lerPaginaPublica({ buscar, agora: () => 123 });
  assert.strictEqual(pedidos[0].url, 'https://ankiweb.net/svc/shared/item-info?sharedId=1108882947&conferir=123');
  assert.strictEqual(pedidos[0].opcoes.cache, 'no-store', 'o AnkiWeb manda max-age=600: sem isso a leitura logo depois do envio é a velha');
  assert.deepStrictEqual(diferencas(NO_REPO, pagina), []);
  await assert.rejects(lerPaginaPublica({ buscar: async () => ({ ok: false, status: 503 }) }), /respondeu 503/);
  const comoEsta = pagina => async () => ({ ok: true, status: 200, arrayBuffer: async () => respostaDoAnkiWeb(comoServeOAnkiWeb(pagina)).buffer });
  assert.deepStrictEqual(await camposQueDiferemNaPagina({ lerArquivo: lerDoRepo, buscar: comoEsta(NO_REPO) }), [], 'a página no ar é a do repositório');
  assert.deepStrictEqual(await camposQueDiferemNaPagina({ lerArquivo: lerDoRepo, buscar: comoEsta({ ...NO_REPO, titulo: 'outro' }) }), ['título'], 'a página no ar mudou à mão: o repositório vence');
}

function decidirPeloTexto() {
  const base = { naMain: '0.4.58', noAnkiWeb: '0.4.58' };
  const soTexto = decidirAnkiWeb({ ...base, camposDiferentes: ['descrição'] });
  assert.strictEqual(soTexto.publicar, true, 'mesma versão, texto diferente: reenvia');
  assert.strictEqual(soTexto.soTexto, true);
  assert.match(soTexto.motivo, /texto diferente do repositório \(descrição\)/);
  assert.strictEqual(decidirAnkiWeb({ ...base, camposDiferentes: [] }).publicar, false, 'mesma versão, mesmo texto: nada');
  assert.strictEqual(decidirAnkiWeb({ naMain: '0.4.57', noAnkiWeb: '0.4.58', camposDiferentes: ['tags'] }).publicar, false, 'o AnkiWeb à frente da main não é sobrescrito nem pelo texto');
  assert.strictEqual(decidirAnkiWeb({ naMain: '0.4.59', noAnkiWeb: '0.4.58', camposDiferentes: ['tags'] }).soTexto, undefined, 'versão nova: é envio de versão, não só de texto');
}

function mundo({ diferentes = [['descrição']], verde = { ok: true, mensagem: '' }, leituraDoTexto } = {}) {
  const feito = { chamadas: [], leituras: 0, avisos: [] };
  const ambiente = {
    lerConfiguracao: () => 'VERSAO = "0.4.58"\n',
    versaoNoAnkiWeb: async () => ({ versao: '0.4.58' }),
    camposDiferentes: leituraDoTexto || (async () => diferentes[Math.min(feito.leituras++, diferentes.length - 1)]),
    registrar: linha => feito.avisos.push(linha),
    verde: () => verde,
    mascarar: () => {},
    empacotar: () => feito.chamadas.push('empacotar'),
    enviar: async () => {
      feito.chamadas.push('enviar');
      return { enviado: true };
    },
    dormir: async () => feito.chamadas.push('dormir'),
    guardarOArquivoDoAnkiWeb: () => feito.chamadas.push('guardar'),
  };
  return { ambiente, feito };
}
const ENV = { ANKIWEB_USUARIO: 'u', ANKIWEB_SENHA: 's' };

async function soOTextoMudouReenviaEEspera() {
  const { ambiente, feito } = mundo({ diferentes: [['descrição'], ['descrição'], [], []] });
  const resultado = await executar({ env: ENV, ensaio: false, ambiente });
  assert.deepStrictEqual(feito.chamadas, ['empacotar', 'enviar', 'dormir', 'guardar'], 'reenvia o arquivo da mesma versão e só termina quando a página pública mostra o texto novo');
  assert.strictEqual(resultado.publicou, true);
  assert.strictEqual(resultado.soTexto, true);
}

async function textoIgualNaoEnviaNada() {
  const { ambiente, feito } = mundo({ diferentes: [[]] });
  const resultado = await executar({ env: {}, ensaio: false, ambiente });
  assert.strictEqual(resultado.publicou, false);
  assert.deepStrictEqual(feito.chamadas, ['guardar'], 'sem diferença só guarda o arquivo do AnkiWeb, como antes');
}

async function semLerOTextoNaoInventaEnvio() {
  const { ambiente, feito } = mundo({ leituraDoTexto: async () => { throw new Error('respondeu 503'); } });
  const resultado = await executar({ env: {}, ensaio: false, ambiente });
  assert.strictEqual(resultado.publicou, false, 'não leu o texto: não reenvia por palpite (o check diz "não deu para conferir")');
  assert(feito.avisos.some(linha => /não li o texto da página pública do AnkiWeb: respondeu 503/.test(linha)));
}

async function textoSemVerdeNaoEnvia() {
  const { ambiente, feito } = mundo({ verde: { ok: false, mensagem: 'sem tag verde' } });
  const resultado = await executar({ env: ENV, ensaio: false, ambiente });
  assert.strictEqual(resultado.publicou, false);
  assert.match(resultado.motivo, /não está verde/);
  assert(!feito.chamadas.includes('enviar'));
}

async function envioQueNaoMudaOTextoFalhaDizendoOCampo() {
  const { ambiente } = mundo({ diferentes: [['tags']] });
  await assert.rejects(confirmarNoAr({ versao: '0.4.58', ambiente }), /com o texto do repositório \(última leitura: 0\.4\.58, mas o texto da página ainda difere do repositório em: tags\)/);
}

function oTextoDoLeiaMeEOMesmoDoRepositorio() {
  const leiame = lerDoRepo('docs/ankiweb/LEIA-ME.md');
  for (const valor of [NO_REPO.titulo, NO_REPO.suporte, NO_REPO.tags.split(' ').join('`, `'), NO_REPO.licenca]) assert(leiame.includes(valor), `docs/ankiweb/LEIA-ME.md deixou de dizer "${valor}", que está em docs/ankiweb/campos.json`);
}

(async () => {
  leituraDoProtobuf();
  oQueOAnkiWebMudaNaoEDiferenca();
  cadaCampoQueMudaApareceComONome();
  await lerAPaginaPublica();
  decidirPeloTexto();
  await soOTextoMudouReenviaEEspera();
  await textoIgualNaoEnviaNada();
  await semLerOTextoNaoInventaEnvio();
  await textoSemVerdeNaoEnvia();
  await envioQueNaoMudaOTextoFalhaDizendoOCampo();
  oTextoDoLeiaMeEOMesmoDoRepositorio();
  console.log('ankiweb-pagina: ok');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
