'use strict';

const assert = require('assert');
const http = require('http');
const { ID_DA_EXTENSAO } = require('./ficha.js');
const { fichaDaPaginaPublica, lerFichaPublica, diferencasDaFichaPublica, nomesDasDiferencas } = require('./ficha-publica.js');
const { LINK, dadosDoItem, paginaDaLoja, respostaDe } = require('./apoio-de-testes.js');

const FICHA = {
  descricao: 'Descrição  • da loja.',
  resumo: 'Resumo da loja.',
  politica: 'https://exemplo.test/privacidade/',
  imagens: { icone: [{}], capturas: [{}, {}], promoPequena: [{}], promoGrande: [{}] },
};

function leOQueAPaginaTraz() {
  const publica = fichaDaPaginaPublica(paginaDaLoja());
  assert.deepStrictEqual(publica, { descricao: 'Descrição\n\n   • da loja.', resumo: 'Resumo da loja.', politica: 'https://exemplo.test/privacidade/', capturas: 2, icone: true, promoPequena: true, promoGrande: true });
}

function paginaQueNaoEntendeEErro() {
  assert.throws(() => fichaDaPaginaPublica('<html>sem bloco</html>'), /não traz o bloco de dados/);
  assert.throws(() => fichaDaPaginaPublica("<script>AF_initDataCallback({key: 'ds:0', hash: '1', data:{quebrado, sideChannel: {}});</script>"), /não é JSON/);
  assert.throws(() => fichaDaPaginaPublica(paginaDaLoja(), 'a'.repeat(32)), /não é a do item/, 'a página de outro item não vale');
  const semDescricao = dadosDoItem({ mexer: dados => { dados[6] = null; return dados; } });
  assert.throws(() => fichaDaPaginaPublica(paginaDaLoja(semDescricao)), /não traz a descrição/);
  const semResumo = dadosDoItem({ mexer: dados => { dados[0][6] = undefined; return dados; } });
  assert.throws(() => fichaDaPaginaPublica(paginaDaLoja(semResumo)), /não traz a descrição ou o resumo/);
}

function imagemSemLinkNaoConta() {
  const dados = dadosDoItem({ mexer: lista => { lista[5] = [[1, LINK], [1, null], [1, 'texto']]; lista[0][1] = ''; lista[0][5] = null; lista[0][16] = 'http://inseguro'; return lista; } });
  const publica = fichaDaPaginaPublica(paginaDaLoja(dados));
  assert.deepStrictEqual({ capturas: publica.capturas, icone: publica.icone, promoPequena: publica.promoPequena, promoGrande: publica.promoGrande }, { capturas: 1, icone: false, promoPequena: false, promoGrande: false });
  const semNada = dadosDoItem({ mexer: lista => { lista[5] = undefined; lista[33] = undefined; return lista; } });
  assert.deepStrictEqual({ capturas: fichaDaPaginaPublica(paginaDaLoja(semNada)).capturas, politica: fichaDaPaginaPublica(paginaDaLoja(semNada)).politica }, { capturas: 0, politica: '' });
}

async function pedeAPaginaDoItemEmPortugues() {
  const pedidos = [];
  const buscar = async (endereco, opcoes) => {
    pedidos.push({ endereco, opcoes });
    return respostaDe(paginaDaLoja());
  };
  const publica = await lerFichaPublica({ buscar, agora: () => 123 });
  assert.strictEqual(publica.resumo, 'Resumo da loja.');
  assert.strictEqual(pedidos[0].endereco, `https://chromewebstore.google.com/detail/${ID_DA_EXTENSAO}?hl=pt-BR&conferir=123`);
  assert.strictEqual(pedidos[0].opcoes.cache, 'no-store', 'sem cache');
  assert(pedidos[0].opcoes.signal instanceof AbortSignal, 'a leitura tem prazo');
  await assert.rejects(lerFichaPublica({ buscar: async () => respostaDe('', 429) }), /respondeu 429/);
  await assert.rejects(lerFichaPublica({ buscar: async () => { throw new Error('sem rede'); } }), /sem rede/);
}

async function lojaQueNaoRespondeNaoSeguraOCheck() {
  const servidor = http.createServer(() => {});
  await new Promise(resolver => servidor.listen(0, '127.0.0.1', resolver));
  const desistir = new Promise(resolver => { setTimeout(resolver, 3000, new Error('ainda esperando')).unref(); });
  try {
    const leitura = lerFichaPublica({ buscar: (endereco, opcoes) => fetch(`http://127.0.0.1:${servidor.address().port}`, opcoes), prazo: 100 }).then(() => null, falha => falha);
    const erro = await Promise.race([leitura, desistir]);
    assert.strictEqual(erro?.name, 'TimeoutError', String(erro));
  } finally {
    servidor.closeAllConnections();
    servidor.close();
  }
}

function cadaDiferencaTemOSeuNome() {
  const igual = fichaDaPaginaPublica(paginaDaLoja());
  assert.deepStrictEqual(diferencasDaFichaPublica(FICHA, igual), [], 'o espaço do texto não conta');
  const casos = [
    [{ descricao: 'Outra.' }, ['descricao']],
    [{ resumo: 'Outro.' }, ['resumo']],
    [{ politica: 'https://outro.test/' }, ['politica']],
    [{ capturas: 1 }, ['capturas']],
    [{ capturas: 3 }, ['capturas']],
    [{ icone: false }, ['icone']],
    [{ promoPequena: false }, ['promoPequena']],
    [{ promoGrande: false }, ['promoGrande']],
  ];
  for (const [troca, esperado] of casos) assert.deepStrictEqual(diferencasDaFichaPublica(FICHA, { ...igual, ...troca }), esperado, JSON.stringify(troca));
  assert.deepStrictEqual(nomesDasDiferencas(['descricao', 'capturas', 'promoGrande']), ['descrição', 'capturas de tela', 'imagem promocional grande']);
}

leOQueAPaginaTraz();
paginaQueNaoEntendeEErro();
imagemSemLinkNaoConta();
cadaDiferencaTemOSeuNome();
pedeAPaginaDoItemEmPortugues().then(lojaQueNaoRespondeNaoSeguraOCheck).then(() => console.log('ok test_ficha_publica'), erro => {
  console.error(erro);
  process.exit(1);
});
