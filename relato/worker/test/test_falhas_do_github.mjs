import assert from 'node:assert/strict';
import test from 'node:test';
import { contrato, copiaDoPedido, copiaDoPedidoCompleto, REPO_PRIVADO, REPO_PUBLICO, umGitHubFalso, umWorker } from './falsos.mjs';

const abre = (repo, chamada) => chamada.metodo === 'POST' && chamada.caminho === `/repos/${repo}/issues`;
const issuesAbertas = (github, repo) => github.chamadas.filter(chamada => abre(repo, chamada));
const arquivosGravados = github => github.chamadas.filter(chamada => chamada.metodo === 'PUT');

for (const recusa of [403, 429, 500]) {
  test(`o GitHub recusa com ${recusa}: 503 sem corpo e uma unica tentativa na mesma chamada`, async () => {
    const github = umGitHubFalso({ falhaEm: chamada => (abre(REPO_PRIVADO, chamada) ? recusa : false) });
    const { enviar } = umWorker({ github });
    const saida = await enviar(copiaDoPedido());
    assert.equal(saida.status, contrato.respostas.indisponivel.status);
    assert.equal(saida.corpo, null);
    assert.equal(issuesAbertas(github, REPO_PRIVADO).length, 1, 'o Worker nao tenta de novo');
  });
}

function umGitHubQueRecusaAPublica() {
  const estado = { recusando: true };
  const github = umGitHubFalso({ falhaEm: chamada => (estado.recusando && abre(REPO_PUBLICO, chamada) ? 403 : false) });
  return { github, estado };
}

test('se a issue publica nao abre, a privada nao diz que o filtro tirou algo', async () => {
  const { github } = umGitHubQueRecusaAPublica();
  const { enviar } = umWorker({ github });
  assert.equal((await enviar(copiaDoPedido())).status, 503);
  const privada = issuesAbertas(github, REPO_PRIVADO)[0].corpo.body;
  assert.ok(!privada.includes('o filtro tirou algo'));
  assert.match(privada, /issue pública ainda não foi aberta/);
});

test('repetir depois de a publica falhar nao abre outra privada nem grava as imagens de novo', async () => {
  const { github, estado } = umGitHubQueRecusaAPublica();
  const { enviar } = umWorker({ github });
  const pedido = copiaDoPedidoCompleto();
  assert.equal((await enviar(pedido)).status, 503);
  assert.equal((await enviar(pedido)).status, 503);
  assert.equal(issuesAbertas(github, REPO_PRIVADO).length, 1);
  assert.equal(arquivosGravados(github).length, 3);
  estado.recusando = false;
  const saida = await enviar(pedido);
  assert.equal(saida.status, 201);
  assert.equal(saida.corpo.issue, 1);
  assert.equal(issuesAbertas(github, REPO_PRIVADO).length, 1, 'continua uma privada so');
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 3, 'duas recusadas e uma aberta');
  assert.equal(arquivosGravados(github).length, 3);
});

test('a privada ganha o link da publica que abriu na nova tentativa, com as imagens do primeiro envio', async () => {
  const { github, estado } = umGitHubQueRecusaAPublica();
  const { enviar } = umWorker({ github });
  await enviar(copiaDoPedidoCompleto());
  estado.recusando = false;
  await enviar(copiaDoPedidoCompleto());
  const reescrita = github.chamadas.find(chamada => chamada.metodo === 'PATCH' && chamada.caminho.startsWith(`/repos/${REPO_PRIVADO}/`));
  assert.match(reescrita.corpo.body, new RegExp(`Relato público: ${REPO_PUBLICO}#1`));
  assert.match(reescrita.corpo.body, /relatos\/2026-12\/sorteio-1\/captura.jpg/);
});

test('depois de a publica abrir, o mesmo relato volta a ser so um repetido', async () => {
  const { github, estado } = umGitHubQueRecusaAPublica();
  const { enviar } = umWorker({ github });
  await enviar(copiaDoPedido());
  estado.recusando = false;
  assert.equal((await enviar(copiaDoPedido())).status, 201);
  const terceira = await enviar(copiaDoPedido());
  assert.equal(terceira.status, 200);
  assert.equal(terceira.corpo.repetido, true);
  assert.equal(issuesAbertas(github, REPO_PUBLICO).length, 2);
});
