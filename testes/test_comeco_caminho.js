'use strict';

const assert = require('assert');

require('../lib/contexto.js');
require('../lib/filtro-das-frases.js');
require('../lib/comeco-caminho.js');

const { ComecoCaminho } = globalThis.PerpetualMiner;
const { PASSO, SITUACAO, LEMBRETE, CHAVE, ID_DO_CARTAO_PRONTO } = ComecoCaminho;
const { FEITO, AGORA_NAO, FALTA, ESPERANDO } = SITUACAO;

const ORDEM = ['cartao-pronto', 'nivel', 'anki', 'conexao', 'cartao-no-anki', 'ia', 'meu-cartao'];

const NADA = Object.freeze({
  cartaoRespondido: false,
  nivelEscolhido: false,
  conexaoRespondeu: false,
  conexaoPareada: false,
  cartaoNoAnki: false,
  planoAtivo: false,
  chaveConferida: false,
  primeiroCartaoDaPessoa: false,
});

const REAL_DE_CADA_PASSO = [
  { cartaoRespondido: true },
  { nivelEscolhido: true },
  { conexaoRespondeu: true },
  { conexaoPareada: true },
  { cartaoNoAnki: true },
  { planoAtivo: true },
  { primeiroCartaoDaPessoa: true },
];

const feitosAte = quantos => Object.assign({}, NADA, ...REAL_DE_CADA_PASSO.slice(0, quantos));
const situacoes = decisao => ORDEM.map(passo => decisao.passos[passo]);

function mundo(inicial = {}) {
  const disco = structuredClone(inicial);
  const gravacoes = [];
  let fila = Promise.resolve();
  const depois = () => new Promise(resolver => setImmediate(resolver));
  const armazenamento = {
    async get(padroes) {
      const lido = {};
      for (const [chave, padrao] of Object.entries(padroes)) lido[chave] = structuredClone(chave in disco ? disco[chave] : padrao);
      await depois();
      return lido;
    },
    async set(novos) {
      await depois();
      gravacoes.push(Object.keys(novos));
      Object.assign(disco, structuredClone(novos));
    },
  };
  const trancas = [];
  const tranca = (nome, fazer) => {
    trancas.push(nome);
    const vez = fila.then(fazer);
    fila = vez.catch(() => {});
    return vez;
  };
  const abrirAba = () => ComecoCaminho.criar({ armazenamento, tranca });
  return { disco, gravacoes, trancas, armazenamento, abrirAba };
}

const testes = {
  'os 7 passos na ordem aprovada'() {
    assert.deepStrictEqual(Object.values(PASSO), ORDEM);
  },

  'sem nada feito abre no primeiro Cartão e não há lembrete'() {
    const decisao = ComecoCaminho.decidir(NADA, {});
    assert.strictEqual(decisao.mostrar, true);
    assert.strictEqual(decisao.abrirEm, 'cartao-pronto');
    assert.strictEqual(decisao.anterior, null);
    assert.strictEqual(decisao.lembrete, LEMBRETE.NENHUM);
    assert.deepStrictEqual(situacoes(decisao), ORDEM.map(() => FALTA));
  },

  async 'fechar e reabrir depois de cada um dos 7 passos abre no seguinte'() {
    for (let quantos = 1; quantos <= ORDEM.length; quantos += 1) {
      const m = mundo();
      await m.abrirAba().registrar(feitosAte(quantos));
      const reaberta = m.abrirAba();
      const guardado = await reaberta.ler();
      const decisao = ComecoCaminho.decidir(NADA, guardado);
      assert.strictEqual(decisao.abrirEm, ORDEM[quantos] || null, `depois de ${quantos} passos`);
      assert.deepStrictEqual(situacoes(decisao).slice(0, quantos), Array(quantos).fill(FEITO), `${quantos} feitos`);
      assert.strictEqual(decisao.esperando, false);
    }
  },

  'quem tem os passos feitos pelo estado real não os vê'() {
    for (let quantos = 1; quantos <= ORDEM.length; quantos += 1) {
      assert.strictEqual(ComecoCaminho.decidir(feitosAte(quantos), {}).abrirEm, ORDEM[quantos] || null);
    }
  },

  'sem resposta da Conexão a tela espera, sem dizer que falta'() {
    const semResposta = { ...feitosAte(2), conexaoRespondeu: null, conexaoPareada: false };
    const decisao = ComecoCaminho.decidir(semResposta, {});
    assert.deepStrictEqual(situacoes(decisao).slice(2, 4), [ESPERANDO, ESPERANDO]);
    assert.strictEqual(decisao.passos.ia, ESPERANDO);
    assert.strictEqual(decisao.abrirEm, null);
    assert.strictEqual(decisao.esperando, true);
    assert.strictEqual(decisao.lembrete, LEMBRETE.NENHUM);
  },

  'sem resposta da Conexão os passos de antes continuam abrindo'() {
    const decisao = ComecoCaminho.decidir({ ...NADA, conexaoRespondeu: null }, {});
    assert.strictEqual(decisao.abrirEm, 'cartao-pronto');
    assert.strictEqual(decisao.esperando, false);
  },

  'plano ou chave ainda não lidos não viram falta'() {
    for (const campo of ['planoAtivo', 'chaveConferida']) {
      const decisao = ComecoCaminho.decidir({ ...feitosAte(5), [campo]: null }, {});
      assert.strictEqual(decisao.passos.ia, ESPERANDO, campo);
      assert.strictEqual(decisao.lembrete, LEMBRETE.NENHUM, campo);
    }
    assert.strictEqual(ComecoCaminho.decidir({ ...feitosAte(5), planoAtivo: null, chaveConferida: true }, {}).passos.ia, FEITO);
  },

  async 'não saber não apaga o que já foi feito'() {
    const m = mundo();
    const aba = m.abrirAba();
    await aba.registrar(feitosAte(6));
    const antes = structuredClone(m.disco[CHAVE]);
    await aba.registrar({ conexaoRespondeu: null, conexaoPareada: null, planoAtivo: null, chaveConferida: null });
    assert.deepStrictEqual(m.disco[CHAVE], antes);
  },

  async 'Anki fechado hoje e login que acabou não fazem recomeçar'() {
    const m = mundo();
    await m.abrirAba().registrar(feitosAte(6));
    const hoje = { ...feitosAte(6), conexaoRespondeu: false, planoAtivo: false };
    await m.abrirAba().registrar(hoje);
    const decisao = ComecoCaminho.decidir(hoje, await m.abrirAba().ler());
    assert.deepStrictEqual(situacoes(decisao).slice(0, 6), Array(6).fill(FEITO));
    assert.strictEqual(decisao.abrirEm, 'meu-cartao');
    assert.deepStrictEqual(decisao.caidos, ['anki', 'ia']);
    assert.strictEqual(decisao.lembrete, LEMBRETE.NENHUM);
  },

  async 'navegador que perdeu o pareamento aparece caído, não como quem nunca ligou'() {
    const m = mundo();
    await m.abrirAba().registrar(feitosAte(5));
    const agora = { ...feitosAte(5), conexaoPareada: false };
    const decisao = ComecoCaminho.decidir(agora, await m.abrirAba().ler());
    assert.strictEqual(decisao.passos.conexao, FEITO);
    assert.deepStrictEqual(decisao.caidos, ['conexao']);
    const nunca = ComecoCaminho.decidir(agora, {});
    assert.strictEqual(nunca.passos.conexao, FALTA);
    assert.deepStrictEqual(nunca.caidos, []);
  },

  async 'Agora não no Anki pula o que depende dele e o lembrete diz que falta o Anki'() {
    const m = mundo();
    const aba = m.abrirAba();
    await aba.registrar(feitosAte(2));
    await aba.agoraNao(PASSO.ANKI);
    const decisao = ComecoCaminho.decidir(feitosAte(2), await m.abrirAba().ler());
    assert.deepStrictEqual(situacoes(decisao), [FEITO, FEITO, AGORA_NAO, AGORA_NAO, AGORA_NAO, AGORA_NAO, AGORA_NAO]);
    assert.strictEqual(decisao.abrirEm, null);
    assert.strictEqual(decisao.lembrete, LEMBRETE.ANKI);
  },

  async 'Agora não na IA vale só para a IA e o lembrete diz que falta a IA'() {
    const m = mundo();
    const aba = m.abrirAba();
    await aba.registrar(feitosAte(5));
    await aba.agoraNao(PASSO.IA);
    const decisao = ComecoCaminho.decidir(feitosAte(5), await aba.ler());
    assert.deepStrictEqual(situacoes(decisao).slice(4), [FEITO, AGORA_NAO, AGORA_NAO]);
    assert.strictEqual(decisao.abrirEm, null);
    assert.strictEqual(decisao.lembrete, LEMBRETE.IA);
  },

  async 'Agora não no Nível segue para o Anki'() {
    const m = mundo();
    const aba = m.abrirAba();
    await aba.agoraNao(PASSO.NIVEL);
    const decisao = ComecoCaminho.decidir(feitosAte(1), await aba.ler());
    assert.strictEqual(decisao.passos.nivel, AGORA_NAO);
    assert.strictEqual(decisao.abrirEm, 'anki');
  },

  async 'feito vence Agora não'() {
    const m = mundo();
    const aba = m.abrirAba();
    await aba.agoraNao(PASSO.ANKI);
    const decisao = ComecoCaminho.decidir(feitosAte(5), await aba.ler());
    assert.deepStrictEqual(situacoes(decisao).slice(2, 5), [FEITO, FEITO, FEITO]);
    assert.strictEqual(decisao.abrirEm, 'ia');
  },

  async 'só os passos que podem ficar para depois aceitam Agora não'() {
    const m = mundo();
    for (const passo of [PASSO.CARTAO_PRONTO, PASSO.CARTAO_NO_ANKI, PASSO.MEU_CARTAO, 'qualquer']) await m.abrirAba().agoraNao(passo);
    assert.strictEqual(m.disco[CHAVE], undefined);
  },

  async 'o lembrete ocultado some para sempre, mesmo quando muda o que falta'() {
    const m = mundo();
    const aba = m.abrirAba();
    await aba.agoraNao(PASSO.ANKI);
    await aba.ocultarLembrete();
    assert.strictEqual(ComecoCaminho.decidir(NADA, await m.abrirAba().ler()).lembrete, LEMBRETE.NENHUM);
    assert.strictEqual(ComecoCaminho.decidir(feitosAte(5), await m.abrirAba().ler()).lembrete, LEMBRETE.NENHUM);
  },

  'quem nunca começou não recebe lembrete'() {
    assert.strictEqual(ComecoCaminho.decidir(NADA, {}).lembrete, LEMBRETE.NENHUM);
  },

  async 'Voltar anda só pelas telas vistas e não desfaz nada'() {
    const m = mundo();
    const aba = m.abrirAba();
    await aba.registrar(feitosAte(5));
    for (const passo of [PASSO.CARTAO_PRONTO, PASSO.NIVEL, PASSO.IA]) await aba.ver(passo);
    const guardado = await aba.ler();
    const antes = structuredClone(m.disco);
    assert.strictEqual(ComecoCaminho.passoAnterior(PASSO.IA, guardado), 'nivel');
    assert.strictEqual(ComecoCaminho.passoAnterior(PASSO.NIVEL, guardado), 'cartao-pronto');
    assert.strictEqual(ComecoCaminho.passoAnterior(PASSO.CARTAO_PRONTO, guardado), null);
    assert.strictEqual(ComecoCaminho.passoAnterior('qualquer', guardado), null);
    assert.strictEqual(ComecoCaminho.decidir(feitosAte(5), guardado).anterior, 'nivel');
    assert.deepStrictEqual(m.disco, antes);
  },

  async 'a nota dada fica guardada e responde o primeiro Cartão'() {
    const m = mundo();
    await m.abrirAba().darNota(3);
    const guardado = await m.abrirAba().ler();
    assert.strictEqual(guardado[CHAVE].nota, 3);
    assert.strictEqual(ComecoCaminho.decidir(NADA, guardado).abrirEm, 'nivel');
    for (const errada of [0, 5, '3', null]) await m.abrirAba().darNota(errada);
    assert.strictEqual(m.disco[CHAVE].nota, 3);
  },

  'quem concluiu a Boas-vindas ou já enviou Cartão não vê o começo novo'() {
    const jaUsam = [
      { pm_boas_vindas: { concluida: true } },
      { pm_boas_vindas: { concluida: false, primeiroEnvio: { chegou: true } } },
      { frases: [{ id: 1 }, { id: 2, status: 'exported' }] },
    ];
    for (const guardado of jaUsam) {
      const decisao = ComecoCaminho.decidir(NADA, guardado);
      assert.strictEqual(decisao.mostrar, false, JSON.stringify(guardado));
      assert.strictEqual(decisao.abrirEm, null);
      assert.strictEqual(decisao.lembrete, LEMBRETE.NENHUM);
    }
  },

  async 'quem já usa continua assim depois de apagar as Frases enviadas'() {
    const m = mundo({ frases: [{ id: 2, status: 'exported' }] });
    await m.abrirAba().registrar(NADA);
    m.disco.frases = [];
    assert.strictEqual(ComecoCaminho.decidir(NADA, await m.abrirAba().ler()).mostrar, false);
  },

  async 'quem começou o começo novo e enviou uma Frase continua nele'() {
    const m = mundo();
    await m.abrirAba().darNota(4);
    m.disco.frases = [{ id: 1, status: 'exported' }];
    await m.abrirAba().registrar(feitosAte(7));
    assert.strictEqual(ComecoCaminho.decidir(feitosAte(7), await m.abrirAba().ler()).mostrar, true);
  },

  'quem parou nos 9 passos entra no primeiro que falta, com o Agora não que já deu'() {
    const guardado = { pm_boas_vindas: { agoraNao: ['conta', 'ia', 'nivel'], concluida: false } };
    const decisao = ComecoCaminho.decidir(feitosAte(1), guardado);
    assert.strictEqual(decisao.mostrar, true);
    assert.strictEqual(decisao.passos.nivel, AGORA_NAO);
    assert.strictEqual(decisao.passos.ia, AGORA_NAO);
    assert.strictEqual(decisao.abrirEm, 'anki');
    assert.strictEqual(decisao.lembrete, LEMBRETE.ANKI);
  },

  'o lembrete que a pessoa já ocultou nos 9 passos não volta'() {
    const guardado = { pm_boas_vindas: { concluida: false, lembreteOculto: true } };
    assert.strictEqual(ComecoCaminho.decidir(NADA, guardado).lembrete, LEMBRETE.NENHUM);
  },

  async 'pm_boas_vindas é lido e nunca gravado'() {
    const antigo = { agoraNao: ['ia'], concluida: false };
    const m = mundo({ pm_boas_vindas: antigo });
    const aba = m.abrirAba();
    await aba.registrar(feitosAte(7));
    await aba.darNota(1);
    await aba.ver(PASSO.NIVEL);
    await aba.agoraNao(PASSO.ANKI);
    await aba.ocultarLembrete();
    assert.deepStrictEqual(m.disco.pm_boas_vindas, antigo);
    assert.deepStrictEqual([...new Set(m.gravacoes.flat())], ['pm_comeco']);
  },

  async 'valor estragado não quebra e é consertado na gravação'() {
    for (const estragado of ['texto', 7, null, [], { nota: 'x', vistos: 'nivel', agoraNao: {}, jaFeitos: [1, 'anki', 'anki'], lembreteOculto: 'sim', jaUsava: 1 }]) {
      const m = mundo({ pm_comeco: estragado, pm_boas_vindas: 'texto', frases: 'texto' });
      const decisao = ComecoCaminho.decidir(NADA, await m.abrirAba().ler());
      assert.strictEqual(decisao.mostrar, true, JSON.stringify(estragado));
      await m.abrirAba().darNota(2);
      assert.strictEqual(m.disco[CHAVE].nota, 2);
      assert.strictEqual(m.disco[CHAVE].lembreteOculto, false);
      assert.strictEqual(m.disco[CHAVE].jaUsava, false);
      assert.ok(Array.isArray(m.disco[CHAVE].vistos));
    }
    assert.strictEqual(ComecoCaminho.decidir(NADA, { frases: [null], pm_boas_vindas: { agoraNao: 'ia' } }).mostrar, true);
  },

  async 'duas abas gravando juntas não perdem escrita'() {
    const m = mundo();
    const uma = m.abrirAba();
    const outra = m.abrirAba();
    await Promise.all([
      uma.darNota(3),
      outra.agoraNao(PASSO.NIVEL),
      uma.ver(PASSO.CARTAO_PRONTO),
      outra.ver(PASSO.NIVEL),
      uma.registrar(feitosAte(4)),
      outra.ocultarLembrete(),
      outra.agoraNao(PASSO.IA),
    ]);
    assert.deepStrictEqual(m.disco[CHAVE], {
      nota: 3,
      vistos: ['cartao-pronto', 'nivel'],
      agoraNao: ['nivel', 'ia'],
      jaFeitos: ['cartao-pronto', 'nivel', 'anki', 'conexao'],
      lembreteOculto: true,
      jaUsava: false,
    });
    assert.deepStrictEqual([...new Set(m.trancas)], ['pm-comeco']);
    const lidas = [await uma.ler(), await outra.ler()];
    assert.deepStrictEqual(ComecoCaminho.decidir(NADA, lidas[0]), ComecoCaminho.decidir(NADA, lidas[1]));
  },

  async 'dois cliques iguais gravam uma vez'() {
    const m = mundo();
    const aba = m.abrirAba();
    await Promise.all([aba.agoraNao(PASSO.ANKI), aba.agoraNao(PASSO.ANKI)]);
    await Promise.all([aba.ver(PASSO.ANKI), aba.ver(PASSO.ANKI)]);
    assert.strictEqual(m.gravacoes.length, 2);
    assert.deepStrictEqual(m.disco[CHAVE].agoraNao, ['anki']);
  },

  async 'uma gravação que falha não trava a seguinte'() {
    const m = mundo();
    const gravar = m.armazenamento.set;
    m.armazenamento.set = async () => { m.armazenamento.set = gravar; throw new Error('disco cheio'); };
    const aba = m.abrirAba();
    const [primeira, segunda] = await Promise.allSettled([aba.darNota(1), aba.ocultarLembrete()]);
    assert.strictEqual(primeira.status, 'rejected');
    assert.strictEqual(segunda.status, 'fulfilled');
    assert.strictEqual(m.disco[CHAVE].lembreteOculto, true);
  },

  async 'a mesma entrega do Cartão pronto pedida duas vezes é uma só'() {
    const m = mundo();
    const uma = ComecoCaminho.entregaDoCartaoPronto(feitosAte(4), await m.abrirAba().ler());
    const outra = ComecoCaminho.entregaDoCartaoPronto(feitosAte(4), await m.abrirAba().ler());
    assert.deepStrictEqual(uma, { id: ID_DO_CARTAO_PRONTO });
    assert.deepStrictEqual(outra, uma);
    assert.strictEqual(ID_DO_CARTAO_PRONTO, 'perpetualminer-cartao-pronto');
  },

  async 'o Cartão pronto só é entregue com a Conexão ligada agora e uma vez confirmado não volta'() {
    for (const estado of [NADA, feitosAte(3), { ...feitosAte(4), conexaoRespondeu: null }, feitosAte(5)]) {
      assert.strictEqual(ComecoCaminho.entregaDoCartaoPronto(estado, {}), null);
    }
    const m = mundo();
    await m.abrirAba().registrar(feitosAte(5));
    assert.strictEqual(ComecoCaminho.entregaDoCartaoPronto(feitosAte(4), await m.abrirAba().ler()), null);
  },
  async 'quem já usa continua fora do começo novo, seja qual for a primeira gravação'() {
    const jaUsam = [{ pm_boas_vindas: { concluida: true } }, { frases: [{ id: 2, status: 'exported' }] }];
    const primeiras = {
      ver: aba => aba.ver(PASSO.CARTAO_PRONTO),
      darNota: aba => aba.darNota(3),
      agoraNao: aba => aba.agoraNao(PASSO.ANKI),
      ocultarLembrete: aba => aba.ocultarLembrete(),
    };
    for (const guardado of jaUsam) {
      for (const [nome, gravar] of Object.entries(primeiras)) {
        const m = mundo(guardado);
        await gravar(m.abrirAba());
        await m.abrirAba().registrar(NADA);
        const decisao = ComecoCaminho.decidir(NADA, await m.abrirAba().ler());
        assert.strictEqual(decisao.mostrar, false, `${nome} em ${JSON.stringify(guardado)}`);
        assert.strictEqual(decisao.lembrete, LEMBRETE.NENHUM, nome);
      }
    }
  },

  async 'quem acabou de instalar e não começou não recebe lembrete'() {
    const instalada = { pm_boas_vindas: { agoraNao: [], concluida: false } };
    const m = mundo(instalada);
    const antes = ComecoCaminho.decidir(NADA, await m.abrirAba().ler());
    assert.strictEqual(antes.abrirEm, 'cartao-pronto');
    assert.strictEqual(antes.lembrete, LEMBRETE.NENHUM);
    await m.abrirAba().ver(PASSO.CARTAO_PRONTO);
    assert.strictEqual(ComecoCaminho.decidir(NADA, await m.abrirAba().ler()).lembrete, LEMBRETE.ANKI);
  },

  async 'sem resposta da Conexão nem do plano, quem já começou não ouve que falta nem que caiu'() {
    const m = mundo();
    const aba = m.abrirAba();
    await aba.agoraNao(PASSO.ANKI);
    const semResposta = { ...feitosAte(2), conexaoRespondeu: null, conexaoPareada: null, planoAtivo: null };
    assert.strictEqual(ComecoCaminho.decidir(semResposta, await aba.ler()).lembrete, LEMBRETE.NENHUM);
    await aba.registrar(feitosAte(6));
    assert.deepStrictEqual(ComecoCaminho.decidir(semResposta, await aba.ler()).caidos, []);
  },

  async 'com o Anki fechado, só o Anki aparece caído, não o pareamento'() {
    const m = mundo();
    await m.abrirAba().registrar(feitosAte(5));
    const fechado = { ...feitosAte(5), conexaoRespondeu: false, conexaoPareada: false };
    assert.deepStrictEqual(ComecoCaminho.decidir(fechado, await m.abrirAba().ler()).caidos, ['anki']);
  },

  async 'IA ligada não abre o Cartão da pessoa quando a Conexão ficou para depois'() {
    const m = mundo();
    await m.abrirAba().agoraNao(PASSO.CONEXAO);
    const decisao = ComecoCaminho.decidir({ ...feitosAte(3), planoAtivo: true }, await m.abrirAba().ler());
    assert.deepStrictEqual(situacoes(decisao).slice(3), [AGORA_NAO, AGORA_NAO, FEITO, AGORA_NAO]);
    assert.strictEqual(decisao.abrirEm, null);
  },

  async 'ter visto uma tela já conta como ter começado'() {
    const m = mundo();
    await m.abrirAba().ver(PASSO.NIVEL);
    m.disco.frases = [{ id: 1, status: 'exported' }];
    assert.strictEqual(ComecoCaminho.decidir(NADA, await m.abrirAba().ler()).mostrar, true);
  },

  'o Agora não que a pessoa deu ao Anki nos 9 passos não vale aqui'() {
    const guardado = { pm_boas_vindas: { agoraNao: ['anki'], concluida: false } };
    const decisao = ComecoCaminho.decidir(feitosAte(2), guardado);
    assert.strictEqual(decisao.passos.anki, FALTA);
    assert.strictEqual(decisao.abrirEm, 'anki');
  },

  'quem já usa não recebe o Cartão pronto'() {
    assert.strictEqual(ComecoCaminho.entregaDoCartaoPronto(feitosAte(4), { pm_boas_vindas: { concluida: true } }), null);
  },
};

(async () => {
  for (const [nome, teste] of Object.entries(testes)) {
    try {
      await teste();
    } catch (erro) {
      console.error(`FALHOU: ${nome}`);
      throw erro;
    }
  }
  console.log(`ok test_comeco_caminho (${Object.keys(testes).length} testes)`);
})();
