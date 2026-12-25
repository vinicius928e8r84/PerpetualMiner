'use strict';

const assert = require('assert');
const test = require('node:test');
const { criarMundo } = require('./mundo_das_edicoes.js');

const DIA = 24 * 60 * 60 * 1000;
const textos = frases => frases.map(f => f.texto).sort();
const naoChega = () => 'não chega';

function comDoisComputadores({ b = {} } = {}) {
  const mundo = criarMundo();
  const [A, B] = [mundo.computador('A'), mundo.computador('B', b)];
  const fazer = async (acao, opcoes) => {
    const pronto = acao();
    Promise.resolve(pronto).catch(() => {});
    await mundo.correr(opcoes);
    return pronto;
  };
  return {
    mundo, A, B, fazer,
    minerar: (pc, texto) => fazer(() => pc.minerar(texto)),
    apagar: (pc, texto) => fazer(() => pc.apagar([pc.comOTexto(texto).id])),
    abrir: async pc => {
      pc.fecharOPainel();
      await fazer(() => pc.abrirOPainel());
    },
    semRede: async acao => {
      mundo.falhaDaRede = naoChega;
      await acao();
      mundo.falhaDaRede = () => null;
    },
    passar: tempo => { mundo.tempo += tempo; },
    naNuvem: () => textos(mundo.google.frasesDe('u1')),
    tudoDe: pc => ({ naTela: textos(pc.naTela()), nesteComputador: textos(pc.local.frases), naNuvem: textos(mundo.google.frasesDe('u1')) }),
  };
}

const emTodoLugar = (...nomes) => ({ naTela: nomes, nesteComputador: nomes, naNuvem: nomes });

test('12 a apagada não volta quando o outro computador passa 31 dias sem abrir o Painel', async () => {
  const { A, B, minerar, abrir, apagar, passar, tudoDe } = comDoisComputadores();
  await minerar(A, 'apagada no B');
  await abrir(B);
  await apagar(B, 'apagada no B');
  passar(31 * DIA);
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
});

test('13 a apagada num computador com o relógio 31 dias atrasado não volta', async () => {
  const { A, B, minerar, abrir, apagar, tudoDe } = comDoisComputadores({ b: { desvio: -31 * DIA } });
  await minerar(A, 'apagada no B');
  await abrir(B);
  await apagar(B, 'apagada no B');
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
});

test('14 a Frase do B apagada no A fora da Conta não volta quando o B abre o Painel', async () => {
  const { A, B, fazer, minerar, abrir, apagar, naNuvem } = comDoisComputadores();
  await minerar(B, 'apagada');
  await abrir(B);
  await abrir(A);
  A.conta = null;
  A.painel.pm.FrasesNuvem.desconectar();
  await apagar(A, 'apagada');
  await fazer(() => A.entrar('u1'));
  const depoisDeEntrar = naNuvem();
  await abrir(B);
  assert.deepStrictEqual({ depoisDeEntrar, noFim: naNuvem() }, { depoisDeEntrar: [], noFim: [] });
});

test('15 com o Painel fechado logo depois de apagar, a Frase não volta', async () => {
  const { mundo, A, fazer, minerar, abrir, tudoDe } = comDoisComputadores();
  await minerar(A, 'apagada');
  await abrir(A);
  let tirou = false;
  const depoisDeTirar = p => {
    if (tirou) return true;
    tirou = p.nome.startsWith('set frases');
    return false;
  };
  await fazer(() => { A.apagar([A.comOTexto('apagada').id]); }, { segurar: depoisDeTirar });
  assert.deepStrictEqual(A.local.frases, []);
  A.fecharOPainel();
  await mundo.correr();
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
});

test('a Frase que nunca chegou à Nuvem sobe mesmo depois de 31 dias sem rede', async () => {
  const { A, minerar, abrir, semRede, passar, tudoDe } = comDoisComputadores();
  await semRede(() => minerar(A, 'nunca subiu'));
  passar(31 * DIA);
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar('nunca subiu'));
});

test('a que está na Nuvem quando o Painel abre fica lembrada, e apagada no outro computador não volta', async () => {
  const { mundo, A, B, minerar, abrir, apagar, passar, tudoDe } = comDoisComputadores();
  mundo.recusaGuardar = chave => chave === 'pm_ja_na_nuvem';
  await minerar(A, 'apagada no B');
  mundo.recusaGuardar = () => false;
  assert.strictEqual(A.local.pm_ja_na_nuvem, undefined);
  await abrir(A);
  await abrir(B);
  await apagar(B, 'apagada no B');
  passar(31 * DIA);
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
});

test('a que o Painel subiu atrasada fica lembrada, e apagada no outro computador não volta', async () => {
  const { A, B, minerar, abrir, apagar, semRede, passar, tudoDe } = comDoisComputadores();
  await semRede(() => minerar(A, 'apagada no B'));
  await abrir(A);
  await abrir(B);
  await apagar(B, 'apagada no B');
  passar(31 * DIA);
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
});

test('a minerada pelo próprio Painel fica lembrada, e apagada no outro computador não volta', async () => {
  const { mundo, A, B, fazer, minerar, abrir, apagar, passar, tudoDe } = comDoisComputadores();
  await abrir(A);
  mundo.falhaDaRede = nome => nome.startsWith('PATCH');
  await minerar(A, 'de um arquivo');
  mundo.falhaDaRede = () => null;
  await fazer(() => A.painel.pm.FrasesNuvem.sincronizacao().subirFrases(A.local.frases));
  await abrir(B);
  await apagar(B, 'de um arquivo');
  passar(31 * DIA);
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
});

test('entrar em outra Conta e voltar não traz de volta a apagada há mais de 30 dias', async () => {
  const { A, B, fazer, minerar, abrir, apagar, passar, naNuvem } = comDoisComputadores();
  await minerar(A, 'apagada no B');
  await abrir(A);
  await abrir(B);
  await apagar(B, 'apagada no B');
  passar(31 * DIA);
  for (const conta of ['u2', 'u1']) {
    await fazer(() => A.sair());
    await fazer(() => A.entrar(conta));
  }
  assert.deepStrictEqual(naNuvem(), []);
});

test('a baixada da Nuvem uma vez só, e apagada no outro computador, não volta', async () => {
  const { A, B, minerar, abrir, apagar, passar, naNuvem } = comDoisComputadores();
  await minerar(A, 'veio do A');
  await abrir(A);
  await abrir(B);
  await apagar(A, 'veio do A');
  passar(31 * DIA);
  await abrir(B);
  assert.deepStrictEqual({ naTela: textos(B.naTela()), naNuvem: naNuvem() }, { naTela: [], naNuvem: [] });
});

test('com o Painel fechado entre anotar e tirar, a que está na Nuvem sai dos dois lugares', async () => {
  const { mundo, A, fazer, minerar, abrir, tudoDe } = comDoisComputadores();
  await minerar(A, 'apagada');
  await abrir(A);
  await fazer(() => { A.apagar([A.comOTexto('apagada').id]); }, { segurar: p => p.nome.startsWith('set frases') });
  A.fecharOPainel();
  await mundo.correr();
  assert.deepStrictEqual(textos(A.local.frases), ['apagada']);
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
});

test('apagada enquanto o Painel a sobe, com o Painel fechado logo depois, não volta', async () => {
  const { mundo, A, fazer, minerar, abrir, semRede, tudoDe } = comDoisComputadores();
  await semRede(async () => {
    await minerar(A, 'apagada');
    await abrir(A);
  });
  const tirar = p => p.nome.startsWith('set frases');
  await fazer(() => { A.apagar([A.comOTexto('apagada').id]); }, { segurar: tirar });
  let leuAsDaqui = false;
  const ateLerAsDaqui = p => {
    if (leuAsDaqui || tirar(p)) return true;
    leuAsDaqui = p.nome === 'get frases';
    return false;
  };
  await fazer(() => { A.recarregar(); }, { segurar: ateLerAsDaqui });
  await mundo.correr({ segurar: p => !tirar(p) });
  assert.deepStrictEqual(A.local.frases, []);
  await mundo.correr({ segurar: p => p.nome.includes('pm_del_') || p.nome === 'get ' });
  A.fecharOPainel();
  await mundo.correr();
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
});
