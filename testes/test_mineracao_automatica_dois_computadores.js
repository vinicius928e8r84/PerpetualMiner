'use strict';

const assert = require('assert');
const test = require('node:test');
const { criarMundoComVideo } = require('./mundo_da_mineracao_automatica.js');

const DIA = 24 * 60 * 60 * 1000;
const FALA = 'The ferry left the harbour.';
const textos = frases => frases.map(f => f.texto).sort();

function comDoisComputadores() {
  const { mundo, computador } = criarMundoComVideo();
  const [A, B] = [computador('A'), computador('B')];
  const fazer = async (acao, opcoes) => {
    const pronto = acao();
    await mundo.correr(opcoes);
    return pronto;
  };
  const ouvir = (pc, texto = FALA) => fazer(() => pc.ouvirAFala(texto));
  const minerarAMao = (pc, texto = FALA) => fazer(() => pc.minerarAMao(texto));
  const abrir = pc => fazer(() => { pc.fecharOPainel(); return pc.abrirOPainel(); });
  const naNuvem = () => textos(mundo.google.frasesDe('u1'));
  const contaDoDia = pc => pc.local.pm_auto_miner_daily?.en.count || 0;
  return { mundo, A, B, fazer, ouvir, minerarAMao, abrir, naNuvem, contaDoDia };
}

test('10 dois computadores minerando sozinhos a mesma fala deixam uma Frase só', async () => {
  const { mundo, A, B, ouvir, abrir, naNuvem } = comDoisComputadores();
  await ouvir(A);
  await abrir(A);
  mundo.tempo += DIA;
  await abrir(B);
  await ouvir(B);
  await abrir(A);
  assert.deepStrictEqual(naNuvem(), [FALA]);
});

test('minerar à mão a fala que o outro computador já tem guarda as duas, como hoje', async () => {
  const { A, B, ouvir, minerarAMao, naNuvem } = comDoisComputadores();
  await ouvir(A);
  await minerarAMao(B);
  assert.deepStrictEqual(naNuvem(), [FALA, FALA]);
});

test('a fala que já está na Nuvem não conta no limite do dia e responde que é repetida', async () => {
  const { A, B, ouvir, contaDoDia } = comDoisComputadores();
  const [doA, doB] = [await ouvir(A), await ouvir(B)];
  assert.deepStrictEqual([doA.action, doB.action, doB.reason], ['saved', 'skip', 'duplicate']);
  assert.deepStrictEqual([contaDoDia(A), contaDoDia(B)], [1, 0]);
  assert.deepStrictEqual(B.local.frases || [], []);
});

test('uma fala diferente da que está na Nuvem continua entrando', async () => {
  const { A, B, ouvir, naNuvem } = comDoisComputadores();
  await ouvir(A);
  await ouvir(B, 'The captain left the harbour.');
  assert.deepStrictEqual(naNuvem(), ['The captain left the harbour.', FALA]);
});

test('a Frase guardada pela versão de hoje, minerada à mão ou sozinha, já segura a repetida', async () => {
  for (const extras of [{}, { autoMiner: true, autoMinerReason: 'i_mais_1', keywords: ['ferry@2'], autoKeyword: true }]) {
    const { mundo, B, ouvir, naNuvem } = comDoisComputadores();
    mundo.google.gravarFrases('u1', [{ id: 1763467200000, texto: FALA, data: '18/11/2025', streaming: 'netflix', idioma: 'Inglês', ...extras }]);
    assert.strictEqual((await ouvir(B)).reason, 'duplicate');
    assert.deepStrictEqual(naNuvem(), [FALA]);
  }
});

test('sem rede a fala é minerada na hora, como hoje', async () => {
  const { mundo, B, ouvir } = comDoisComputadores();
  mundo.falhaDaRede = () => 'não chega';
  assert.strictEqual((await ouvir(B)).action, 'saved');
  assert.deepStrictEqual(textos(B.local.frases), [FALA]);
});

test('com a Nuvem muda a fala é minerada quando o prazo vence, e a tranca do dia fica livre na espera', async () => {
  const { mundo, B, fazer } = comDoisComputadores();
  let resposta = null;
  const daConsulta = p => p.nome.includes(':runQuery');
  await fazer(() => { B.ouvirAFala(FALA).then(r => { resposta = r; }); }, { segurar: daConsulta });
  assert.deepStrictEqual([mundo.pendentes.filter(daConsulta).length, resposta], [1, null]);
  let diaLivre = false;
  await fazer(() => { B.trancas.pedir({ vivo: true }, 'pm-dia', async () => { diaLivre = true; }); }, { segurar: daConsulta });
  assert.strictEqual(diaLivre, true);
  await mundo.vencerOsPrazos({ segurar: daConsulta });
  assert.strictEqual(resposta.action, 'saved');
  assert.deepStrictEqual(textos(B.local.frases), [FALA]);
});

test('sem Conta a mineração automática não fala com a Nuvem', async () => {
  const { mundo, B, ouvir } = comDoisComputadores();
  B.conta = null;
  B.local.pm_user_info = null;
  assert.strictEqual((await ouvir(B)).action, 'saved');
  assert.deepStrictEqual(mundo.google.requisicoes, []);
});

test('minerar à mão nunca pergunta à Nuvem se a fala já existe', async () => {
  const { mundo, B, minerarAMao } = comDoisComputadores();
  await minerarAMao(B);
  assert.deepStrictEqual(mundo.google.requisicoes.map(r => r.metodo), ['PATCH']);
});
