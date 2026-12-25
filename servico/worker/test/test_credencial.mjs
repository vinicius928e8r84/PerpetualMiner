import assert from 'node:assert/strict';
import test from 'node:test';
import { CREDENCIAIS_POR_CONTA } from '../src/credenciais.mjs';
import { criarOVerificadorDoFirebase } from '../src/firebase.mjs';
import { HORA, MEIO_DIA_EM_BRASILIA, umPedido, umServico } from './falsos.mjs';

const PROJETO = 'projeto-de-mentira';
const SEGUNDOS = MEIO_DIA_EM_BRASILIA / 1000;
const ALGORITMO = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };

const par = await crypto.subtle.generateKey(ALGORITMO, true, ['sign', 'verify']);
const outroPar = await crypto.subtle.generateKey(ALGORITMO, true, ['sign', 'verify']);
const jwk = { ...await crypto.subtle.exportKey('jwk', par.publicKey), kid: 'a' };
const emBase64 = valor => Buffer.from(typeof valor === 'string' ? valor : JSON.stringify(valor)).toString('base64url');

const daContaGoogle = identificador => ({ firebase: { sign_in_provider: 'google.com', identities: { 'google.com': [identificador] } } });

async function token(extras = {}, { cabecalho = { alg: 'RS256', kid: 'a' }, chave = par.privateKey } = {}) {
  const dados = {
    aud: PROJETO, iss: `https://securetoken.google.com/${PROJETO}`, sub: 'uid-da-ana',
    iat: SEGUNDOS - 10, auth_time: SEGUNDOS - 10, exp: SEGUNDOS + 3600, ...daContaGoogle('google-da-ana'), ...extras,
  };
  const assinado = `${emBase64(cabecalho)}.${emBase64(dados)}`;
  const assinatura = await crypto.subtle.sign(ALGORITMO.name, chave, Buffer.from(assinado));
  return `${assinado}.${Buffer.from(assinatura).toString('base64url')}`;
}

function verificador(agora = () => MEIO_DIA_EM_BRASILIA) {
  const idas = [];
  const buscar = async url => {
    idas.push(url);
    return Response.json(url.endsWith('/.well-known/openid-configuration') ? { jwks_uri: 'https://chaves.invalid/jwk' } : { keys: [jwk] });
  };
  const conferir = criarOVerificadorDoFirebase({ projeto: PROJETO, agora, buscar });
  return { conferir, idas };
}

test('o token da conta Google vale, e as chaves ficam guardadas por uma hora', async () => {
  let agora = MEIO_DIA_EM_BRASILIA;
  const { conferir, idas } = verificador(() => agora);
  assert.equal(await conferir(await token()), 'google-da-ana');
  await conferir(await token());
  assert.deepEqual(idas, [`https://securetoken.google.com/${PROJETO}/.well-known/openid-configuration`, 'https://chaves.invalid/jwk']);
  agora += HORA;
  await conferir(await token({ exp: SEGUNDOS + 7200 }));
  assert.equal(idas.length, 4);
});

const RUINS = {
  'de outro projeto': [{ aud: 'outro' }],
  'de outro emissor': [{ iss: 'https://securetoken.google.com/outro' }],
  'vencido': [{ exp: SEGUNDOS }],
  'do futuro': [{ iat: SEGUNDOS + 301 }],
  'sem a hora da entrada': [{ auth_time: undefined }],
  'sem a pessoa': [{ sub: '' }],
  'de conta anonima': [{ firebase: { sign_in_provider: 'anonymous' } }],
  'de e-mail e senha': [{ firebase: { sign_in_provider: 'password' } }],
  'sem o identificador da conta Google': [{ firebase: { sign_in_provider: 'google.com' } }],
  'com a lista de contas Google vazia': [{ firebase: { sign_in_provider: 'google.com', identities: { 'google.com': [] } } }],
  'com o identificador da conta Google vazio': [daContaGoogle('')],
  'com o identificador da conta Google que nao e texto': [daContaGoogle({ id: 'google-da-ana' })],
  'sem assinatura': [{}, { cabecalho: { alg: 'none', kid: 'a' } }],
  'de chave desconhecida': [{}, { cabecalho: { alg: 'RS256', kid: 'b' } }],
  'assinado por outro': [{}, { chave: outroPar.privateKey }],
};

for (const [caso, argumentos] of Object.entries(RUINS)) {
  test(`token ${caso}: nao vale`, async () => {
    assert.equal(await verificador().conferir(await token(...argumentos)), null);
  });
}

test('token com null no lugar do cabecalho ou dos dados e recusado sem erro', async () => {
  const { conferir } = verificador();
  const [cabecalho, corpo] = (await token()).split('.');
  for (const ruim of [`${emBase64('null')}.${corpo}.AA`, `${cabecalho}.${emBase64('null')}.AA`, `${emBase64('null')}.${emBase64('null')}.AA`]) assert.equal(await conferir(ruim), null);
});

test('o que nao e um token nao vale', async () => {
  for (const lixo of ['', 'abc', 'a.b.c', `${await token()}.a`]) assert.equal(await verificador().conferir(lixo), null);
});

test('um teste por conta Google, com o token e as rotas de verdade', async () => {
  const servico = umServico({
    conferirCredencial: null,
    conferirConta: verificador().conferir,
    env: { TESTE_EM_DIAS: '7', TESTE_PEDE_CARTAO_DE_CREDITO: 'nao', GRATUITO_EM_CARTOES_POR_DIA: '0' },
  });
  const comecar = async (dados, instalacao) => {
    const portador = await nova(servico, await token(dados));
    return { portador, plano: (await servico.pedir({ instalacao }, { caminho: '/plano/teste', portador })).corpo.plano };
  };
  assert.equal((await comecar({}, 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee')).plano, 'teste');
  servico.passar(7 * 24 * HORA);
  const depois = await comecar({ sub: 'outro-uid' }, 'aaaaaaaa-bbbb-4ccc-8ddd-ffffffffffff');
  assert.equal(depois.plano, 'gratuito');
  assert.equal(await usar(servico, depois.portador), 403);
  assert.equal((await comecar({ sub: 'uid-da-bia', ...daContaGoogle('google-da-bia') }, 'aaaaaaaa-bbbb-4ccc-8ddd-ffffffffffff')).plano, 'teste');
});

const contas = { 'token-da-ana': 'uid-da-ana', 'token-da-bia': 'uid-da-bia' };
const comContas = () => umServico({ conferirCredencial: null, conferirConta: async portador => contas[portador] ?? null, planoDe: async () => 'curto' });

const nova = async (servico, quem = 'token-da-ana') => (await servico.pedir('', { caminho: '/credencial', quem })).corpo.credencial;
const usar = async (servico, portador, numero = 1) => (await servico.pedir(umPedido(numero), { portador })).status;
const tirar = async (servico, portador) => (await servico.pedir('', { caminho: '/credencial', metodo: 'DELETE', portador })).status;

test('a conta troca o token por uma credencial, e so a credencial pede Cartao', async () => {
  const servico = comContas();
  const credencial = await nova(servico);
  assert.match(credencial, /^pm_[0-9a-f]{64}$/);
  assert.equal(await usar(servico, 'token-da-ana'), 401);
  assert.equal(await usar(servico, `pm_${'0'.repeat(64)}`), 401);
  assert.equal(await usar(servico, credencial), 200);
  assert.ok(!JSON.stringify([...servico.armazenamento.mapa]).includes(credencial));
  assert.ok(!JSON.stringify([...servico.armazenamento.mapa]).includes('uid-da-ana'));
});

test('duas credenciais da mesma conta somam no mesmo teto', async () => {
  const servico = comContas();
  assert.equal(await usar(servico, await nova(servico), 1), 200);
  assert.equal(await usar(servico, await nova(servico), 2), 429);
});

test('sem token de conta nao nasce credencial', async () => {
  const servico = comContas();
  const saida = await servico.pedir('', { caminho: '/credencial', quem: 'token-falso' });
  assert.equal(saida.status, 401);
  assert.equal(servico.armazenamento.mapa.size, 0);
});

test('a credencial revoga a si mesma, e o token da conta revoga todas as dela', async () => {
  const servico = comContas();
  const [a, b, c] = [await nova(servico), await nova(servico), await nova(servico)];
  const daBia = await nova(servico, 'token-da-bia');
  assert.equal(await tirar(servico, a), 204);
  assert.equal(await usar(servico, a), 401);
  assert.equal(await usar(servico, b), 200);
  assert.equal(await tirar(servico, 'token-da-ana'), 204);
  assert.equal(await usar(servico, c, 2), 401);
  assert.equal(await usar(servico, daBia), 200);
  assert.equal(await tirar(servico, 'token-falso'), 401);
});

test('a conta guarda um numero fechado de credenciais, e a mais velha cai', async () => {
  const servico = comContas();
  const todas = [];
  for (let vez = 0; vez <= CREDENCIAIS_POR_CONTA; vez += 1) todas.push(await nova(servico));
  assert.equal(await usar(servico, todas[0]), 401);
  assert.equal(await usar(servico, todas[1]), 200);
});

test('a limpeza do dia nao apaga a credencial', async () => {
  const servico = comContas();
  const credencial = await nova(servico);
  servico.passar(72 * HORA);
  await servico.objeto.alarm();
  assert.equal(await usar(servico, credencial), 200);
});

test('com conta para conferir e sem o plano configurado o servico nao sobe e diz o que falta', () => {
  assert.throws(() => umServico({ conferirCredencial: null, conferirConta: async () => 'uid' }), /o serviço não sobe: TESTE_EM_DIAS/);
});
