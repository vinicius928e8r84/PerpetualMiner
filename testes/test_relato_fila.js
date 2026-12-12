'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../lib/relato-envio.js');
require('../lib/relato-fila.js');
const { RelatoEnvio, RelatoFila } = globalThis.PerpetualMiner;
const { RESULTADO } = RelatoEnvio;
const { CHAVE, GUARDADO, LIMITE_DA_FILA } = RelatoFila;

const trancaFalsa = () => {
  let vez = Promise.resolve();
  return { request: (_nome, tarefa) => { const fim = vez.then(tarefa); vez = fim.catch(() => {}); return fim; } };
};

function mundo({ respostas = [] } = {}) {
  const dados = {};
  const saiu = [];
  const relogio = { agora: 1_000_000 };
  const fila = RelatoFila.criar({
    armazenamento: {
      get: async padrao => ({ [CHAVE]: CHAVE in dados ? structuredClone(dados[CHAVE]) : padrao[CHAVE] }),
      set: async novos => { Object.assign(dados, structuredClone(novos)); },
    },
    enviar: async corpo => {
      saiu.push(corpo.descricao);
      return respostas.length ? respostas.shift() : { resultado: RESULTADO.ENVIADO, url: null, repetido: false };
    },
    tranca: trancaFalsa(),
    agora: () => relogio.agora,
    novoId: (() => { let n = 0; return () => `id-${++n}`; })(),
  });
  const guardados = () => (dados[CHAVE]?.relatos ?? []).map(({ corpo }) => corpo.descricao);
  return { fila, saiu, dados, relogio, respostas, guardados };
}

const relato = descricao => ({ formato: 1, instalacao: 'i', publico: {}, privado: {}, descricao });
const semRede = { resultado: RESULTADO.INDISPONIVEL };
const limite = segundos => ({ resultado: RESULTADO.LIMITE, tentarDepoisDe: segundos });

(async () => {
  {
    const { fila, saiu, guardados } = mundo();
    const desfecho = await fila.enfileirar(relato('a'));
    assert.strictEqual(desfecho.resultado, RESULTADO.ENVIADO, 'com a rede de pé, sai na hora e devolve a resposta do Worker');
    assert.deepStrictEqual([saiu, guardados()], [['a'], []]);
  }

  {
    const { fila, saiu, guardados, respostas } = mundo({ respostas: [semRede] });
    assert.strictEqual((await fila.enfileirar(relato('a'))).resultado, GUARDADO, 'sem rede, o relato fica guardado');
    assert.deepStrictEqual(guardados(), ['a']);
    respostas.push(semRede);
    assert.strictEqual((await fila.enfileirar(relato('b'))).resultado, GUARDADO);
    assert.deepStrictEqual(guardados(), ['a', 'b'], 'o segundo relato entra atrás do primeiro');
    assert.deepStrictEqual(saiu, ['a', 'a'], 'o segundo só tentou depois do primeiro, que ficou travando a fila');
    await fila.tentarAgora();
    assert.deepStrictEqual(saiu.slice(2), ['a', 'b'], 'com a rede de volta, saem na ordem em que foram feitos');
    assert.deepStrictEqual(guardados(), []);
  }

  {
    const { fila, guardados, respostas } = mundo({ respostas: [semRede] });
    await fila.enfileirar(relato('velho'));
    for (let n = 1; n <= LIMITE_DA_FILA; n += 1) respostas.push(semRede);
    for (let n = 1; n <= LIMITE_DA_FILA; n += 1) await fila.enfileirar(relato(`r${n}`));
    assert.strictEqual(guardados().length, LIMITE_DA_FILA, 'a fila guarda no máximo 20');
    assert.deepStrictEqual([guardados()[0], guardados().at(-1)], ['r1', 'r20'], 'o 21º relato tirou o mais velho');
  }

  {
    const { fila, guardados, respostas } = mundo({ respostas: [{ resultado: RESULTADO.RECUSADO }] });
    assert.strictEqual((await fila.enfileirar(relato('mal formado'))).resultado, RESULTADO.RECUSADO);
    assert.deepStrictEqual(guardados(), [], 'um relato recusado por formato sai da fila');
    respostas.push(semRede);
    await fila.enfileirar(relato('a'));
    respostas.push({ resultado: RESULTADO.RECUSADO }, { resultado: RESULTADO.ENVIADO, url: null, repetido: false });
    await fila.enfileirar(relato('b'));
    assert.deepStrictEqual(guardados(), [], 'o recusado não trava os que vêm depois dele');
  }

  {
    const { fila, saiu, relogio, guardados, respostas, dados } = mundo({ respostas: [limite(3600)] });
    assert.strictEqual((await fila.enfileirar(relato('a'))).resultado, GUARDADO);
    assert.strictEqual(dados[CHAVE].esperarAte, relogio.agora + 3_600_000, 'o 429 guarda até quando esperar');
    await fila.tentarAgora();
    await fila.enfileirar(relato('b'));
    assert.deepStrictEqual(saiu, ['a'], 'nenhum reenvio antes do tentarDepoisDe');
    assert.deepStrictEqual(guardados(), ['a', 'b']);
    relogio.agora += 3_599_000;
    await fila.tentarAgora();
    assert.deepStrictEqual(saiu, ['a'], 'um segundo antes ainda não');
    relogio.agora += 1_000;
    await fila.tentarAgora();
    assert.deepStrictEqual(saiu, ['a', 'a', 'b'], 'passado o prazo, a fila sai');
    assert.deepStrictEqual([guardados(), dados[CHAVE].esperarAte, respostas.length], [[], null, 0]);
  }

  {
    const { fila, relogio, respostas } = mundo({ respostas: [limite(1800)] });
    const desfecho = await fila.enfileirar(relato('a'));
    assert.deepStrictEqual(desfecho, { resultado: GUARDADO, esperarAte: relogio.agora + 1_800_000 }, 'o desfecho do 429 diz até quando a fila espera');
    respostas.push(semRede);
    assert.deepStrictEqual(await fila.enfileirar(relato('b')), { resultado: GUARDADO, esperarAte: relogio.agora + 1_800_000 }, 'o relato que chega durante a espera também diz até quando');
  }

  {
    const { fila } = mundo({ respostas: [semRede] });
    assert.deepStrictEqual(await fila.enfileirar(relato('a')), { resultado: GUARDADO, esperarAte: null }, 'sem rede não há prazo: o aviso fala de internet');
  }

  {
    const { fila, relogio, dados } = mundo({ respostas: [{ resultado: RESULTADO.LIMITE, tentarDepoisDe: null }] });
    await fila.enfileirar(relato('a'));
    assert.strictEqual(dados[CHAVE].esperarAte, relogio.agora + 900_000, 'sem tentarDepoisDe, espera 15 minutos');
  }

  {
    const { fila, relogio, dados } = mundo({ respostas: [limite(10 ** 9)] });
    await fila.enfileirar(relato('a'));
    assert.strictEqual(dados[CHAVE].esperarAte, relogio.agora + 86_400_000, 'um prazo absurdo vale no máximo um dia');
  }

  {
    const { fila, dados } = mundo({ respostas: [semRede] });
    await fila.enfileirar(relato('a'));
    const [{ id, corpo }] = dados[CHAVE].relatos;
    assert.deepStrictEqual([typeof id, corpo.descricao], ['string', 'a'], 'o relato guardado é o corpo inteiro que ia ao Worker');
  }

  {
    const resposta = status => RelatoEnvio.daResposta(status, null).resultado;
    for (const status of [400, 401, 403, 404, 405, 409, 413, 422]) {
      assert.strictEqual(resposta(status), RESULTADO.RECUSADO, `o ${status} é recusado, como a ADR 0062 diz de todo 4xx que não é 429`);
      const { fila, guardados } = mundo({ respostas: [{ resultado: resposta(status) }] });
      await fila.enfileirar(relato('a'));
      assert.deepStrictEqual(guardados(), [], `o ${status} tira o relato da fila`);
    }
    for (const status of [429, 500, 502, 503]) {
      const { fila, guardados } = mundo({ respostas: [{ resultado: resposta(status) }] });
      await fila.enfileirar(relato('a'));
      assert.deepStrictEqual(guardados(), ['a'], `o ${status} deixa o relato na fila`);
    }
  }

  {
    const dados = {};
    const saiu = [];
    const diretos = [];
    let gravacoes = 0;
    const fila = RelatoFila.criar({
      armazenamento: {
        get: async padrao => ({ [CHAVE]: CHAVE in dados ? structuredClone(dados[CHAVE]) : padrao[CHAVE] }),
        set: async novos => {
          gravacoes += 1;
          if (gravacoes > 1) throw new Error('armazenamento cheio');
          Object.assign(dados, structuredClone(novos));
        },
      },
      enviar: async corpo => { saiu.push(corpo.descricao); return { resultado: RESULTADO.ENVIADO, url: null, repetido: false }; },
      tranca: trancaFalsa(),
    });
    const enviarDireto = async corpo => { diretos.push(corpo.descricao); return { resultado: RESULTADO.ENVIADO, url: null, repetido: false }; };
    const desfecho = await fila.enfileirarOuEnviar(relato('a'), enviarDireto);
    assert.deepStrictEqual([saiu, diretos], [['a'], []], 'a gravação que tira o relato da fila falhou depois do envio: ele não vai de novo direto');
    assert.strictEqual(desfecho.resultado, GUARDADO, 'o relato entrou na fila e sai sozinho dela');
  }

  {
    const saiu = [];
    const diretos = [];
    const fila = RelatoFila.criar({
      armazenamento: { get: async padrao => padrao, set: async () => { throw new Error('armazenamento cheio'); } },
      enviar: async corpo => { saiu.push(corpo.descricao); return { resultado: RESULTADO.ENVIADO }; },
      tranca: trancaFalsa(),
    });
    const desfecho = await fila.enfileirarOuEnviar(relato('a'), async corpo => { diretos.push(corpo.descricao); return { resultado: RESULTADO.ENVIADO, url: null }; });
    assert.deepStrictEqual([saiu, diretos, desfecho.resultado], [[], ['a'], RESULTADO.ENVIADO], 'o relato que nem entrou na fila vai direto, uma vez');
  }

  {
    const relogio = { agora: 1_000_000 };
    const dados = {};
    const fila = RelatoFila.criar({
      armazenamento: {
        get: async padrao => ({ [CHAVE]: CHAVE in dados ? structuredClone(dados[CHAVE]) : padrao[CHAVE] }),
        set: async novos => { Object.assign(dados, structuredClone(novos)); },
      },
      enviar: async () => limite(1800),
      tranca: { request: async (_nome, tarefa) => { await tarefa(); throw new Error('a tranca se perdeu'); } },
      agora: () => relogio.agora,
    });
    const desfecho = await fila.enfileirarOuEnviar(relato('a'), async () => { throw new Error('o relato já entrou na fila: não vai direto'); });
    assert.deepStrictEqual(desfecho, { resultado: GUARDADO, esperarAte: relogio.agora + 1_800_000 }, 'a tranca falhou depois do 429: o aviso ainda diz o limite e a hora, não a internet');
  }

  {
    const dados = { [CHAVE]: { relatos: [], esperarAte: 500_000 } };
    const fila = RelatoFila.criar({
      armazenamento: {
        get: async padrao => ({ [CHAVE]: structuredClone(dados[CHAVE] ?? padrao[CHAVE]) }),
        set: async novos => { Object.assign(dados, structuredClone(novos)); },
      },
      enviar: async () => { throw new Error('o envio quebrou'); },
      tranca: trancaFalsa(),
      agora: () => 1_000_000,
    });
    const desfecho = await fila.enfileirarOuEnviar(relato('a'), async () => { throw new Error('o relato já entrou na fila: não vai direto'); });
    assert.deepStrictEqual(desfecho, { resultado: GUARDADO, esperarAte: null }, 'um prazo que já passou não vira aviso de limite');
  }

  assert.strictEqual(RelatoFila.quantos({ relatos: [{ id: 'a', corpo: {} }, 'lixo', { id: 3, corpo: {} }, { id: 'b', corpo: null }] }), 1, 'o que não é um relato guardado não conta');
  assert.strictEqual(RelatoFila.quantos(null), 0);
  assert.strictEqual(RelatoFila.quantos({ relatos: 'x' }), 0);

  console.log('ok: a fila guarda sem rede, sai na ordem, respeita o 429, solta todo 4xx recusado, tem teto de 20 e o relato do vídeo sai uma vez só');
})();
