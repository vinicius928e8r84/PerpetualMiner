'use strict';

const assert = require('assert');
const test = require('node:test');
const { comDoisComputadores, textos, ehPatch, emTodoLugar } = require('./dois_computadores.js');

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

test('a edição que chegou à Nuvem sem confirmação não volta por cima da edição mais nova do outro computador', async () => {
  const { mundo, A, B, minerar, abrir, editar, naNuvem } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await editar(A, 'antes', 'do A', { segurar: p => p.nome.startsWith('← PATCH') });
  A.fecharOPainel();
  await mundo.correr();
  await abrir(B);
  await editar(B, 'do A', 'do B');
  await abrir(A);
  assert.deepStrictEqual({ naTela: textos(A.naTela()), naNuvem: naNuvem() }, { naTela: ['do B'], naNuvem: ['do B'] });
  assert.strictEqual(JSON.stringify(A.local.pm_edicoes_pendentes).includes('do A'), false, 'a edição vencida sai deste computador');
});

test('a edição sem rede perde da edição que o outro computador fez depois, com o idioma e as Palavras dela', async () => {
  const { mundo, A, B, fazer, minerar, abrir, semRede, editar } = comDoisComputadores();
  await minerar(A, 'the old house');
  await abrir(A);
  await abrir(B);
  await semRede(async () => {
    await editar(A, 'the old house', 'дом старый');
    await fazer(() => A.marcarPalavra(A.comOTexto('дом старый').id, 'дом', 0));
  });
  await editar(B, 'the old house', 'the new house');
  await abrir(A);
  const doTexto = ({ texto, idioma, keywords, autoKeyword }) => ({ texto, idioma, keywords, autoKeyword });
  const doB = { texto: 'the new house', idioma: B.naTela()[0].idioma, keywords: [], autoKeyword: undefined };
  assert.deepStrictEqual(A.naTela().map(doTexto), [doB]);
  assert.deepStrictEqual(mundo.google.frasesDe('u1').map(doTexto), [doB]);
});

test('a edição antiga sem rede não pega carona na edição seguinte quando o outro computador já editou', async () => {
  const { mundo, A, B, fazer, minerar, abrir, semRede, editar } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await abrir(B);
  await semRede(() => editar(A, 'antes', 'do A'));
  await editar(B, 'antes', 'do B');
  await fazer(() => A.mudarContexto([A.comOTexto('do A').id], { titulo: 'Dark' }));
  const vistas = mundo.google.frasesDe('u1').map(f => [f.texto, f.contexto?.titulo]);
  assert.deepStrictEqual(vistas, [['do B', 'Dark']]);
});

test('a Fonte mudada sem rede perde junto com o Contexto que o outro computador mudou depois', async () => {
  const { mundo, A, B, fazer, minerar, abrir, semRede } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await abrir(B);
  const { id } = A.comOTexto('antes');
  await semRede(() => fazer(() => A.mudarContexto([id], { fonte: 'livro', titulo: 'do A' })));
  await fazer(() => B.mudarContexto([id], { titulo: 'do B' }));
  await abrir(A);
  const [{ streaming, contexto }] = mundo.google.frasesDe('u1');
  assert.deepStrictEqual([streaming, contexto.fonte, contexto.titulo], ['netflix', 'netflix', 'do B']);
});

test('a edição sem rede feita depois da edição do outro computador é a que fica', async () => {
  const { A, B, minerar, abrir, semRede, editar, naNuvem } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await abrir(B);
  await editar(B, 'antes', 'do B');
  await semRede(() => editar(A, 'antes', 'do A'));
  await abrir(A);
  assert.deepStrictEqual({ naTela: textos(A.naTela()), naNuvem: naNuvem() }, { naTela: ['do A'], naNuvem: ['do A'] });
});

test('a edição sem rede sobe mesmo que o outro computador tenha mudado depois outro campo da Frase', async () => {
  const { mundo, A, B, fazer, minerar, abrir, semRede, editar } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await abrir(B);
  await semRede(() => editar(A, 'antes', 'do A'));
  await fazer(() => B.mudarContexto([B.comOTexto('antes').id], { titulo: 'Dark' }));
  await abrir(A);
  const vistas = mundo.google.frasesDe('u1').map(f => [f.texto, f.contexto?.titulo]);
  assert.deepStrictEqual(vistas, [['do A', 'Dark']]);
});

test('Palavra e Contexto mudados sem rede sobem mesmo que o outro computador tenha mudado depois outro campo', async () => {
  const { mundo, A, B, fazer, minerar, abrir, semRede, editar } = comDoisComputadores();
  for (const texto of ['uma casa', 'duas', 'tres']) await minerar(A, texto);
  await abrir(A);
  const [uma, duas, tres] = ['uma casa', 'duas', 'tres'].map(texto => A.comOTexto(texto).id);
  await fazer(() => A.marcarPalavra(uma, 'uma', 0));
  for (const id of [uma, duas, tres]) await fazer(() => A.mudarContexto([id], { titulo: 'Friends' }));
  await abrir(B);
  await semRede(async () => {
    await fazer(() => A.marcarPalavra(uma, 'casa', 2));
    await fazer(() => A.mudarContexto([uma], { titulo: 'Dark' }));
    await fazer(() => A.mudarContexto([duas, tres], { titulo: 'Lost' }));
  });
  await fazer(() => B.marcarEnviadas([uma]));
  await editar(B, 'duas', 'duas do B');
  await editar(B, 'tres', 'tres do B');
  await abrir(A);
  const vistas = mundo.google.frasesDe('u1').map(f => [f.texto, f.keywords, f.contexto?.titulo]);
  assert.deepStrictEqual(vistas, [['uma casa', ['uma@0', 'casa@2'], 'Dark'], ['duas do B', [], 'Lost'], ['tres do B', [], 'Lost']]);
});

test('a Palavra marcada sem rede fica quando o texto que chegou à Nuvem é o deste mesmo computador', async () => {
  const { mundo, A, fazer, minerar, abrir, semRede, editar } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  await editar(A, 'antes', 'depois', { segurar: p => p.nome.startsWith('← PATCH') });
  await semRede(async () => {
    await abrir(A);
    await fazer(() => A.marcarPalavra(A.comOTexto('depois').id, 'depois', 0));
  });
  await abrir(A);
  const [{ texto, keywords }] = mundo.google.frasesDe('u1');
  assert.deepStrictEqual({ texto, keywords }, { texto: 'depois', keywords: ['depois@0'] });
});

test('a Frase minerada e editada sem rede sobe inteira na edição seguinte, sem recarregar', async () => {
  const { mundo, A, fazer, minerar, abrir, semRede, editar } = comDoisComputadores();
  await minerar(A, 'outra');
  await abrir(A);
  await semRede(async () => {
    await minerar(A, 'antes');
    await editar(A, 'antes', 'depois');
  });
  await fazer(() => A.marcarPalavra(A.comOTexto('depois').id, 'depois', 0));
  const { texto, keywords, streaming } = mundo.google.frasesDe('u1')[1];
  assert.deepStrictEqual({ texto, keywords, streaming }, { texto: 'depois', keywords: ['depois@0'], streaming: 'netflix' });
});

test('o segundo Contexto não perde do primeiro, que a Nuvem devolve com os campos em outra ordem', async () => {
  const { mundo, A, fazer, minerar, abrir } = comDoisComputadores();
  await minerar(A, 'antes');
  await abrir(A);
  const { id } = A.comOTexto('antes');
  await fazer(() => A.mudarContexto([id], { titulo: 'primeiro' }), { segurar: ehPatch });
  await fazer(() => A.mudarContexto([id], { titulo: 'segundo' }), { segurar: ehPatch });
  await mundo.correr({ segurar: p => p.nome.startsWith('← PATCH') });
  A.fecharOPainel();
  await mundo.correr();
  const [frase] = mundo.google.frasesDe('u1');
  assert.strictEqual(frase.contexto.titulo, 'primeiro');
  mundo.google.gravarFrases('u1', [{ ...frase, contexto: Object.fromEntries(Object.entries(frase.contexto).reverse()) }]);
  await abrir(A);
  assert.strictEqual(mundo.google.frasesDe('u1')[0].contexto.titulo, 'segundo');
});

test('a edição de uma aba não perde da edição da outra aba, deste computador, que chegou à Nuvem depois dela', async () => {
  const { mundo, A, fazer, minerar, abrir, editar, tudoDe } = comDoisComputadores();
  await minerar(A, 'v1');
  await abrir(A);
  const primeiraAba = A.painel;
  await fazer(() => A.abrirOPainel());
  const segundaAba = A.painel;
  A.painel = primeiraAba;
  await editar(A, 'v1', 'v2', { segurar: ehPatch });
  A.painel = segundaAba;
  await editar(A, 'v1', 'v3', { segurar: ehPatch });
  await mundo.correr({ segurar: p => p.nome.startsWith('← PATCH') });
  for (const aba of [segundaAba, primeiraAba]) {
    A.painel = aba;
    A.fecharOPainel();
  }
  await mundo.correr();
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar('v3'));
});

test('a segunda edição não perde da primeira, deste mesmo computador, que chegou à Nuvem depois dela', async () => {
  const { mundo, A, minerar, abrir, editar, tudoDe } = comDoisComputadores();
  await minerar(A, 'v1');
  await abrir(A);
  await editar(A, 'v1', 'v2', { segurar: ehPatch });
  await editar(A, 'v2', 'v3', { segurar: ehPatch });
  await mundo.correr({ segurar: p => p.nome.startsWith('← PATCH') });
  A.fecharOPainel();
  await mundo.correr();
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar('v3'));
});

test('recarregar no instante da edição não deixa o texto velho na tela, nem perde a edição seguinte', async () => {
  const { A, fazer, minerar, abrir, editar, tudoDe } = comDoisComputadores();
  await minerar(A, 'v1');
  await abrir(A);
  await fazer(() => {
    A.editarTexto(A.comOTexto('v1').id, 'v2');
    A.recarregar();
  });
  assert.deepStrictEqual(textos(A.naTela()), ['v2']);
  await editar(A, 'v2', 'v3');
  await abrir(A);
  assert.deepStrictEqual(tudoDe(A), emTodoLugar('v3'));
});
