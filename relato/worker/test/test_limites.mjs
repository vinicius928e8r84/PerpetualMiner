import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { comOutraInstalacao, comOutroProblema, contrato, copiaDoPedido, umWorker } from './falsos.mjs';

const IP = '203.0.113.7';
const HORA = 3600;
const umRelatoDeOutraPessoa = numero => comOutroProblema(comOutraInstalacao(copiaDoPedido(), numero), numero);
const umProblemaNovo = numero => comOutroProblema(copiaDoPedido(), numero);
const todoOArmazenamento = memoria => JSON.stringify([...memoria.mapa]);

test('o total por hora protege o GitHub: o 21o relato da hora, de redes e instalacoes diferentes, vira 429', async () => {
  const { enviar, github } = umWorker();
  for (let numero = 1; numero <= 20; numero += 1) {
    const saida = await enviar(umRelatoDeOutraPessoa(numero), { ip: `198.51.100.${numero}` });
    assert.ok([200, 201].includes(saida.status), `relato ${numero}: ${saida.status}`);
  }
  const chamadasAntes = github.chamadas.length;
  const saida = await enviar(umRelatoDeOutraPessoa(21), { ip: '198.51.100.21' });
  assert.equal(saida.status, contrato.respostas.limite.status);
  assert.ok(saida.corpo.tentarDepoisDe > 0 && saida.corpo.tentarDepoisDe <= HORA);
  assert.equal(github.chamadas.length, chamadasAntes, 'um relato barrado pelo limite nao toca o GitHub');
});

test('o total por hora volta na hora seguinte', async () => {
  const { enviar, passar } = umWorker();
  for (let numero = 1; numero <= 20; numero += 1) await enviar(umRelatoDeOutraPessoa(numero), { ip: `198.51.100.${numero}` });
  assert.equal((await enviar(umRelatoDeOutraPessoa(21), { ip: '198.51.100.21' })).status, 429);
  passar(HORA);
  assert.ok([200, 201].includes((await enviar(umRelatoDeOutraPessoa(21), { ip: '198.51.100.21' })).status));
});

test('a mesma instalacao tem 20 por dia: 5 por hora durante 4 horas passam, o 21o do dia vira 429 ate a virada do dia', async () => {
  const { enviar, passar } = umWorker();
  for (let hora = 0; hora < 4; hora += 1) {
    for (let numero = 0; numero < 5; numero += 1) assert.equal((await enviar(umProblemaNovo((hora * 5) + numero))).status, 201, `hora ${hora}, relato ${numero}`);
    passar(HORA);
  }
  const saida = await enviar(umProblemaNovo(20));
  assert.equal(saida.status, 429);
  assert.ok(saida.corpo.tentarDepoisDe > HORA, 'o limite do dia espera mais que uma hora');
  assert.ok(saida.corpo.tentarDepoisDe <= 24 * HORA);
  passar(saida.corpo.tentarDepoisDe);
  assert.equal((await enviar(umProblemaNovo(20))).status, 201);
});

test('o IP nao fica guardado: nem inteiro, nem so o SHA-256 dele; so um resumo com a chave secreta', async () => {
  const { enviar, memoria } = umWorker();
  await enviar(copiaDoPedido(), { ip: IP });
  const guardado = todoOArmazenamento(memoria);
  assert.ok(!guardado.includes(IP), 'o IP apareceu no armazenamento');
  const semChave = createHash('sha256').update(`rede:${IP}`).digest('hex').slice(0, 24);
  assert.ok(!guardado.includes(semChave), 'o resumo sem chave apareceu no armazenamento');
  assert.ok([...memoria.mapa.keys()].some(chave => chave.startsWith('c:rede-hora:')), 'o contador da rede existe');
});

test('o contador da rede depende do segredo: com outro segredo, o mesmo IP cai em outra chave', async () => {
  const chaveDaRede = async segredo => {
    const { enviar, memoria } = umWorker({ env: { SEGREDO_DO_IP: segredo } });
    await enviar(copiaDoPedido(), { ip: IP });
    return [...memoria.mapa.keys()].find(chave => chave.startsWith('c:rede-hora:'));
  };
  const primeira = await chaveDaRede('um-segredo');
  assert.equal(await chaveDaRede('um-segredo'), primeira);
  assert.notEqual(await chaveDaRede('outro-segredo'), primeira);
});

test('sem o segredo do IP o Worker nao atende e nao toca o GitHub (500)', async () => {
  const { enviar, github } = umWorker({ env: { SEGREDO_DO_IP: '' } });
  const saida = await enviar(copiaDoPedido());
  assert.equal(saida.status, 500);
  assert.equal(github.chamadas.length, 0);
});
