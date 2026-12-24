'use strict';

const assert = require('assert');

const { raiz, textoDaVoz, AGORA, EM, registro, mundo, assentar, retratoComAutomatica, novoPasso, botoes, clicar } = require('./primeiro_envio_de_mentira.js');

const CHEGOU = { chegou: true, guid: 'g-1', corpo: { lang: 'en', deckName: 'Inglês::Frases' } };
const SEM_RESPOSTA = { ok: false, motivo: 'sem_resposta' };
const PERFIL_ABRINDO = { ok: false, motivo: 'anki_ocupado' };

const NOTA_ABERTA = { ok: true };
const RECUSOU = textoDaVoz('ONB-23.naoAbriu');
const ESPERANDO = textoDaVoz('ONB-23.motivoConexao') + textoDaVoz('BRG-38.abrindo');
const LIMITE_MS = 60_000;

const aoRelogio = { agora: 0, marcados: [] };
Date.now = () => AGORA + aoRelogio.agora;
globalThis.setTimeout = (funcao, ms) => { aoRelogio.marcados.push({ funcao, em: aoRelogio.agora + ms }); };

async function avancar(ms) {
  const ate = aoRelogio.agora + ms;
  const proximo = () => aoRelogio.marcados.filter(({ em }) => em <= ate).sort((um, outro) => um.em - outro.em)[0];
  for (let marcado = proximo(); marcado; marcado = proximo()) {
    aoRelogio.marcados.splice(aoRelogio.marcados.indexOf(marcado), 1);
    aoRelogio.agora = Math.max(aoRelogio.agora, marcado.em);
    marcado.funcao();
    await assentar();
  }
  aoRelogio.agora = Math.max(aoRelogio.agora, ate);
}

const abridor = { abriu: true, respondeu: true };
chrome.permissions = { contains: async () => true, request: async () => true };
chrome.runtime = { sendNativeMessage: async (host, { acao }) => (acao === 'abrir' ? { achou: true, abriu: abridor.abriu } : { situacao: 'fechado' }) };
raiz.ConexaoAnki = {
  SITUACAO: { LIGADA: 'ligada', DESLIGADA: 'desligada' },
  conferir: async () => (abridor.respondeu ? 'ligada' : 'desligada'),
  jaConectou: () => mundo.jaConectou,
};
require('../lib/abridor.js');
require('../lib/abrir-o-anki.js');

async function clicarEEsperar(lugar, id) {
  clicar(lugar, textoDaVoz(id));
  await assentar();
}

async function passoComOCartaoEnviado({ jaConectou, resposta }) {
  Object.assign(mundo, { jaConectou, abrirNoAnki: resposta });
  const { desenhar, lugar } = novoPasso();
  desenhar(retratoComAutomatica(EM, CHEGOU), true);
  await assentar();
  registro.pedidos.length = 0;
  return { desenhar, lugar, falha: lugar.querySelector('.bv-falha') };
}

async function semRespostaDizQueAConexaoNaoRespondeuEOfereceAbrir() {
  const { lugar, falha } = await passoComOCartaoEnviado({ jaConectou: true, resposta: SEM_RESPOSTA });
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  assert.strictEqual(falha.hidden, false);
  assert.strictEqual(falha.textContent, textoDaVoz('ONB-23.motivoConexao') + textoDaVoz('BRG-38.abrir'));
}

async function quemNuncaConectouSoLeOTexto() {
  const { lugar, falha } = await passoComOCartaoEnviado({ jaConectou: false, resposta: SEM_RESPOSTA });
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  assert.strictEqual(falha.textContent, textoDaVoz('ONB-23.motivoConexao'));
}

async function comOAnkiRespondendoNaoOfereceAbriLoEPedeUmaVezSo() {
  const { lugar, falha } = await passoComOCartaoEnviado({ jaConectou: true, resposta: PERFIL_ABRINDO });
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  assert.strictEqual(falha.textContent, textoDaVoz('ONB-23.naoAbriu'));
  assert.ok(!botoes(lugar).includes(textoDaVoz('BRG-38.abrir')));
  assert.deepStrictEqual(registro.pedidos, ['abrir:g-1']);
}

async function seOAnkiNaoAbriuNaoPedeANotaDeNovo() {
  const { lugar } = await passoComOCartaoEnviado({ jaConectou: true, resposta: SEM_RESPOSTA });
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  abridor.abriu = false;
  await clicarEEsperar(lugar, 'BRG-38.abrir');
  abridor.abriu = true;
  assert.deepStrictEqual(registro.pedidos, ['abrir:g-1']);
}

async function comOAnkiAbertoEOPerfilAbrindo() {
  const passo = await passoComOCartaoEnviado({ jaConectou: true, resposta: SEM_RESPOSTA });
  await clicarEEsperar(passo.lugar, 'ONB-23.abrirNoAnki');
  registro.pedidos.length = 0;
  mundo.abrirNoAnki = PERFIL_ABRINDO;
  await clicarEEsperar(passo.lugar, 'BRG-38.abrir');
  assert.strictEqual(registro.pedidos.length, 1);
  return passo;
}

async function comOPerfilAbrindoATelaDizAbrindoAteANotaAparecer() {
  const { falha } = await comOAnkiAbertoEOPerfilAbrindo();
  await avancar(3000);
  assert.strictEqual(falha.hidden, false);
  assert.strictEqual(falha.textContent, ESPERANDO);
  mundo.abrirNoAnki = NOTA_ABERTA;
  await avancar(1000);
  assert.strictEqual(registro.pedidos.length, 5);
  assert.strictEqual(falha.hidden, true);
}

async function comOPerfilQueNuncaAbreAEsperaAcabaEm60Segundos() {
  const { falha } = await comOAnkiAbertoEOPerfilAbrindo();
  await avancar(LIMITE_MS - 1);
  assert.strictEqual(registro.pedidos.length, 60);
  assert.strictEqual(falha.textContent, ESPERANDO);
  await avancar(LIMITE_MS);
  assert.strictEqual(registro.pedidos.length, 60);
  assert.strictEqual(falha.textContent, RECUSOU);
}

async function comOAnkiTravadoOLimiteContaOTempoDeCadaPedido() {
  const respostas = respostasNaMao();
  const { lugar, falha } = await passoComOCartaoEnviado({ jaConectou: true });
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  await respostas.dar(0, SEM_RESPOSTA);
  await clicarEEsperar(lugar, 'BRG-38.abrir');
  for (let pedido = 1; pedido < respostas.pedidas(); pedido++) {
    await avancar(10_000);
    await respostas.dar(pedido, PERFIL_ABRINDO);
    await avancar(1000);
  }
  respostas.soltar();
  assert.strictEqual(respostas.pedidas(), 7);
  assert.strictEqual(falha.textContent, RECUSOU);
}

async function sairDoPassoNoMeioDaEsperaParaDePedir() {
  const { desenhar } = await comOAnkiAbertoEOPerfilAbrindo();
  desenhar(retratoComAutomatica(EM, CHEGOU), false);
  await avancar(LIMITE_MS);
  assert.strictEqual(registro.pedidos.length, 1);
}

async function clicarDuranteAEsperaNaoAtrapalhaENemDeixaAviso() {
  const { lugar, falha } = await comOAnkiAbertoEOPerfilAbrindo();
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  assert.strictEqual(falha.textContent, ESPERANDO);
  mundo.abrirNoAnki = NOTA_ABERTA;
  await avancar(1000);
  assert.strictEqual(registro.pedidos.length, 2);
  assert.strictEqual(falha.hidden, true);
}

async function clicarEnquantoOAnkiAbreMantemOAbrindo() {
  const { lugar, falha } = await passoComOCartaoEnviado({ jaConectou: true, resposta: SEM_RESPOSTA });
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  abridor.respondeu = false;
  await clicarEEsperar(lugar, 'BRG-38.abrir');
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  assert.strictEqual(falha.hidden, false);
  assert.strictEqual(falha.textContent, ESPERANDO);
  Object.assign(mundo, { abrirNoAnki: NOTA_ABERTA });
  abridor.respondeu = true;
  await avancar(2000);
  assert.strictEqual(registro.pedidos.length, 2);
  assert.strictEqual(falha.hidden, true);
}

function respostasNaMao() {
  const { pedir } = raiz.ConversaComOAnki;
  const pendentes = [];
  raiz.ConversaComOAnki.pedir = () => new Promise(resolver => { pendentes.push(resolver); });
  return {
    pedidas: () => pendentes.length,
    dar: async (qual, resposta) => { pendentes[qual](resposta); await assentar(); },
    soltar: () => { raiz.ConversaComOAnki.pedir = pedir; },
  };
}

async function comDoisCliques(ordem) {
  const respostas = respostasNaMao();
  const { lugar, falha } = await passoComOCartaoEnviado({ jaConectou: true });
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  for (const [qual, resposta] of ordem) await respostas.dar(qual, resposta);
  respostas.soltar();
  return falha;
}

async function seUmDosDoisCliquesAbriuANotaNaoSobraAviso() {
  for (const ordem of [
    [[0, PERFIL_ABRINDO], [1, NOTA_ABERTA]],
    [[1, NOTA_ABERTA], [0, PERFIL_ABRINDO]],
    [[1, PERFIL_ABRINDO], [0, NOTA_ABERTA]],
    [[0, NOTA_ABERTA], [1, PERFIL_ABRINDO]],
  ]) assert.strictEqual((await comDoisCliques(ordem)).hidden, true, JSON.stringify(ordem));
  const falha = await comDoisCliques([[0, PERFIL_ABRINDO], [1, PERFIL_ABRINDO]]);
  assert.strictEqual(falha.textContent, RECUSOU);
}

async function seANotaJaAbriuOAnkiQueTerminaDeAbrirNaoPedeDeNovo() {
  const respostas = respostasNaMao();
  const { lugar, falha } = await passoComOCartaoEnviado({ jaConectou: true });
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  await respostas.dar(1, SEM_RESPOSTA);
  abridor.respondeu = false;
  await clicarEEsperar(lugar, 'BRG-38.abrir');
  await respostas.dar(0, NOTA_ABERTA);
  assert.strictEqual(falha.hidden, true);
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  assert.strictEqual(respostas.pedidas(), 3);
  abridor.respondeu = true;
  await avancar(2000);
  assert.strictEqual(respostas.pedidas(), 3);
  assert.strictEqual(falha.hidden, true);
  respostas.soltar();
}

async function quemSaiuDoPassoNaoVeOAnkiSaltarDepois() {
  const { desenhar, lugar } = await passoComOCartaoEnviado({ jaConectou: true, resposta: SEM_RESPOSTA });
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  registro.pedidos.length = 0;
  desenhar(retratoComAutomatica(EM, CHEGOU), false);
  await clicarEEsperar(lugar, 'BRG-38.abrir');
  assert.deepStrictEqual(registro.pedidos, []);
}

(async () => {
  await semRespostaDizQueAConexaoNaoRespondeuEOfereceAbrir();
  await quemNuncaConectouSoLeOTexto();
  await comOAnkiRespondendoNaoOfereceAbriLoEPedeUmaVezSo();
  await seOAnkiNaoAbriuNaoPedeANotaDeNovo();
  await comOPerfilAbrindoATelaDizAbrindoAteANotaAparecer();
  await comOPerfilQueNuncaAbreAEsperaAcabaEm60Segundos();
  await comOAnkiTravadoOLimiteContaOTempoDeCadaPedido();
  await sairDoPassoNoMeioDaEsperaParaDePedir();
  await clicarDuranteAEsperaNaoAtrapalhaENemDeixaAviso();
  await clicarEnquantoOAnkiAbreMantemOAbrindo();
  await seUmDosDoisCliquesAbriuANotaNaoSobraAviso();
  await seANotaJaAbriuOAnkiQueTerminaDeAbrirNaoPedeDeNovo();
  await quemSaiuDoPassoNaoVeOAnkiSaltarDepois();
  console.log('boas-vindas: Abrir no Anki do primeiro envio ok');
})().catch(erro => { console.error(erro); process.exit(1); });
