import assert from 'node:assert/strict';
import test from 'node:test';
import { redeDe } from '../src/rede.mjs';
import { NANOS_DO_USO, semResposta, umPedido, umServico } from './falsos.mjs';

const emDolares = nanos => String(nanos / 1e9);
const planos = dolares => JSON.stringify({ teste: { cartoes: 5, tentativas: 15, pago: false, dolares }, pago: { cartoes: 15, tentativas: 45, pago: true } });

async function reservaDeUmPedido() {
  const servico = umServico({ respostas: semResposta });
  await servico.pedir(umPedido());
  return servico.gastoPorDia()[0];
}

test('o teto de quem nao paga se esgota sem parar quem paga, e o contrario tambem', async () => {
  const reserva = await reservaDeUmPedido();
  for (const [teto, cheio, outro] of [['TETO_DO_TESTE_EM_DOLARES', 'ana', 'bia:pago'], ['TETO_DOS_PAGANTES_EM_DOLARES', 'bia:pago', 'ana']]) {
    const servico = umServico({ env: { [teto]: emDolares(reserva) } });
    assert.equal((await servico.pedir(umPedido(1), { quem: cheio })).status, 200);
    assert.equal((await servico.pedir(umPedido(2), { quem: cheio })).corpo.erro, 'servico_cheio');
    assert.equal((await servico.pedir(umPedido(1), { quem: outro })).status, 200);
  }
});

test('o teto por rede segura contas diferentes na mesma rede, e outra rede passa', async () => {
  const servico = umServico({ env: { TETO_POR_REDE_EM_DOLARES: emDolares(await reservaDeUmPedido()) } });
  assert.equal((await servico.pedir(umPedido(1), { quem: 'ana' })).status, 200);
  const saida = await servico.pedir(umPedido(1), { quem: 'bia:pago' });
  assert.deepEqual([saida.status, saida.corpo.erro], [429, 'rede_cheia']);
  assert.equal((await servico.pedir(umPedido(1), { quem: 'caio', ip: '198.51.100.9' })).status, 200);
});

test('o IP nao fica guardado', async () => {
  const servico = umServico();
  await servico.pedir(umPedido(), { ip: '198.51.100.77' });
  assert.ok(!JSON.stringify([...servico.armazenamento.mapa]).includes('198.51.100.77'));
});

test('o IPv6 conta pelo /64, e o IPv4 inteiro', () => {
  const rede = ip => redeDe(new Request('https://servico.invalid', { headers: { 'cf-connecting-ip': ip } }));
  assert.equal(rede('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), rede('2001:0DB8:0001:0002::1'));
  assert.notEqual(rede('2001:db8:1:2::1'), rede('2001:db8:1:3::1'));
  assert.equal(rede('2001:db8::1'), '2001:db8:0:0');
  assert.notEqual(rede('203.0.113.7'), rede('203.0.113.8'));
  assert.equal(redeDe(new Request('https://servico.invalid')), 'sem-ip');
});

test('o teto em dolares da pessoa conta o gasto real, e so o plano que o tem', async () => {
  const reserva = await reservaDeUmPedido();
  const servico = umServico({ env: { PLANOS: planos((reserva + NANOS_DO_USO) / 1e9) } });
  for (const numero of [1, 2]) assert.equal((await servico.pedir(umPedido(numero))).status, 200);
  assert.equal((await servico.pedir(umPedido(3))).corpo.erro, 'dia_da_pessoa_acabou');
  for (const numero of [1, 2, 3]) assert.equal((await servico.pedir(umPedido(numero), { quem: 'bia:pago' })).status, 200);
});

test('o teto por rede tambem se acerta pelo uso real', async () => {
  const servico = umServico({ env: { TETO_POR_REDE_EM_DOLARES: emDolares(await reservaDeUmPedido() + NANOS_DO_USO) } });
  for (const [numero, quem] of [[1, 'ana'], [2, 'bia']]) assert.equal((await servico.pedir(umPedido(numero), { quem })).status, 200);
});
