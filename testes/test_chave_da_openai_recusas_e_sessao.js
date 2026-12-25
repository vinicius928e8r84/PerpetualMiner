'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FONTES = ['lib/chave-legada.js', 'lib/chave-da-openai.js'].map(arquivo => [arquivo, fs.readFileSync(path.join(__dirname, '..', arquivo), 'utf8')]);
const MARCA = 'pm_chave_openai';
const MOTIVO = { SEM_RESPOSTA: 'sem_resposta', A_PAREAR: 'a_parear' };
const DONO = { configurada: true, ultimos4: 'abcd', conta: 'A', versao: 2, naoEnviada: false };
const SEM_CHAVE = { configurada: false, versao: 3, conta: '', naoEnviada: false };
let terminou = false;
process.on('exit', () => {
  if (terminou) return;
  console.error('o teste parou no meio: uma promessa nunca resolveu');
  process.exitCode = 1;
});

const depois = () => new Promise(resolver => setTimeout(resolver, 2));

const aceita = extra => ({ status: 200, dados: { ok: true, ...extra } });
const comDono = dono => ({ status: 200, dados: { openai: dono } });
const recusada = (status, error) => ({ status, codigo: error, dados: { ok: false, error } });

const PADRAO = { estados: [comDono(DONO)], respostas: {}, legado: {}, armazenado: {}, uid: 'A', logado: true, ligada: true, limpezaFalha: false };

const oProximo = fila => (fila.length > 1 ? fila.shift() : fila[0]);

function conexaoDeMentira(mundo, estados, respostas) {
  const filaDeEstados = [...estados];
  return async (pedido, { prazoMs }) => {
    mundo.pedidos.push({ ...pedido, prazoMs });
    await depois();
    if (pedido.caminho === '/ia/estado') return oProximo(filaDeEstados);
    const fila = respostas[pedido.caminho];
    if (!fila) throw new Error(`sem resposta combinada para ${pedido.caminho}`);
    return oProximo(fila);
  };
}

function storageDeMentira(armazenamento) {
  return {
    get: async padrao => {
      await depois();
      if (typeof padrao === 'string') return padrao in armazenamento ? { [padrao]: armazenamento[padrao] } : {};
      return Object.fromEntries(Object.entries(padrao).map(([chave, valor]) => [chave, chave in armazenamento ? armazenamento[chave] : valor]));
    },
    set: async valores => { await depois(); Object.assign(armazenamento, valores); },
    remove: async chave => { await new Promise(ok => setTimeout(ok, 5)); delete armazenamento[chave]; },
  };
}

function carregar(opcoes = {}) {
  const { estados, respostas, legado, armazenado, uid, logado, ligada, limpezaFalha } = { ...PADRAO, ...opcoes };
  const mundo = { pedidos: [], aberturas: 0, ouvidos: 0, uidDaSessao: uid, legado: new Map(Object.entries(legado)) };
  const armazenamento = { ...(logado ? { pm_user_info: { uid } } : {}), ...armazenado };
  mundo.armazenamento = armazenamento;
  mundo.fechamentos = 0;

  const transacao = () => {
    const tx = {
      error: new Error('o banco não apagou'),
      objectStore: () => ({
        get: chave => ({ result: mundo.legado.get(chave) }),
        clear: () => { tx.apaga = true; },
      }),
    };
    setTimeout(() => {
      if (tx.apaga && limpezaFalha) return tx.onerror();
      if (tx.apaga) mundo.legado.clear();
      tx.oncomplete();
    }, 1);
    return tx;
  };

  const raiz = {
    ConversaComOAnki: {
      MOTIVO,
      pedir: conexaoDeMentira(mundo, estados, respostas),
    },
    PedidoAoAnki: {
      estadoDaIA: () => ({ caminho: '/ia/estado' }),
      chaveDaOpenAI: () => ({ caminho: '/ia/openai/chave' }),
      apagarChaveDaOpenAI: () => ({ caminho: '/ia/openai/chave/apagar' }),
      sincronizarChaveDaOpenAI: () => ({ caminho: '/ia/openai/sincronizar' }),
      vincularLegadoDaOpenAI: () => ({ caminho: '/ia/openai/legado' }),
    },
    Sincronizacao: {
      lerCredenciais: async () => (mundo.uidDaSessao ? { uid: mundo.uidDaSessao } : null),
      MOTIVO: { EXPIROU: 'expirou', RECUSADO: 'recusado' },
      erroDaNuvem: (mensagem, extra) => Object.assign(new Error(mensagem), extra),
    },
    ConexaoAnki: { SITUACAO: { LIGADA: 'ligada' }, conferir: async () => (ligada ? 'ligada' : 'desligada') },
  };
  const contexto = vm.createContext({
    navigator: { locks: { request: (_, fazer) => fazer() } },
    indexedDB: {
      open() {
        mundo.aberturas++;
        const pedido = { result: { transaction: transacao, close: () => { mundo.fechamentos++; } } };
        setTimeout(() => pedido.onsuccess(), 1);
        return pedido;
      },
    },
    chrome: { storage: { local: storageDeMentira(armazenamento) } },
    PerpetualMiner: raiz,
  });
  contexto.globalThis = contexto;
  for (const [arquivo, fonte] of FONTES) vm.runInContext(fonte, contexto, { filename: arquivo });
  mundo.chave = raiz.ChaveDaOpenAI;
  mundo.chave.aoMudar(() => mundo.ouvidos++);
  mundo.sessao = { verificarAtiva() {}, token: async () => 'token', invalidar() {} };
  mundo.foram = caminho => mundo.pedidos.filter(pedido => pedido.caminho === caminho).length;
  return mundo;
}

async function cadaRecusaTemOSeuMotivo() {
  const casos = [
    [400, 'openai_key_rejected', 'recusada'],
    [402, 'openai_no_credit', 'sem_credito'],
    [403, 'openai_org_not_verified', 'organizacao_nao_verificada'],
    [502, 'openai_unreachable', 'openai_fora_do_ar'],
    [409, 'other_account_unsent', 'outra_conta_pendente'],
    [409, 'legacy_key_unbound', 'legado_pendente'],
    [400, 'invalid_request', 'conexao_com_erro'],
    [500, 'internal_error', 'conexao_com_erro'],
    [403, 'origin_not_allowed', 'conexao_com_erro'],
    [401, 'outra_coisa', 'conexao_com_erro', 'resposta_invalida'],
  ];
  for (const [status, codigo, motivo, noDetalhe = codigo] of casos) {
    const mundo = carregar({ respostas: { '/ia/openai/chave': [recusada(status, codigo)] }, legado: { openai: 'sk-antiga' } });
    const desfecho = await mundo.chave.confirmar('sk-nova');
    assert.deepStrictEqual({ ...desfecho }, { ok: false, motivo, detalhes: `HTTP ${status} · ${noDetalhe}` }, codigo);
    assert.strictEqual(mundo.legado.size, 1, `${codigo}: a chave recusada não apaga a antiga`);
  }
}

async function sessaoExpiradaEFaltaDeResposta() {
  const mundo = carregar({ respostas: { '/ia/openai/chave': [recusada(401, 'session_expired')] } });
  assert.strictEqual((await mundo.chave.confirmar('sk-nova')).motivo, 'sem_conexao');
  assert.strictEqual(mundo.foram('/ia/openai/chave'), 2, 'tenta mais uma vez');
}

async function aContaAtual() {
  assert.strictEqual(await carregar().chave.contaAtual(), 'A');
  assert.strictEqual(await carregar({ logado: false }).chave.contaAtual(), '', 'sem ninguém na extensão, não há conta, mesmo com credencial guardada');
  assert.strictEqual(await carregar({ logado: false, uid: '' }).chave.contaAtual(), '');
  const trocou = carregar();
  trocou.uidDaSessao = 'B';
  await assert.rejects(trocou.chave.contaAtual(), { message: 'session_changed' });
}

async function quemOuveSoSabeDoQueFicouPendente() {
  const enviado = carregar();
  await enviado.chave.conferirACopia({ migrar: false });
  assert.strictEqual(enviado.ouvidos, 0, 'chave já enviada não avisa');
  assert.strictEqual(enviado.armazenamento[MARCA]?.ultimos4, 'abcd', 'a cópia está gravada quando a leitura termina');

  const pendente = carregar({ estados: [comDono({ ...DONO, naoEnviada: true })] });
  await pendente.chave.conferirACopia({ migrar: false });
  assert.strictEqual(pendente.ouvidos, 1, 'o aviso sai antes de a leitura terminar');
}

async function oBancoAntigoEFechadoEAsMarcasJaSairam() {
  const mundo = carregar({ armazenado: { pm_chave_openai_versao: 3 } });
  await mundo.chave.conferirACopia();
  assert.strictEqual(mundo.fechamentos, mundo.aberturas);
  assert.ok(!('pm_chave_openai_versao' in mundo.armazenamento), 'a marca antiga já saiu quando a conferência volta');
}

async function aChaveAntigaSeMudaUmaVezSo() {
  const mundo = carregar({ respostas: { '/ia/openai/chave/apagar': [aceita()] }, estados: [comDono(DONO)] });
  await mundo.chave.conferirACopia();
  await mundo.chave.conferirACopia();
  assert.strictEqual(mundo.aberturas, 1, 'depois de limpo, o banco antigo não é reaberto');

  mundo.legado.set('openai', 'sk-que-voltou');
  await mundo.chave.apagar();
  assert.strictEqual(mundo.legado.size, 0, 'apagar limpa o banco antigo mesmo já tendo limpado antes');
}

async function aChaveAntigaSoSaiSeFoiAceita() {
  const mundo = carregar({
    estados: [comDono(SEM_CHAVE)],
    respostas: { '/ia/openai/legado': [{ status: 200, dados: { ok: false } }] },
    legado: { openai: 'sk-antiga' },
  });
  await assert.rejects(mundo.chave.conferirACopia(), { message: 'legacy_key_mismatch' });
  assert.strictEqual(mundo.legado.size, 1);
}

async function semLimparOBancoAntigoNadaSegue() {
  const migrar = carregar({ limpezaFalha: true });
  await assert.rejects(migrar.chave.conferirACopia(), { message: 'o banco não apagou' });

  const apagar = carregar({ limpezaFalha: true, respostas: { '/ia/openai/chave/apagar': [aceita()] } });
  await assert.rejects(apagar.chave.apagar(), { message: 'o banco não apagou' });
  assert.strictEqual(apagar.foram('/ia/openai/chave/apagar'), 0);

  const confirmar = carregar({ limpezaFalha: true, respostas: { '/ia/openai/chave': [aceita()] } });
  await assert.rejects(confirmar.chave.confirmar('sk-nova'), { message: 'o banco não apagou' });
}

async function quemPodeApagar() {
  const respostas = () => ({ '/ia/openai/chave/apagar': [aceita()] });
  const deOutra = carregar({ estados: [comDono({ ...DONO, conta: 'B' })], respostas: respostas(), legado: { openai: 'x' } });
  await assert.rejects(deOutra.chave.apagar(), { message: 'other_account_owner', codigo: 'other_account_owner' });
  assert.strictEqual(deOutra.foram('/ia/openai/chave/apagar'), 0);
  assert.strictEqual(deOutra.legado.size, 1);

  const semDono = carregar({ estados: [recusada(500, 'internal_error')], respostas: respostas() });
  await assert.rejects(semDono.chave.apagar(), { message: 'owner_unavailable' });
  assert.strictEqual(semDono.foram('/ia/openai/chave/apagar'), 0);
}

const sincronizou = () => ({ '/ia/openai/sincronizar': [aceita({ resultado: 'enviada' })] });

async function aSessaoQueMudaNoMeio() {
  const inativa = carregar({ respostas: sincronizou() });
  inativa.sessao.verificarAtiva = () => { throw new Error('inativa'); };
  await assert.rejects(inativa.chave.sincronizar(inativa.sessao, 'A'), { message: 'inativa' });
  assert.strictEqual(inativa.pedidos.length, 0);

  const noToken = carregar({ respostas: sincronizou() });
  noToken.sessao.token = async () => { noToken.armazenamento.pm_user_info = { uid: 'B' }; noToken.uidDaSessao = 'B'; return 'token'; };
  await assert.rejects(noToken.chave.sincronizar(noToken.sessao, 'A'), { motivo: 'expirou' });
  assert.strictEqual(noToken.foram('/ia/openai/sincronizar'), 0, 'o token não sai para a conta que já não é a atual');

  const noEnvio = carregar({ respostas: sincronizou() });
  let conferidas = 0;
  noEnvio.sessao.verificarAtiva = () => { if (++conferidas === 3) throw new Error('caiu durante o envio'); };
  await assert.rejects(noEnvio.chave.sincronizar(noEnvio.sessao, 'A'), { message: 'caiu durante o envio' });
}

async function depoisDeSincronizarACopiaJaEANova() {
  const novo = { ...DONO, versao: 3, ultimos4: 'wxyz' };
  const mundo = carregar({ estados: [comDono(DONO), comDono(DONO), comDono(novo)], respostas: sincronizou() });
  assert.strictEqual(await mundo.chave.sincronizar(mundo.sessao, 'A'), 'enviada');
  assert.strictEqual(mundo.armazenamento[MARCA].ultimos4, 'wxyz');
}

async function aConexaoSemARotaDaChave() {
  const semVersao = { configurada: true, ultimos4: 'abcd', conta: 'A', naoEnviada: false };
  const antiga = carregar({ estados: [comDono(semVersao)], respostas: sincronizou() });
  await assert.rejects(antiga.chave.sincronizar(antiga.sessao, 'A'), { codigo: 'outdated_connection' }, 'resposta sem versão pede atualização');

  const sumiuNaSegunda = carregar({ estados: [comDono(DONO), recusada(404, 'not_found')], respostas: sincronizou() });
  assert.strictEqual(await sumiuNaSegunda.chave.sincronizar(sumiuNaSegunda.sessao, 'A'), null, 'sem a rota e sem pendência, fica para depois');
}

async function duasLeiturasAoMesmoTempoSaoUmaSo() {
  const mundo = carregar();
  await Promise.all([mundo.chave.conferirACopia({ migrar: false }), mundo.chave.conferirACopia({ migrar: false })]);
  assert.strictEqual(mundo.foram('/ia/estado'), 1);
}

async function apagarDevolveOQueSobrou() {
  const respostas = () => ({ '/ia/openai/chave/apagar': [aceita()] });
  const apagou = carregar({ estados: [comDono(DONO), comDono(SEM_CHAVE)], respostas: respostas() });
  assert.strictEqual((await apagou.chave.apagar()).configurada, false);

  const semLeitura = carregar({ estados: [comDono(DONO), recusada(500, 'internal_error')], respostas: respostas() });
  await assert.rejects(semLeitura.chave.apagar(), { message: 'owner_unavailable' });
}

async function cadaPedidoTemOSeuPrazo() {
  const mundo = carregar({ respostas: { '/ia/openai/chave': [aceita()], ...sincronizou() } });
  await mundo.chave.confirmar('sk-nova');
  await mundo.chave.sincronizar(mundo.sessao, 'A');
  const prazos = Object.fromEntries(mundo.pedidos.map(pedido => [pedido.caminho, pedido.prazoMs]));
  assert.deepStrictEqual(prazos, { '/ia/estado': 5000, '/ia/openai/chave': 40000, '/ia/openai/sincronizar': 25000 });
}

(async () => {
  await cadaRecusaTemOSeuMotivo();
  await sessaoExpiradaEFaltaDeResposta();
  await aContaAtual();
  await quemOuveSoSabeDoQueFicouPendente();
  await oBancoAntigoEFechadoEAsMarcasJaSairam();
  await aChaveAntigaSeMudaUmaVezSo();
  await aChaveAntigaSoSaiSeFoiAceita();
  await semLimparOBancoAntigoNadaSegue();
  await quemPodeApagar();
  await aSessaoQueMudaNoMeio();
  await depoisDeSincronizarACopiaJaEANova();
  await aConexaoSemARotaDaChave();
  await duasLeiturasAoMesmoTempoSaoUmaSo();
  await apagarDevolveOQueSobrou();
  await cadaPedidoTemOSeuPrazo();
  terminou = true;
  console.log('test_chave_da_openai_recusas_e_sessao: ok');
})().catch(falha => {
  console.error(falha);
  process.exit(1);
});
