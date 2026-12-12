import assert from 'node:assert/strict';
import test from 'node:test';
import { comOutraInstalacao, copiaDoPedido, REPO_PRIVADO, REPO_PUBLICO, todoOTexto, umWorker } from './falsos.mjs';

const ERRO_DE_FUNDO = { contexto: 'painel', nome: 'TypeError', arquivo: 'painel/painel-anki-previa.js', linha: 81, vezes: 4, quando: '2026-12-11T03:35Z' };

function umRelatoSemDescricao({ tela = 'boas-vindas/passo-7', hora = '2026-12-11T03:35Z', numero = 1, erro = ERRO_DE_FUNDO } = {}) {
  const pedido = comOutraInstalacao(copiaDoPedido(), numero);
  delete pedido.descricao;
  Object.assign(pedido.publico, { tela, hora, erros: erro ? [erro] : [] });
  return pedido;
}

const issuesAbertas = (github, repo) => github.dosRepos(repo).filter(chamada => chamada.metodo === 'POST' && chamada.caminho.endsWith('/issues'));
const comentarios = github => github.chamadas.filter(chamada => chamada.caminho.endsWith('/comments'));
const comentariosPublicos = github => comentarios(github).filter(chamada => chamada.caminho.startsWith(`/repos/${REPO_PUBLICO}/`));

test('a mesma pessoa, sem descricao e sem codigo, relatando de novo em outro minuto vira issue nova, mesmo com o erro igual (#1064)', async () => {
  const { enviar, github } = umWorker();
  const primeiro = await enviar(umRelatoSemDescricao({ hora: '2026-12-11T03:35Z' }));
  const segundo = await enviar(umRelatoSemDescricao({ hora: '2026-12-11T03:36Z', erro: { ...ERRO_DE_FUNDO, vezes: 6 } }));
  const terceiro = await enviar(umRelatoSemDescricao({ hora: '2026-12-11T03:37Z' }));
  assert.deepEqual([primeiro.status, segundo.status, terceiro.status], [201, 201, 201]);
  assert.deepEqual([primeiro.corpo.issue, segundo.corpo.issue, terceiro.corpo.issue], [1, 2, 3]);
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 3);
  assert.equal(issuesAbertas(github, REPO_PRIVADO).length, 3);
  assert.equal(comentarios(github).length, 0);
});

test('telas diferentes da mesma pessoa continuam issues diferentes (#1064 e #1067)', async () => {
  const { enviar } = umWorker();
  const passo7 = await enviar(umRelatoSemDescricao({ tela: 'boas-vindas/passo-7' }));
  const popup = await enviar(umRelatoSemDescricao({ tela: 'popup', hora: '2026-12-11T03:38Z' }));
  assert.deepEqual([passo7.corpo.issue, popup.corpo.issue], [1, 2]);
});

test('o clique repetido (a mesma pessoa, o mesmo minuto) vira comentario na issue, sem "mais uma pessoa"', async () => {
  const { enviar, github } = umWorker();
  await enviar(umRelatoSemDescricao());
  const saida = await enviar(umRelatoSemDescricao());
  const terceiro = await enviar(umRelatoSemDescricao());
  assert.equal(saida.status, 200);
  assert.equal(saida.corpo.repetido, true);
  assert.equal(terceiro.corpo.issue, 1);
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 1);
  const publicos = comentariosPublicos(github);
  assert.match(publicos[0].corpo.body, /^\*\*A mesma pessoa reportou de novo\*\* \(2 vezes\)\./);
  assert.match(publicos[1].corpo.body, /^\*\*A mesma pessoa reportou de novo\*\* \(3 vezes\)\./);
  assert.ok(comentarios(github).every(chamada => !chamada.corpo.body.includes('Mais uma pessoa viu isto')));
});

test('sem hora no relato nao ha como provar o mesmo clique: a mesma pessoa abre issue nova', async () => {
  const { enviar, github } = umWorker();
  const semHora = () => {
    const pedido = umRelatoSemDescricao();
    delete pedido.publico.hora;
    return pedido;
  };
  await enviar(semHora());
  assert.equal((await enviar(semHora())).status, 201);
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 2);
});

test('o clique repetido leva os anexos para a issue privada, e so para ela', async () => {
  const { enviar, github } = umWorker();
  const anexo = `data:image/png;base64,${Buffer.alloc(300, 7).toString('base64')}`;
  await enviar(umRelatoSemDescricao());
  const repetido = umRelatoSemDescricao();
  repetido.privado.anexos = [anexo];
  await enviar(repetido);
  const arquivos = github.dosRepos(REPO_PRIVADO).filter(chamada => chamada.metodo === 'PUT');
  assert.equal(arquivos.length, 1);
  const privados = comentarios(github).filter(chamada => chamada.caminho.startsWith(`/repos/${REPO_PRIVADO}/`));
  assert.match(privados[0].corpo.body, /^\*\*A mesma pessoa reportou de novo\*\* \(2 vezes\)\./);
  assert.match(privados[0].corpo.body, /## Imagens anexadas/);
  assert.ok(!todoOTexto(github.dosRepos(REPO_PUBLICO)).includes('Imagens anexadas'));
});

test('sem descricao, o mesmo erro vindo de pessoas diferentes continua agrupando, e conta as pessoas, nao os relatos', async () => {
  const { enviar, github } = umWorker();
  await enviar(umRelatoSemDescricao({ numero: 1 }));
  const outra = await enviar(umRelatoSemDescricao({ numero: 2 }));
  assert.equal(outra.status, 200);
  assert.equal(outra.corpo.issue, 1);
  await enviar(umRelatoSemDescricao({ numero: 2 }));
  const terceira = await enviar(umRelatoSemDescricao({ numero: 3 }));
  assert.equal(terceira.corpo.issue, 1);
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 1);
  const publicos = comentariosPublicos(github).map(chamada => chamada.corpo.body.split('\n')[0]);
  assert.deepEqual(publicos, [
    '**Mais uma pessoa viu isto** (2 pessoas no total).',
    '**A mesma pessoa reportou de novo** (2 vezes).',
    '**Mais uma pessoa viu isto** (3 pessoas no total).',
  ]);
});

test('o problema novo de uma pessoa nao tira as outras da issue antiga nem recomeca a conta (A, B, A em outro minuto, C, B)', async () => {
  const { enviar, github } = umWorker();
  const a1 = await enviar(umRelatoSemDescricao({ numero: 1, hora: '2026-12-11T03:35Z' }));
  const b1 = await enviar(umRelatoSemDescricao({ numero: 2, hora: '2026-12-11T03:35Z' }));
  const a2 = await enviar(umRelatoSemDescricao({ numero: 1, hora: '2026-12-11T03:50Z' }));
  const c = await enviar(umRelatoSemDescricao({ numero: 3, hora: '2026-12-11T03:51Z' }));
  const b2 = await enviar(umRelatoSemDescricao({ numero: 2, hora: '2026-12-11T03:35Z' }));
  const a2DeNovo = await enviar(umRelatoSemDescricao({ numero: 1, hora: '2026-12-11T03:50Z' }));
  const d = await enviar(umRelatoSemDescricao({ numero: 4, hora: '2026-12-11T03:53Z' }));
  assert.deepEqual([a1, b1, a2, c, b2, a2DeNovo, d].map(saida => saida.corpo.issue), [1, 1, 2, 1, 1, 2, 1]);
  assert.deepEqual([a1, b1, a2, c, b2, a2DeNovo, d].map(saida => saida.status), [201, 200, 201, 200, 200, 200, 200]);
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 2);
  const naAntiga = comentariosPublicos(github).filter(chamada => chamada.caminho.includes('/issues/1/')).map(chamada => chamada.corpo.body.split('\n')[0]);
  assert.deepEqual(naAntiga, [
    '**Mais uma pessoa viu isto** (2 pessoas no total).',
    '**Mais uma pessoa viu isto** (3 pessoas no total).',
    '**A mesma pessoa reportou de novo** (2 vezes).',
    '**Mais uma pessoa viu isto** (4 pessoas no total).',
  ]);
  const naNova = comentariosPublicos(github).filter(chamada => chamada.caminho.includes('/issues/2/')).map(chamada => chamada.corpo.body.split('\n')[0]);
  assert.deepEqual(naNova, ['**A mesma pessoa reportou de novo** (2 vezes).']);
});

test('sem descricao, sem codigo e sem erro, o relato nao agrupa com o de outra pessoa na mesma tela e versao', async () => {
  const { enviar, github } = umWorker();
  const primeiro = await enviar(umRelatoSemDescricao({ numero: 1, erro: null }));
  const segundo = await enviar(umRelatoSemDescricao({ numero: 2, erro: null }));
  assert.deepEqual([primeiro.status, segundo.status], [201, 201]);
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 2);
});

test('sem descricao, sem codigo e sem erro, a mesma pessoa em outro minuto abre issue nova, e no mesmo minuto repete', async () => {
  const { enviar, github } = umWorker();
  await enviar(umRelatoSemDescricao({ erro: null, hora: '2026-12-11T03:35Z' }));
  assert.equal((await enviar(umRelatoSemDescricao({ erro: null, hora: '2026-12-11T03:35Z' }))).status, 200);
  assert.equal((await enviar(umRelatoSemDescricao({ erro: null, hora: '2026-12-11T03:50Z' }))).status, 201);
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 2);
});

test('com o mesmo erro e o mesmo codigo, pessoas diferentes agrupam, e a conta e de pessoas', async () => {
  const { enviar, github } = umWorker();
  const comCodigo = numero => {
    const pedido = umRelatoSemDescricao({ numero });
    pedido.publico.codigo = 'MIN-03';
    return pedido;
  };
  await enviar(comCodigo(1));
  assert.equal((await enviar(comCodigo(2))).corpo.repetido, true);
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 1);
  assert.match(comentariosPublicos(github)[0].corpo.body, /\(2 pessoas no total\)/);
});

test('com codigo e sem descricao, a mesma pessoa continua agrupando como antes (a regra nova e so para quem nao diz nada)', async () => {
  const { enviar, github } = umWorker();
  const comCodigo = hora => {
    const pedido = umRelatoSemDescricao({ hora });
    pedido.publico.codigo = 'MIN-03';
    return pedido;
  };
  await enviar(comCodigo('2026-12-11T03:35Z'));
  assert.equal((await enviar(comCodigo('2026-12-11T03:50Z'))).corpo.repetido, true);
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 1);
  assert.match(comentariosPublicos(github)[0].corpo.body, /^\*\*A mesma pessoa reportou de novo\*\* \(2 vezes\)\./);
});

test('com descricao, a mesma pessoa repetindo em outro minuto agrupa como antes, dizendo que e a mesma pessoa', async () => {
  const { enviar, github } = umWorker();
  const comDescricao = hora => {
    const pedido = umRelatoSemDescricao({ hora });
    pedido.descricao = 'A tela do passo 7 nao avanca.';
    return pedido;
  };
  await enviar(comDescricao('2026-12-11T03:35Z'));
  assert.equal((await enviar(comDescricao('2026-12-11T05:07Z'))).corpo.repetido, true);
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 1);
  assert.match(comentariosPublicos(github)[0].corpo.body, /A mesma pessoa reportou de novo\*\* \(2 vezes\)/);
});

test('o estado nunca guarda o id da instalacao, so o resumo', async () => {
  const { enviar, memoria } = umWorker();
  const pedido = umRelatoSemDescricao();
  await enviar(pedido);
  await enviar(umRelatoSemDescricao({ numero: 2 }));
  const impressoes = [...memoria.mapa].filter(([chave]) => chave.startsWith('i:'));
  assert.equal(impressoes.length, 1);
  const guardado = JSON.stringify(impressoes);
  assert.ok(!guardado.includes(pedido.instalacao));
  assert.ok(!guardado.includes('22222222-2222-4333-8444'));
  assert.equal(Object.keys(impressoes[0][1].valor.pessoas).length, 2);
});

test('um registro de antes da contagem por pessoa (so com "vezes") continua repetindo, sem quebrar', async () => {
  const { enviar, github, memoria } = umWorker();
  await enviar(umRelatoSemDescricao({ numero: 1 }));
  const [chave, guardado] = [...memoria.mapa].find(([nome]) => nome.startsWith('i:'));
  const { pessoas, ...antigo } = guardado.valor;
  memoria.mapa.set(chave, { ...guardado, valor: { ...antigo, vezes: 3 } });
  const saida = await enviar(umRelatoSemDescricao({ numero: 2 }));
  assert.equal(saida.status, 200);
  assert.match(comentariosPublicos(github)[0].corpo.body, /\(2 pessoas no total\)/);
});
