'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

globalThis.PerpetualMiner = {};
globalThis.chrome = { storage: { local: { get() {}, set() {} }, onChanged: { addListener() {} } } };
globalThis.PerpetualMiner.textoDaVoz = id => id;
for (const arquivo of ['relato-filtro', 'mineracao-do-dia', 'ajustes-de-envio', 'atalhos', 'configuracao', 'relato-montagem', 'relato-envio']) require(`../lib/${arquivo}.js`);
const { RelatoMontagem, RelatoEnvio } = globalThis.PerpetualMiner;
const { RESULTADO } = RelatoEnvio;

const contrato = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'relato', 'contrato', 'exemplos.json'), 'utf8'));

function formaDe(valor) {
  if (Array.isArray(valor)) return 'lista';
  if (valor && typeof valor === 'object') return Object.fromEntries(Object.entries(valor).map(([chave, filho]) => [chave, formaDe(filho)]));
  return 'valor';
}

const { corpo: exemplo } = contrato.pedido;
const montado = RelatoMontagem.montar({
  instalacao: exemplo.instalacao,
  descricao: exemplo.descricao,
  origem: { tela: exemplo.publico.tela, por: exemplo.publico.por },
  ambiente: { versao: '5.0.1', idioma: 'pt-BR', tema: 'escuro', janela: { largura: 1, altura: 1 }, agente: 'Chrome/131.0.0.0 Windows' },
  fontes: {
    armazenamento: { pm_auto_miner_last_event: { at: 0, action: 'skip', reason: 'x', lang: 'en' } },
    envio: { etapa: 'x', terminouComo: 'x', cartoes: 0, falhas: 0, codigos: ['x'] },
    sync: { estado: 'x', codigo: 'x' },
  },
  agora: 0,
});
assert.deepStrictEqual(formaDe(montado), formaDe(exemplo), 'o relato que a extensão monta tem a forma do pedido do contrato');
assert.strictEqual(contrato.pedido.metodo, 'POST');
assert.strictEqual(contrato.pedido.caminho, RelatoEnvio.CAMINHO);
assert.strictEqual(exemplo.formato, RelatoMontagem.FORMATO);

const ESPERADO = {
  criado: { resultado: RESULTADO.ENVIADO, url: 'https://github.com/exemplo/PerpetualMiner/issues/123', repetido: false },
  repetido: { resultado: RESULTADO.ENVIADO, url: 'https://github.com/exemplo/PerpetualMiner/issues/123', repetido: true },
  emRevisao: { resultado: RESULTADO.EM_REVISAO },
  formato: { resultado: RESULTADO.RECUSADO },
  limite: { resultado: RESULTADO.LIMITE, tentarDepoisDe: 3600 },
  indisponivel: { resultado: RESULTADO.INDISPONIVEL },
};
assert.deepStrictEqual(Object.keys(contrato.respostas).sort(), Object.keys(ESPERADO).sort(), 'cada resposta do contrato tem o seu lugar aqui');

(async () => {
  for (const [nome, { status, corpo }] of Object.entries(contrato.respostas)) {
    const pedidos = [];
    const buscar = async (endereco, opcoes) => {
      pedidos.push({ endereco, opcoes });
      return { status, json: async () => { if (corpo === null) throw new Error('sem corpo'); return corpo; } };
    };
    const dito = await RelatoEnvio.criar({ buscar, endereco: 'https://relatos.exemplo.test' }).enviar(exemplo);
    assert.deepStrictEqual(dito, ESPERADO[nome], `a resposta ${nome} (${status})`);
    assert.strictEqual(pedidos[0].endereco, 'https://relatos.exemplo.test/relatos');
    assert.strictEqual(pedidos[0].opcoes.method, 'POST');
    assert.strictEqual(pedidos[0].opcoes.credentials, 'omit');
    assert.deepStrictEqual(JSON.parse(pedidos[0].opcoes.body), exemplo);
  }

  const semRede = await RelatoEnvio.criar({ buscar: async () => { throw new TypeError('Failed to fetch'); } }).enviar(exemplo);
  assert.deepStrictEqual(semRede, { resultado: RESULTADO.INDISPONIVEL }, 'sem rede');
  const deOutroLugar = await RelatoEnvio.criar({ buscar: async () => ({ status: 201, json: async () => ({ issue: 1, url: 'https://exemplo.test/x' }) }) }).enviar(exemplo);
  assert.strictEqual(deOutroLugar.url, null, 'só um endereço do GitHub vira link');

  console.log('ok: o contrato do relato tem um exemplo de cada resposta e a extensão o entende');
})();
