import assert from 'node:assert/strict';
import test from 'node:test';
import { LIMITES, LIMITES_DA_REPETICAO } from '../src/limites.mjs';
import { comOutraInstalacao, comOutroProblema, copiaDoPedido, REPO_PUBLICO, umGitHubFalso, umWorker } from './falsos.mjs';

const HORA = 3600;
const issuesAbertas = github => github.dosRepos(REPO_PUBLICO).filter(chamada => chamada.metodo === 'POST' && chamada.caminho.endsWith('/issues'));
const comentarios = github => github.chamadas.filter(chamada => chamada.caminho.endsWith('/comments'));
const problema = numero => comOutroProblema(copiaDoPedido(), numero);
const repeticaoPor = (problemaNumero, instalacao) => comOutraInstalacao(problema(problemaNumero), instalacao);
const deRede = numero => ({ ip: `198.51.100.${numero}` });

async function gastarOTeto({ enviar }, quantos, aposCada = () => ({})) {
  for (let numero = 0; numero < quantos; numero += 1) assert.equal((await enviar(problema(numero), aposCada(numero))).status, 201, `problema ${numero}`);
}

test('com o teto da instalacao esgotado (5 por hora), um problema novo e barrado e a repeticao de um deles passa sem abrir issue', async () => {
  const worker = umWorker();
  await gastarOTeto(worker, LIMITES.instalacaoPorHora.limite);
  const { enviar, github } = worker;
  assert.equal((await enviar(problema(99))).status, 429);
  const abertasAntes = issuesAbertas(github).length;
  const saida = await enviar(problema(2));
  assert.equal(saida.status, 200);
  assert.equal(saida.corpo.repetido, true);
  assert.equal(saida.corpo.issue, 3);
  assert.equal(issuesAbertas(github).length, abertasAntes);
  assert.equal(comentarios(github).length, 2, 'um comentario em cada repositorio');
});

test('com o teto da rede esgotado (10 por hora), outra pessoa da mesma rede ainda soma no problema que ja existe', async () => {
  const worker = umWorker();
  for (let numero = 1; numero <= LIMITES.redePorHora.limite; numero += 1) assert.equal((await worker.enviar(comOutraInstalacao(problema(numero), numero))).status, 201);
  assert.equal((await worker.enviar(comOutraInstalacao(problema(50), 50))).status, 429);
  const saida = await worker.enviar(repeticaoPor(4, 77));
  assert.equal(saida.status, 200);
  assert.equal(saida.corpo.repetido, true);
});

test('com o total da hora esgotado (20 por hora), uma repeticao de outra rede e outra instalacao passa; um problema novo nao', async () => {
  const worker = umWorker();
  for (let numero = 1; numero <= LIMITES.totalPorHora.limite; numero += 1) assert.equal((await worker.enviar(comOutraInstalacao(problema(numero), numero), deRede(numero))).status, 201);
  assert.equal((await worker.enviar(comOutraInstalacao(problema(90), 90), deRede(90))).status, 429);
  assert.equal((await worker.enviar(repeticaoPor(7, 91), deRede(91))).status, 200);
});

test('repetir nao gasta o limite: depois de muitas repeticoes ainda cabem os 5 problemas novos da hora e so o sexto e barrado', async () => {
  const { enviar } = umWorker();
  assert.equal((await enviar(problema(0))).status, 201);
  for (let pessoa = 1; pessoa <= 12; pessoa += 1) assert.equal((await enviar(repeticaoPor(0, pessoa))).status, 200, `repeticao ${pessoa}`);
  for (let numero = 1; numero < LIMITES.instalacaoPorHora.limite; numero += 1) assert.equal((await enviar(problema(numero))).status, 201, `problema ${numero}`);
  assert.equal((await enviar(problema(100))).status, 429);
});

test('o teto proprio da repeticao por instalacao: a 21a repeticao da hora vira 429 com a hora da volta, sem tocar o GitHub, e esgotá-lo nao barra um problema novo', async () => {
  const { enviar, github, passar } = umWorker();
  await enviar(problema(0));
  for (let numero = 0; numero < LIMITES_DA_REPETICAO.instalacaoPorHora.limite; numero += 1) assert.equal((await enviar(problema(0))).status, 200, `repeticao ${numero}`);
  const chamadasAntes = github.chamadas.length;
  const saida = await enviar(problema(0));
  assert.equal(saida.status, 429);
  assert.ok(saida.corpo.tentarDepoisDe > 0 && saida.corpo.tentarDepoisDe <= HORA);
  assert.equal(saida.cabecalhos.get('retry-after'), String(saida.corpo.tentarDepoisDe));
  assert.equal(github.chamadas.length, chamadasAntes);
  assert.equal((await enviar(problema(1))).status, 201, 'o teto das repeticoes nao e o das issues novas');
  passar(saida.corpo.tentarDepoisDe);
  assert.equal((await enviar(problema(0))).status, 200);
});

test('o teto proprio da repeticao por rede: 40 repeticoes de instalacoes diferentes passam e a 41a da mesma rede vira 429, de outra rede passa', async () => {
  const { enviar } = umWorker();
  await enviar(problema(0));
  for (let pessoa = 1; pessoa <= LIMITES_DA_REPETICAO.redePorHora.limite; pessoa += 1) assert.equal((await enviar(repeticaoPor(0, pessoa))).status, 200, `repeticao ${pessoa}`);
  const barrada = await enviar(repeticaoPor(0, 500));
  assert.equal(barrada.status, 429);
  assert.ok(barrada.corpo.tentarDepoisDe > 0 && barrada.corpo.tentarDepoisDe <= HORA);
  assert.equal((await enviar(repeticaoPor(0, 501), deRede(1))).status, 200);
});

test('o teto proprio da repeticao no total: 60 repeticoes por hora, de redes e instalacoes diferentes, e a 61a vira 429', async () => {
  const { enviar } = umWorker();
  await enviar(problema(0));
  for (let pessoa = 1; pessoa <= LIMITES_DA_REPETICAO.totalPorHora.limite; pessoa += 1) assert.equal((await enviar(repeticaoPor(0, pessoa), deRede(pessoa))).status, 200, `repeticao ${pessoa}`);
  const barrada = await enviar(repeticaoPor(0, 500), deRede(200));
  assert.equal(barrada.status, 429);
  assert.ok(barrada.corpo.tentarDepoisDe > 0 && barrada.corpo.tentarDepoisDe <= HORA);
});

test('o que abre issue continua gastando: outro minuto sem descricao nem codigo (a mesma pessoa de novo) conta no teto, e o clique repetido no mesmo minuto nao', async () => {
  const { enviar, github } = umWorker();
  const semDescricao = hora => {
    const pedido = copiaDoPedido();
    delete pedido.descricao;
    return { ...pedido, publico: { ...pedido.publico, hora, erros: [] } };
  };
  for (let minuto = 0; minuto < LIMITES.instalacaoPorHora.limite; minuto += 1) assert.equal((await enviar(semDescricao(`2026-12-11T03:${String(10 + minuto)}Z`))).status, 201);
  assert.equal((await enviar(semDescricao('2026-12-11T03:40Z'))).status, 429);
  const saida = await enviar(semDescricao('2026-12-11T03:14Z'));
  assert.equal(saida.status, 200, 'o clique repetido do ultimo minuto e repeticao');
  assert.equal(issuesAbertas(github).length, LIMITES.instalacaoPorHora.limite);
});

test('um relato novo barrado pelo limite nao pede titulo a IA', async () => {
  let pedidos = 0;
  const worker = umWorker({ env: { AI: { run: async () => { pedidos += 1; return { response: 'Titulo' }; } } } });
  await gastarOTeto(worker, LIMITES.instalacaoPorHora.limite);
  const antes = pedidos;
  assert.equal(antes, LIMITES.instalacaoPorHora.limite, 'a IA foi chamada uma vez por issue nova');
  assert.equal((await worker.enviar(problema(99))).status, 429);
  assert.equal(pedidos, antes);
});

test('o relato que ficou so na issue privada (em revisao) tambem soma sem gastar o limite', async () => {
  const worker = umWorker();
  const emRevisao = numero => ({ ...problema(numero), descricao: `Escreva para ana@example.com sobre o problema ${numero}.` });
  for (let numero = 0; numero < LIMITES.instalacaoPorHora.limite; numero += 1) assert.equal((await worker.enviar(emRevisao(numero))).status, 202);
  assert.equal((await worker.enviar(emRevisao(99))).status, 429);
  const repetido = await worker.enviar(emRevisao(1));
  assert.equal(repetido.status, 202);
  assert.deepEqual(repetido.corpo, { emRevisao: true });
});

test('a nova tentativa que completa a issue publica que faltou ainda gasta o limite, porque abre uma issue', async () => {
  let falhar = true;
  const github = umGitHubFalso({ falhaEm: ({ metodo, caminho }) => falhar && metodo === 'POST' && caminho === `/repos/${REPO_PUBLICO}/issues` });
  const { enviar } = umWorker({ github });
  assert.equal((await enviar(problema(0))).status, 503);
  falhar = false;
  for (let numero = 1; numero < LIMITES.instalacaoPorHora.limite; numero += 1) assert.equal((await enviar(problema(numero))).status, 201);
  const saida = await enviar(problema(0));
  assert.equal(saida.status, 429);
});
