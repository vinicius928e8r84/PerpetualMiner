'use strict';

const assert = require('assert');
const { EventEmitter } = require('events');
const { escreverSemMostrar, apagarAoInterromper } = require('./roteiros/931-sigilo');

const SEGREDO = 'ana.teste@example.com';

async function oValorQueOCampoRecusaNaoSaiNoErro() {
  const campo = { fill: async valor => { throw new Error(`locator.fill: Timeout 30000ms exceeded.\nCall log:\n  - fill("${valor}")`); } };
  await assert.rejects(escreverSemMostrar(campo, SEGREDO, 'o e-mail'), erro => {
    assert.ok(!erro.message.includes(SEGREDO), `a mensagem não traz o valor: ${erro.message}`);
    assert.ok(!String(erro.stack).includes(SEGREDO), 'a pilha não traz o valor');
    assert.strictEqual(erro.cause, undefined, 'o erro do Playwright, com o valor, não vai junto');
    assert.match(erro.message, /o e-mail/);
    return true;
  });
}

async function oCampoQueAceitaRecebeOValor() {
  const escritos = [];
  await escreverSemMostrar({ fill: async valor => { escritos.push(valor); } }, SEGREDO, 'o e-mail');
  assert.deepStrictEqual(escritos, [SEGREDO]);
}

function processoDeMentira() {
  const processo = new EventEmitter();
  processo.saidas = [];
  processo.exit = codigo => processo.saidas.push(codigo);
  return processo;
}

async function interromper(sinal, { fecharFalha = false } = {}) {
  const processo = processoDeMentira();
  const ordem = [];
  apagarAoInterromper({
    processo,
    fechar: async () => {
      ordem.push('fechar');
      if (fecharFalha) throw new Error('o navegador já tinha morrido');
    },
    apagar: () => ordem.push('apagar'),
  });
  processo.emit(sinal);
  await new Promise(fim => setImmediate(fim));
  return { ordem, saidas: processo.saidas };
}

async function ctrlCFechaOPerfilEApagaAPasta() {
  assert.deepStrictEqual(await interromper('SIGINT'), { ordem: ['fechar', 'apagar'], saidas: [130] });
}

async function sigtermTambemApaga() {
  assert.deepStrictEqual(await interromper('SIGTERM'), { ordem: ['fechar', 'apagar'], saidas: [143] });
}

async function apagaMesmoComONavegadorJaFechado() {
  assert.deepStrictEqual(await interromper('SIGINT', { fecharFalha: true }), { ordem: ['fechar', 'apagar'], saidas: [130] });
}

(async () => {
  for (const teste of [oValorQueOCampoRecusaNaoSaiNoErro, oCampoQueAceitaRecebeOValor, ctrlCFechaOPerfilEApagaAPasta, sigtermTambemApaga, apagaMesmoComONavegadorJaFechado]) {
    await teste();
    console.log(`ok: ${teste.name}`);
  }
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
