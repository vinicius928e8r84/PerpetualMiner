'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../lib/voz/catalogo.js');
require('../lib/voz/catalogo-comeco-ia.js');
require('../lib/voz/texto.js');
require('../lib/pedido-ao-anki.js');
require('../painel/painel-comeco-ia-estado.js');

const { ComecoDaIAEstado: E, ConversaComOAnki, textoDaVoz } = globalThis.PerpetualMiner;
const { MOTIVO } = ConversaComOAnki;

const login = (campos = {}) => ({ ok: true, status: 200, dados: { conectada: false, falha: null, acabou: null, entrando: false, ...campos } });
const semResposta = { ok: false, motivo: MOTIVO.SEM_RESPOSTA, codigo: 'rede', status: null, detalhes: 'Failed to fetch' };
const lendo = (...respostas) => respostas.reduce(E.aposLer, E.inicial());
const retrato = (...respostas) => E.retratoDoLogin(lendo(...respostas));

assert.deepStrictEqual(E.retratoDoLogin(E.inicial()), { tela: 'lendo' });
assert.deepStrictEqual(retrato(login()), { tela: 'parada' });
assert.deepStrictEqual(retrato(login({ entrando: true })), { tela: 'esperando' });
assert.deepStrictEqual(retrato(login({ conectada: true })), { tela: 'conectada' });
assert.deepStrictEqual(retrato(login({ conectada: 'sim' })).tela, 'erro', 'só o booleano true conta como conectado');
assert.strictEqual(retrato(login({ conectada: 'sim' })).erro, 'conexao_com_erro');

assert.strictEqual(retrato(login({ entrando: true }), login()).erro, 'nao_terminou', 'a entrada venceu sem resposta');
assert.strictEqual(E.retratoDoLogin(E.aoDesistir(lendo(login({ entrando: true })))).erro, 'nao_terminou', 'a pessoa fechou a aba');
assert.strictEqual(E.retratoDoLogin(E.aposLer(E.aoDesistir(lendo(login({ entrando: true }))), login({ conectada: true }))).tela, 'conectada',
  'fechou a aba e mesmo assim entrou: vale o que a Conexão diz');

for (const falha of ['chatgpt_plan_not_granted', 'chatgpt_access_denied', 'chatgpt_login_failed', 'chatgpt_not_eligible']) {
  assert.strictEqual(retrato(login({ falha })).erro, falha);
}
assert.strictEqual(retrato(login({ falha: 'codigo_que_ainda_nao_existe' })).erro, 'chatgpt_login_failed');
assert.strictEqual(retrato(login({ acabou: 'chatgpt_signed_out' })).erro, 'chatgpt_signed_out');
assert.strictEqual(retrato(login({ acabou: 'chatgpt_signed_out', falha: 'chatgpt_login_failed' })).erro, 'chatgpt_login_failed',
  'a recusa da tentativa de agora diz mais que o login antigo que acabou');

const comPedido = (motivo, extra) => E.aposPedirEntrada(lendo(login()), { ...semResposta, motivo, ...extra });
assert.strictEqual(E.retratoDoLogin(comPedido(MOTIVO.SEM_RESPOSTA)).erro, 'sem_conexao');
assert.strictEqual(E.retratoDoLogin(comPedido(MOTIVO.SEM_RESPOSTA, { codigo: 'sem_prova' })).erro, 'nao_confirmada');
assert.strictEqual(E.retratoDoLogin(comPedido(MOTIVO.ANTIGA)).erro, 'antiga');
assert.strictEqual(E.retratoDoLogin(comPedido(MOTIVO.A_PAREAR)).erro, 'a_parear');
assert.strictEqual(E.retratoDoLogin(comPedido(MOTIVO.RECUSADO)).erro, 'conexao_com_erro',
  'a Conexão que não conseguiu começar o login não é uma recusa da conta');
assert.strictEqual(E.retratoDoLogin(comPedido(MOTIVO.SEM_RESPOSTA)).repetir, 'entrar');
assert.strictEqual(retrato(semResposta).repetir, 'ler');
assert.strictEqual(E.retratoDoLogin(E.aposPedirEntrada(lendo(login()), login())).erro, 'conexao_com_erro', 'resposta sem o endereço do login');

const url = 'https://auth.openai.com/api/accounts/authorize?state=x';
const resposta = dados => ({ ok: true, status: 200, dados });
assert.strictEqual(E.enderecoDoLogin(resposta({ url })), url);
assert.strictEqual(E.enderecoDoLogin(resposta({ url: 'https://evil.exemplo/api/accounts/authorize?state=x' })), null);
assert.strictEqual(E.enderecoDoLogin({ ok: false, dados: { url } }), null);
assert.deepStrictEqual(E.retratoDoLogin(E.aposPedirEntrada(lendo(login()), resposta({ url }))), { tela: 'esperando' });

assert.strictEqual(E.devePerguntarDeNovo(E.inicial()), false);
assert.strictEqual(E.devePerguntarDeNovo(lendo(login())), false);
assert.strictEqual(E.devePerguntarDeNovo(lendo(login({ entrando: true }))), true);
assert.strictEqual(E.devePerguntarDeNovo(E.aoDesistir(lendo(login({ entrando: true })))), true, 'a entrada ainda pode chegar');
assert.strictEqual(E.devePerguntarDeNovo(lendo(login({ entrando: true }), semResposta)), true, 'uma queda no meio não para a conferência');
assert.strictEqual(E.devePerguntarDeNovo(lendo(login({ entrando: true }), login({ falha: 'chatgpt_login_failed' }))), false);

const LINHAS_DA_SPEC = {
  nao_terminou: ['A entrada não terminou.', ['Continuar com o ChatGPT']],
  chatgpt_plan_not_granted: ['Faltou permitir o uso do seu plano.', ['Entrar de novo']],
  chatgpt_access_denied: ['Faltou permitir o uso do seu plano.', ['Entrar de novo']],
  chatgpt_login_failed: ['Não deu para entrar. Se a sua conta é grátis ou Go, ela não serve.', ['Entrar de novo', 'Usar uma chave']],
  chatgpt_not_eligible: ['Essa conta não serve: precisa ser Plus ou Pro.', ['Usar outra conta', 'Seguir sem ele']],
  chatgpt_signed_out: ['Sua entrada no ChatGPT acabou. Seus cartões estão guardados.', ['Entrar de novo']],
  recusada: ['A OpenAI não aceitou esta chave.', ['Colar outra']],
  sem_credito: ['Essa chave está sem crédito na OpenAI.', ['Abrir a OpenAI']],
  openai_fora_do_ar: ['Não consegui falar com a OpenAI. Nada foi perdido.', ['Tentar de novo']],
};
for (const [erro, [texto, botoes]] of Object.entries(LINHAS_DA_SPEC)) {
  const linha = E.linhaDoErro(erro);
  assert.strictEqual([linha.texto, linha.destaque].filter(Boolean).map(id => textoDaVoz(id)).join(' '), texto, erro);
  assert.deepStrictEqual(linha.botoes.map(acao => textoDaVoz(E.ROTULOS[acao])), botoes, erro);
}
assert.strictEqual(textoDaVoz(E.linhaDoErro('chatgpt_login_failed').destaque), 'Se a sua conta é grátis ou Go, ela não serve.');

assert.strictEqual(E.erroDaChave({ motivo: 'recusada', detalhes: 'HTTP 400' }).erro, 'recusada');
assert.strictEqual(E.erroDaChave({ motivo: 'conexao_antiga' }).erro, 'antiga');
assert.strictEqual(E.erroDaChave({ motivo: 'outra_conta_pendente' }).erro, 'conexao_com_erro');
assert.strictEqual(E.erroDaChave({ motivo: 'sem_conexao', detalhes: 'sem resposta' }).detalhes, 'sem resposta');
assert.deepStrictEqual(E.linhaDoErro('motivo_desconhecido'), E.linhaDoErro('conexao_com_erro'));

assert.deepStrictEqual(E.PRECOS, { plus: 'US$ 20', creditoMinimo: 'US$ 5', conferidoEm: '2026-12-25' });

console.log('ok: a tela da IA do começo decide cada estado e cada erro');
