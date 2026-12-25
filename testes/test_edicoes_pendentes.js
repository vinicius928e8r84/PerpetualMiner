'use strict';

const assert = require('assert');
const test = require('node:test');
const { criarMundo } = require('./mundo_das_edicoes.js');

const textos = frases => frases.map(f => f.texto).sort();
const ehPatch = p => p.nome.startsWith('→ PATCH');
const emTodoLugar = (...nomes) => ({ naTela: nomes, nesteComputador: nomes, naNuvem: nomes });

function comDoisComputadores() {
  const mundo = criarMundo();
  const [A, B] = [mundo.computador('A'), mundo.computador('B')];
  const fazer = async (acao, opcoes) => {
    const pronto = acao();
    Promise.resolve(pronto).catch(() => {});
    await mundo.correr(opcoes);
    return pronto;
  };
  const minerar = (pc, texto) => fazer(() => pc.minerar(texto));
  const abrir = async (pc, opcoes) => {
    pc.fecharOPainel();
    await fazer(() => pc.abrirOPainel(), opcoes);
  };
  const semRede = async acao => {
    mundo.falhaDaRede = () => 'não chega';
    await acao();
    mundo.falhaDaRede = () => null;
  };
  const trocarDeConta = async (pc, uid) => {
    await fazer(() => pc.sair());
    await fazer(() => pc.entrar(uid));
  };
  const editar = (pc, de, para, opcoes) => fazer(() => pc.editarTexto(pc.comOTexto(de).id, para), opcoes);
  const naNuvem = (uid = 'u1') => textos(mundo.google.frasesDe(uid));
  const tudoDe = pc => ({ naTela: textos(pc.naTela()), nesteComputador: textos(pc.local.frases), naNuvem: naNuvem() });
  const marcasNaNuvem = () => mundo.google.frasesDe('u1').map(f => f.status);
  return { mundo, A, B, fazer, minerar, abrir, semRede, trocarDeConta, editar, naNuvem, tudoDe, marcasNaNuvem };
}

test('04 a edição feita sem rede continua e sobe quando a rede volta', async () => {
  const { A, minerar, abrir, semRede, editar, tudoDe } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await semRede(() => editar(A, 'antes', 'depois'));
  assert.deepStrictEqual(textos(A.naTela()), ['depois']);
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar('depois'));
});

test('05 a edição sem rede de uma Frase do outro computador fica guardada e volta com a rede', async () => {
  const { A, B, minerar, abrir, semRede, editar, naNuvem } = comDoisComputadores();
  await minerar(B, 'antes');
  await abrir(A);
  await semRede(() => editar(A, 'antes', 'depois'));
  assert.strictEqual(JSON.stringify(A.local).includes('depois'), true);
  await abrir(A);
  assert.deepStrictEqual({ naTela: textos(A.naTela()), naNuvem: naNuvem() }, { naTela: ['depois'], naNuvem: ['depois'] });
});

test('06 a edição feita com a gravação do service worker ainda viajando não é desfeita', async () => {
  const { mundo, A, fazer, minerar, abrir, editar, tudoDe } = comDoisComputadores();
  await minerar(A, 'outra');
  await abrir(A);
  const segurar = p => p.processo === A.sw.processo && ehPatch(p);
  await fazer(() => { A.minerar('antes'); }, { segurar });
  await editar(A, 'antes', 'depois', { segurar });
  await mundo.correr();
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar('depois', 'outra'));
});

test('07 de duas edições seguidas que chegariam trocadas fica a última', async () => {
  const { mundo, A, minerar, abrir, editar, tudoDe } = comDoisComputadores();
  await minerar(A, 'v1');
  await abrir(A);
  let primeira = null;
  const segurar = p => {
    if (!primeira && ehPatch(p)) primeira = p;
    return p === primeira;
  };
  await editar(A, 'v1', 'v2', { segurar });
  await editar(A, 'v2', 'v3', { segurar });
  await mundo.correr();
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar('v3'));
});

test('08 a edição feita enquanto o Painel sobe a Frase que faltava na Nuvem não é desfeita', async () => {
  const { mundo, A, fazer, minerar, abrir, semRede, editar, tudoDe } = comDoisComputadores();
  await minerar(A, 'outra');
  await abrir(A);
  await semRede(() => minerar(A, 'antes'));
  let subida = null;
  const segurar = p => {
    if (!subida && ehPatch(p)) subida = p;
    return p === subida;
  };
  await fazer(() => { A.recarregar(); }, { segurar });
  await editar(A, 'antes', 'depois', { segurar });
  await mundo.correr();
  assert.deepStrictEqual(textos(A.naTela()), ['depois', 'outra']);
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar('depois', 'outra'));
});

test('19 editar o texto não apaga da Nuvem a marca Enviada feita no outro computador', async () => {
  const { A, B, fazer, minerar, abrir, semRede, editar, naNuvem, marcasNaNuvem } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(B);
  await fazer(() => B.marcarEnviadas([B.comOTexto('antes').id]));
  assert.deepStrictEqual(marcasNaNuvem(), ['exported']);
  await semRede(() => abrir(A));
  await editar(A, 'antes', 'depois');
  assert.deepStrictEqual({ marcas: marcasNaNuvem(), textos: naNuvem() }, { marcas: ['exported'], textos: ['depois'] });
});

test('20 entrar em outra Conta e voltar não desfaz a edição feita no outro computador', async () => {
  const { A, B, minerar, abrir, trocarDeConta, editar, naNuvem } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await abrir(B);
  await editar(B, 'antes', 'depois');
  await trocarDeConta(A, 'u2');
  await trocarDeConta(A, 'u1');
  assert.deepStrictEqual(naNuvem(), ['depois']);
});

test('a edição confirmada enquanto a lista da Nuvem ainda viaja continua na tela', async () => {
  const { mundo, A, fazer, minerar, abrir, editar, tudoDe } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  const segurar = p => p.nome === '← GET usuarios/u1/frases';
  await fazer(() => { A.recarregar(); }, { segurar });
  await editar(A, 'antes', 'depois', { segurar });
  await mundo.correr();
  assert.deepStrictEqual(tudoDe(A), emTodoLugar('depois'));
});

test('a edição já confirmada não volta por cima da edição mais nova do outro computador', async () => {
  const { A, B, minerar, abrir, semRede, editar, naNuvem } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await semRede(() => editar(A, 'antes', 'do A'));
  await abrir(A);
  await abrir(B);
  await editar(B, 'do A', 'do B');
  await abrir(A);
  assert.deepStrictEqual({ naTela: textos(A.naTela()), naNuvem: naNuvem() }, { naTela: ['do B'], naNuvem: ['do B'] });
});

test('a primeira edição que falhou sobe junto com a segunda que chega', async () => {
  const { A, fazer, minerar, abrir, semRede, editar, mundo } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  const { id } = A.comOTexto('antes');
  await semRede(() => editar(A, 'antes', 'depois'));
  await fazer(() => A.marcarPalavra(id, 'depois', 0));
  const [{ texto, keywords }] = mundo.google.frasesDe('u1');
  assert.deepStrictEqual({ texto, keywords }, { texto: 'depois', keywords: ['depois@0'] });
});

test('mudar o Contexto de várias Frases sem rede continua depois, sem apagar a marca Enviada', async () => {
  const { mundo, A, B, fazer, minerar, abrir, semRede } = comDoisComputadores();
  await minerar(A, 'uma');
  await minerar(A, 'duas');
  await abrir(A);
  await abrir(B);
  await fazer(() => B.marcarEnviadas(B.naTela().map(f => f.id)));
  await semRede(() => fazer(() => A.mudarContexto(A.naTela().map(f => f.id), { titulo: 'Dark' })));
  await abrir(A);
  const vistas = mundo.google.frasesDe('u1').map(f => [f.contexto?.titulo, f.streaming, f.status]);
  assert.deepStrictEqual(vistas, [['Dark', 'netflix', 'exported'], ['Dark', 'netflix', 'exported']]);
});

test('mudar o Contexto de uma Frase não apaga da Nuvem a marca Enviada feita no outro computador', async () => {
  const { mundo, A, B, fazer, minerar, abrir, semRede } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(B);
  await fazer(() => B.marcarEnviadas([B.comOTexto('antes').id]));
  await semRede(() => abrir(A));
  await fazer(() => A.mudarContexto([A.comOTexto('antes').id], { fonte: 'livro', titulo: 'Dark' }));
  const [{ streaming, contexto, status }] = mundo.google.frasesDe('u1');
  assert.deepStrictEqual({ streaming, titulo: contexto?.titulo, status }, { streaming: 'livro', titulo: 'Dark', status: 'exported' });
});

test('sem espaço para guardar a edição pendente, a edição sobe do mesmo jeito', async () => {
  const { mundo, A, minerar, abrir, editar, naNuvem } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  mundo.recusaGuardar = chave => chave === 'pm_edicoes_pendentes';
  await editar(A, 'antes', 'depois');
  assert.deepStrictEqual(naNuvem(), ['depois']);
});

test('a Frase apagada neste computador com edição pendente não volta', async () => {
  const { A, fazer, minerar, abrir, semRede, editar, tudoDe } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await semRede(async () => {
    await editar(A, 'antes', 'depois');
    await fazer(() => A.apagar([A.comOTexto('depois').id]));
  });
  assert.strictEqual(JSON.stringify(A.local).includes('depois'), false, 'a edição pendente sai com a Frase');
  await abrir(A);
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
});

test('a Frase apagada no outro computador com edição pendente aqui não volta', async () => {
  const { A, B, fazer, minerar, abrir, semRede, editar, tudoDe } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await semRede(() => editar(A, 'antes', 'depois'));
  await abrir(B);
  await fazer(() => B.apagar([B.comOTexto('antes').id]));
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
  assert.strictEqual(JSON.stringify(A.local).includes('depois'), false, 'a edição pendente sai com a Frase');
});

test('Apagar tudo sem rede leva as edições pendentes', async () => {
  const { A, fazer, minerar, abrir, semRede, editar, tudoDe } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await semRede(async () => {
    await editar(A, 'antes', 'depois');
    await fazer(() => A.apagarTudo());
  });
  assert.strictEqual(JSON.stringify(A.local).includes('depois'), false, 'nenhum texto editado fica neste computador');
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar());
});

test('a edição pendente de uma Conta nunca sobe para a outra e volta com a Conta dela', async () => {
  const { A, B, minerar, abrir, semRede, trocarDeConta, editar, naNuvem } = comDoisComputadores();
  await minerar(B, 'antes');
  await abrir(A);
  await semRede(() => editar(A, 'antes', 'depois'));
  await trocarDeConta(A, 'u2');
  assert.deepStrictEqual({ naTela: textos(A.naTela()), daU2: naNuvem('u2'), daU1: naNuvem() }, { naTela: [], daU2: [], daU1: ['antes'] });
  await trocarDeConta(A, 'u1');
  assert.deepStrictEqual({ naTela: textos(A.naTela()), daU2: naNuvem('u2'), daU1: naNuvem() }, { naTela: ['depois'], daU2: [], daU1: ['depois'] });
});

test('a mesma Frase nas duas Contas: a edição pendente de uma não muda a cópia da outra', async () => {
  const { A, minerar, abrir, semRede, trocarDeConta, editar, naNuvem } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await trocarDeConta(A, 'u2');
  await trocarDeConta(A, 'u1');
  await semRede(() => editar(A, 'antes', 'depois'));
  await trocarDeConta(A, 'u2');
  assert.deepStrictEqual({ naTela: textos(A.naTela()), daU2: naNuvem('u2') }, { naTela: ['antes'], daU2: ['antes'] });
  await trocarDeConta(A, 'u1');
  assert.deepStrictEqual({ naTela: textos(A.naTela()), daU1: naNuvem() }, { naTela: ['depois'], daU1: ['depois'] });
});

test('a edição feita depois de sair da Conta sobe quando a mesma Conta volta, mesmo passando por outra', async () => {
  const { A, fazer, minerar, abrir, trocarDeConta, editar, naNuvem } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await fazer(() => A.sair());
  await editar(A, 'antes', 'depois');
  await trocarDeConta(A, 'u2');
  await trocarDeConta(A, 'u1');
  assert.deepStrictEqual(naNuvem(), ['depois']);
});

test('os dados guardados pela versão de hoje abrem iguais, sem escrita nova na Nuvem, e aceitam edição sem rede', async () => {
  const { mundo, A, abrir, semRede, editar, tudoDe } = comDoisComputadores();
  const antiga = { id: 1_700_000_000_001, texto: 'antes', data: '01/02/2025', streaming: 'youtube' };
  const enviada = { id: 1_700_000_000_002, texto: 'outra', data: '01/02/2025', streaming: 'livro', status: 'exported', keywords: ['outra@0'] };
  A.local.frases = [enviada, antiga];
  mundo.google.gravarFrases('u1', [antiga, enviada]);
  await abrir(A);
  const porId = frases => [...frases].sort((a, b) => a.id - b.id);
  assert.deepStrictEqual(porId(A.naTela()), [antiga, enviada]);
  assert.deepStrictEqual(porId(A.local.frases), [antiga, enviada]);
  assert.deepStrictEqual(mundo.google.requisicoes.filter(r => r.metodo !== 'GET'), []);
  await semRede(() => editar(A, 'antes', 'depois'));
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar('depois', 'outra'));
});
