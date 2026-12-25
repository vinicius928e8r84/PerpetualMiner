import assert from 'node:assert/strict';
import test from 'node:test';
import { lerAConfiguracaoDoPlano, limitesDaConta, planoDaConta, STATUS_DO_PLANO } from '../src/plano-da-conta.mjs';
import { PlanosGuardados } from '../src/planos-guardados.mjs';
import { Contador } from '../src/contador.mjs';
import { lerOsPlanos } from '../src/configuracao.mjs';
import { quemPaga } from '../src/planos.mjs';
import { resumoDaPessoa } from '../src/resumo.mjs';
import { AMBIENTE, cartao, HORA, MEIO_DIA_EM_BRASILIA, MINUTO } from './falsos.mjs';

const SEGREDO = 'segredo-so-dos-testes';
const DIA = 24 * HORA;
const SETE_DIAS_SEM_CARTAO = { TESTE_EM_DIAS: '7', TESTE_PEDE_CARTAO_DE_CREDITO: 'nao', GRATUITO_EM_CARTOES_POR_DIA: '0' };
const SETE_DIAS_COM_CARTAO = { ...SETE_DIAS_SEM_CARTAO, TESTE_PEDE_CARTAO_DE_CREDITO: 'sim' };

const instalacao = numero => `99999999-2222-4333-8444-${String(numero).padStart(12, '0')}`;

function kvDeMentira(mapa, escritas = []) {
  return {
    get: chave => structuredClone(mapa.get(chave)),
    put: (chave, valor) => { escritas.push(chave); mapa.set(chave, structuredClone(valor)); },
    delete: chave => mapa.delete(chave),
    list: ({ prefix = '' } = {}) => [...mapa].filter(([chave]) => chave.startsWith(prefix)),
  };
}

function porta() {
  let faltam = 1;
  let abrir;
  let aberta = Promise.resolve();
  return {
    juntar: quantos => { faltam = quantos; aberta = new Promise(resolver => { abrir = resolver; }); },
    passar: () => { faltam -= 1; if (faltam === 0) abrir?.(); return aberta; },
  };
}

function remoto(guardados, entrada) {
  const chamar = async (operacao, dados) => {
    const enviado = JSON.stringify(dados);
    await entrada.passar();
    return JSON.parse(JSON.stringify(await guardados[operacao](JSON.parse(enviado))));
  };
  return { comecarTeste: dados => chamar('comecarTeste', dados), lerPlano: dados => chamar('lerPlano', dados) };
}

function umServico(env = SETE_DIAS_SEM_CARTAO) {
  let agora = MEIO_DIA_EM_BRASILIA;
  const mapa = new Map();
  const escritas = [];
  const kv = kvDeMentira(mapa, escritas);
  const entrada = porta();
  const guardados = remoto(new PlanosGuardados(kv, () => agora), entrada);
  const comConfiguracao = ambiente => planoDaConta({ guardados, segredo: SEGREDO, configuracao: lerAConfiguracaoDoPlano(ambiente) });
  let plano = comConfiguracao(env);
  return {
    mapa,
    comecar: async (uid, numero, extras = {}) => plano.comecarOTeste({ pessoa: await resumoDaPessoa(uid, SEGREDO), instalacao: instalacao(numero), ...extras }),
    ler: async uid => plano.planoDe(await resumoDaPessoa(uid, SEGREDO)),
    juntar: entrada.juntar,
    irPara: quando => { agora = quando; },
    configurar: ambiente => { plano = comConfiguracao(ambiente); },
    limpar: () => new Contador(kv, () => agora).limpar(),
    instalacoesMarcadas: () => [...mapa.keys()].filter(chave => chave.startsWith('teste-da-instalacao:')).length,
    testesCriados: () => escritas.filter(chave => chave.startsWith('teste-da-conta:')).length,
  };
}

test('do dia 1 ao dia 7 e teste, e do dia 8 em diante e gratuito', async () => {
  const servico = umServico();
  assert.equal(await servico.comecar('uid-da-ana', 1), 'teste');
  for (let dia = 1; dia <= 9; dia += 1) {
    servico.irPara(MEIO_DIA_EM_BRASILIA + ((dia - 1) * DIA));
    assert.equal(await servico.ler('uid-da-ana'), dia <= 7 ? 'teste' : 'gratuito', `dia ${dia}`);
  }
});

test('o dia vira a meia-noite de Brasilia, mesmo para quem comecou no fim do dia', async () => {
  const servico = umServico();
  const fimDoDia1 = Date.parse('2026-12-29T02:59:00Z');
  servico.irPara(fimDoDia1);
  await servico.comecar('uid-da-ana', 1);
  servico.irPara(fimDoDia1 + (6 * DIA));
  assert.equal(await servico.ler('uid-da-ana'), 'teste');
  servico.irPara(fimDoDia1 + (6 * DIA) + MINUTO);
  assert.equal(await servico.ler('uid-da-ana'), 'gratuito');
});

test('quem nunca comecou o teste e gratuito, e ler o plano nao comeca nada', async () => {
  const servico = umServico();
  assert.equal(await servico.ler('uid-da-ana'), 'gratuito');
  assert.equal(servico.mapa.size, 0);
});

test('conta nova na mesma instalacao nao ganha outro teste, durante o primeiro nem depois', async () => {
  const servico = umServico();
  await servico.comecar('uid-da-ana', 1);
  assert.equal(await servico.comecar('uid-da-bia', 1), 'gratuito');
  servico.irPara(MEIO_DIA_EM_BRASILIA + (30 * DIA));
  assert.equal(await servico.comecar('uid-da-bia', 1), 'gratuito');
  assert.equal(await servico.ler('uid-da-bia'), 'gratuito');
  assert.equal(servico.testesCriados(), 1);
});

test('conta recusada numa instalacao usada ainda tem o seu teste numa instalacao nova', async () => {
  const servico = umServico();
  await servico.comecar('uid-da-ana', 1);
  await servico.comecar('uid-da-bia', 1);
  assert.equal(await servico.comecar('uid-da-bia', 2), 'teste');
});

test('a mesma conta em outra instalacao segue no mesmo teste, sem ganhar dias', async () => {
  const servico = umServico();
  await servico.comecar('uid-da-ana', 1);
  servico.irPara(MEIO_DIA_EM_BRASILIA + (6 * DIA));
  assert.equal(await servico.comecar('uid-da-ana', 2), 'teste');
  servico.irPara(MEIO_DIA_EM_BRASILIA + (7 * DIA));
  assert.equal(await servico.comecar('uid-da-ana', 3), 'gratuito');
  assert.equal(await servico.ler('uid-da-ana'), 'gratuito');
});

test('a segunda instalacao em que a conta usou o teste tambem ja teve o seu', async () => {
  const servico = umServico();
  await servico.comecar('uid-da-ana', 1);
  await servico.comecar('uid-da-ana', 2);
  assert.equal(await servico.comecar('uid-da-bia', 2), 'gratuito');
});

test('a conta em teste marca um numero fechado de instalacoes, e segue em teste nas outras', async () => {
  const servico = umServico();
  for (let numero = 1; numero <= 20; numero += 1) assert.equal(await servico.comecar('uid-da-ana', numero), 'teste');
  assert.equal(servico.instalacoesMarcadas(), 5);
  assert.equal(servico.mapa.size, 6);
  assert.equal(await servico.comecar('uid-da-bia', 5), 'gratuito');
  assert.equal(await servico.comecar('uid-da-bia', 30), 'teste');
});

test('repetir a mesma instalacao nao gasta o numero de instalacoes da conta', async () => {
  const servico = umServico();
  for (let vez = 1; vez <= 10; vez += 1) await servico.comecar('uid-da-ana', 1);
  await servico.comecar('uid-da-ana', 2);
  assert.equal(await servico.comecar('uid-da-bia', 2), 'gratuito');
});

test('a conta com o teste vencido nao marca a instalacao em que entra', async () => {
  const servico = umServico();
  await servico.comecar('uid-da-ana', 1);
  servico.irPara(MEIO_DIA_EM_BRASILIA + (7 * DIA));
  assert.equal(await servico.comecar('uid-da-ana', 2), 'gratuito');
  assert.equal(await servico.comecar('uid-da-bia', 2), 'teste');
});

test('dois pedidos ao mesmo tempo da mesma conta criam um teste so', async () => {
  const servico = umServico();
  servico.juntar(2);
  assert.deepEqual(await Promise.all([servico.comecar('uid-da-ana', 1), servico.comecar('uid-da-ana', 1)]), ['teste', 'teste']);
  assert.equal(servico.testesCriados(), 1);
});

test('duas contas ao mesmo tempo na mesma instalacao: so uma ganha o teste', async () => {
  const servico = umServico();
  servico.juntar(2);
  const planos = await Promise.all([servico.comecar('uid-da-ana', 1), servico.comecar('uid-da-bia', 1)]);
  assert.deepEqual(planos.sort(), ['gratuito', 'teste']);
  assert.equal(servico.testesCriados(), 1);
});

test('guarda so HMAC, nunca a conta nem a instalacao', async () => {
  const servico = umServico();
  await servico.comecar('uid-da-ana', 1);
  const chaves = [...servico.mapa.keys()];
  assert.equal(chaves.length, 2);
  for (const chave of chaves) assert.match(chave, /^teste-da-(conta|instalacao):[0-9a-f]{64}$/);
  const tudo = JSON.stringify([...servico.mapa]);
  for (const aberto of ['uid-da-ana', instalacao(1)]) assert.ok(!tudo.includes(aberto));
});

test('o HMAC da instalacao depende do segredo', async () => {
  const guardadas = [];
  const guardados = { comecarTeste: async dados => { guardadas.push(dados.instalacao); return 'teste'; } };
  for (const segredo of ['um', 'outro']) {
    await planoDaConta({ guardados, segredo, configuracao: { dias: 7, pedeCartaoDeCredito: false } }).comecarOTeste({ pessoa: '', instalacao: instalacao(1) });
  }
  assert.notEqual(guardadas[0], guardadas[1]);
});

test('conta ou instalacao sem HMAC nao e guardada', () => {
  const mapa = new Map();
  const guardados = new PlanosGuardados(kvDeMentira(mapa), () => MEIO_DIA_EM_BRASILIA);
  const hmac = 'a'.repeat(64);
  for (const dados of [{ pessoa: 'uid-da-ana', instalacao: hmac }, { pessoa: hmac, instalacao: instalacao(1) }]) {
    assert.throws(() => guardados.comecarTeste({ ...dados, dias: 7 }), /HMAC/);
  }
  assert.equal(mapa.size, 0);
});

test('instalacao que nao e um identificador e pedido invalido', async () => {
  const servico = umServico();
  for (const ruim of [undefined, '', 'abc', 7, instalacao(1).toUpperCase().replace('9', 'A')]) {
    await assert.rejects(servico.comecar('uid-da-ana', 1, { instalacao: ruim }), { campo: 'instalacao' });
  }
  assert.equal(servico.mapa.size, 0);
});

test('com cartao de credito pedido, o teste so comeca com ele, e a recusa nao gasta o teste', async () => {
  const servico = umServico(SETE_DIAS_COM_CARTAO);
  assert.equal(await servico.comecar('uid-da-ana', 1), 'gratuito');
  assert.equal(await servico.comecar('uid-da-ana', 1, { temCartaoDeCredito: 'nao' }), 'gratuito');
  assert.equal(servico.mapa.size, 0);
  assert.equal(await servico.comecar('uid-da-ana', 1, { temCartaoDeCredito: true }), 'teste');
  assert.equal(await servico.comecar('uid-da-ana', 1), 'teste');
});

test('a quantidade de dias vem da configuracao', async () => {
  const servico = umServico({ ...SETE_DIAS_SEM_CARTAO, TESTE_EM_DIAS: '3' });
  await servico.comecar('uid-da-ana', 1);
  servico.irPara(MEIO_DIA_EM_BRASILIA + (2 * DIA));
  assert.equal(await servico.ler('uid-da-ana'), 'teste');
  servico.irPara(MEIO_DIA_EM_BRASILIA + (3 * DIA));
  assert.equal(await servico.ler('uid-da-ana'), 'gratuito');
});

test('mudar a quantidade de dias vale so para o teste que ainda vai comecar', async () => {
  const servico = umServico();
  await servico.comecar('uid-da-ana', 1);
  servico.configurar({ ...SETE_DIAS_SEM_CARTAO, TESTE_EM_DIAS: '3' });
  await servico.comecar('uid-da-ana', 1);
  await servico.comecar('uid-da-bia', 2);
  servico.irPara(MEIO_DIA_EM_BRASILIA + (6 * DIA));
  assert.equal(await servico.ler('uid-da-ana'), 'teste');
  assert.equal(await servico.ler('uid-da-bia'), 'gratuito');
});

test('a configuracao completa e lida, com zero Cartoes no gratuito', () => {
  assert.deepEqual(lerAConfiguracaoDoPlano(SETE_DIAS_SEM_CARTAO), { dias: 7, pedeCartaoDeCredito: false, cartoesDoGratuito: 0 });
  assert.deepEqual(lerAConfiguracaoDoPlano({ ...SETE_DIAS_COM_CARTAO, GRATUITO_EM_CARTOES_POR_DIA: '2' }), { dias: 7, pedeCartaoDeCredito: true, cartoesDoGratuito: 2 });
});

const NAO_SERVEM = {
  TESTE_EM_DIAS: [undefined, '', '0', '-7', '7.5', 'sete'],
  TESTE_PEDE_CARTAO_DE_CREDITO: [undefined, '', 'talvez', 'toString', true],
  GRATUITO_EM_CARTOES_POR_DIA: [undefined, '', ' ', '-1', '1.5', 'zero'],
};

for (const [nome, valores] of Object.entries(NAO_SERVEM)) {
  test(`sem ${nome} que sirva o servico nao sobe, e a mensagem diz o nome`, () => {
    for (const valor of valores) {
      assert.throws(() => lerAConfiguracaoDoPlano({ ...SETE_DIAS_SEM_CARTAO, [nome]: valor }), { message: new RegExp(`^o serviço não sobe: ${nome} falta ou não serve; use `) });
    }
  });
}

const planos = lerOsPlanos(AMBIENTE.PLANOS);

test('com zero Cartoes no gratuito a recusa tem motivo e status proprios, e o teste segue com os seus', async () => {
  const servico = umServico();
  const { cartoesDoGratuito } = lerAConfiguracaoDoPlano(SETE_DIAS_SEM_CARTAO);
  const saida = limitesDaConta(await servico.ler('uid-da-ana'), { planos, cartoesDoGratuito });
  assert.deepEqual(saida, { recusa: 'gratuito_sem_cartoes' });
  assert.equal(STATUS_DO_PLANO[saida.recusa], 403);
  const doTeste = limitesDaConta(await servico.comecar('uid-da-ana', 1), { planos, cartoesDoGratuito });
  assert.deepEqual(doTeste, { limites: planos.get('teste') });
});

test('com Cartoes no gratuito, o contador de verdade entrega a quota e recusa o seguinte', () => {
  const { cartoesDoGratuito } = lerAConfiguracaoDoPlano({ ...SETE_DIAS_SEM_CARTAO, GRATUITO_EM_CARTOES_POR_DIA: '2' });
  const { limites } = limitesDaConta('gratuito', { planos, cartoesDoGratuito });
  assert.deepEqual(limites, { cartoes: 2, tentativas: 6, pago: false });
  const contador = new Contador(kvDeMentira(new Map()), () => MEIO_DIA_EM_BRASILIA);
  const tetos = { teste: 1000, pagantes: 1000, rede: 1000 };
  const reservar = numero => contador.reservar({ ...quemPaga(limites, tetos), pessoa: 'p', rede: 'r', cartao: cartao(numero), resumo: 'x', limites, nanos: 1 }).recusa;
  assert.deepEqual([1, 2, 3].map(reservar), [undefined, undefined, 'dia_da_pessoa_acabou']);
});

test('a limpeza do dia nao apaga o teste usado', async () => {
  const servico = umServico();
  await servico.comecar('uid-da-ana', 1);
  servico.irPara(MEIO_DIA_EM_BRASILIA + (30 * DIA));
  servico.limpar();
  assert.equal(await servico.comecar('uid-da-ana', 2), 'gratuito');
  assert.equal(await servico.comecar('uid-da-bia', 1), 'gratuito');
});
