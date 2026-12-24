'use strict';

const assert = require('assert');

const { textoDaVoz, EM, registro, mundo, assentar, retratoComAutomatica, novoPasso, botoes, clicar } = require('./primeiro_envio_de_mentira.js');

const CHEGOU = { chegou: true, guid: 'g-1', corpo: { lang: 'en', deckName: 'Inglês::Frases' } };
const SEM_RESPOSTA = { ok: false, motivo: 'sem_resposta' };
const PERFIL_ABRINDO = { ok: false, motivo: 'anki_ocupado' };

async function comRelogioImediato(fazer) {
  const { setTimeout: deVerdade } = globalThis;
  globalThis.setTimeout = funcao => setImmediate(funcao);
  await fazer().finally(() => { globalThis.setTimeout = deVerdade; });
}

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
  mundo.desfechoDoAbrir = { desfecho: 'nao_abriu' };
  await clicarEEsperar(lugar, 'BRG-38.abrir');
  mundo.desfechoDoAbrir = { desfecho: 'aberto' };
  assert.deepStrictEqual(registro.pedidos, ['abrir:g-1']);
}

async function comOPerfilAindaAbrindoPedeDeNovoAteANotaAparecer() {
  const { lugar, falha } = await passoComOCartaoEnviado({ jaConectou: true, resposta: SEM_RESPOSTA });
  await clicarEEsperar(lugar, 'ONB-23.abrirNoAnki');
  registro.pedidos.length = 0;
  mundo.abrirNoAnki = [PERFIL_ABRINDO, { ok: true }];
  await comRelogioImediato(() => clicarEEsperar(lugar, 'BRG-38.abrir'));
  assert.deepStrictEqual(registro.pedidos, ['abrir:g-1', 'abrir:g-1']);
  assert.strictEqual(falha.hidden, true);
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
  await comOPerfilAindaAbrindoPedeDeNovoAteANotaAparecer();
  await quemSaiuDoPassoNaoVeOAnkiSaltarDepois();
  console.log('boas-vindas: Abrir no Anki do primeiro envio ok');
})().catch(erro => { console.error(erro); process.exit(1); });
