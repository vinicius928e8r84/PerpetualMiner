'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { prepararAPagina, esperar } = require('./painel_de_mentira.js');

const { raiz } = prepararAPagina();
require('../lib/idioma.js');
require('../painel/painel-envio-estado.js');
const { textoDaVoz } = raiz;
const { ESTADO, ESPERA } = raiz.SituacaoDoEnvio;

const trocas = { total: 0 };
const envios = [];
const CORPO = { jobId: 'guardado', lang: 'en', deckName: 'D', teste: true, entries: [] };

raiz.ConversaComOAnki = { MOTIVO: {} };
raiz.EnvioAcompanhado = {
  acompanhar: () => {
    const envio = { aoNaoLer: () => {}, aoMudar: funcao => { envio.quandoMuda = funcao; }, criar: async () => ({ ok: true }), largar: () => {} };
    envios.push(envio);
    return envio;
  },
};
require('../painel/painel-boas-vindas-envio.js');

const assentar = async () => { for (let volta = 0; volta < 12; volta++) await esperar(); };
const botoes = lugar => lugar.querySelectorAll('button').map(botao => botao.textContent);
const clicar = (lugar, nome) => lugar.querySelectorAll('button').find(botao => botao.textContent === nome).disparar('click');

async function comecar() {
  const passo = raiz.PassoDoPrimeiroEnvio.montar({ linhaDaFrase: () => '', aoTrocarAChave: () => { trocas.total += 1; }, aoConcluir: () => {} });
  passo.desenhar({ estado: { automatica: { en: true, ru: false }, progresso: { primeiroEnvio: { corpo: CORPO } } } }, true);
  await assentar();
  return { passo: { lugar: passo.no.children[1] }, envio: envios.at(-1) };
}

const GERAR = textoDaVoz('ENV-25.gerar');
const SEM_FOTOS = { estado: ESTADO.ESPERANDO, espera: ESPERA.FOTOS };
const semFotos = lugar => ({ estado: lugar.dataset.estado, textos: lugar.querySelectorAll('p').map(p => p.textContent), botoes: botoes(lugar) });
const avisoSemFotos = fala => ({ estado: 'sem-fotos', textos: [textoDaVoz('ENV-25.acabaram'), textoDaVoz(fala)], botoes: [GERAR] });

async function esperandoAsFotos(desfecho) {
  const { passo, envio } = await comecar();
  const pedidos = { total: 0 };
  envio.situacao = () => SEM_FOTOS;
  envio.gerarImagens = async () => { pedidos.total += 1; return desfecho; };
  await envio.quandoMuda(SEM_FOTOS, {});
  return { passo, envio, pedidos };
}

test('sem fotos grátis o passo avisa, e só o clique em Gerar imagens (pago) paga', async () => {
  const { passo, envio, pedidos } = await esperandoAsFotos({ ok: true });
  assert.deepStrictEqual(semFotos(passo.lugar), avisoSemFotos('ENV-25.continua'));
  assert.strictEqual(pedidos.total, 0);
  await envio.quandoMuda({ estado: ESTADO.ANDANDO }, {});
  assert.strictEqual(passo.lugar.dataset.estado, 'enviando', 'a cota voltou sozinha');
  await envio.quandoMuda(SEM_FOTOS, {});
  clicar(passo.lugar, GERAR);
  await assentar();
  assert.deepStrictEqual([pedidos.total, passo.lugar.dataset.estado], [1, 'enviando']);
});

test('gerar imagens que não deu volta ao aviso, e sem chave leva à chave', async () => {
  const falhou = await esperandoAsFotos({ falha: 'x' });
  clicar(falhou.passo.lugar, GERAR);
  await assentar();
  assert.deepStrictEqual(semFotos(falhou.passo.lugar), avisoSemFotos('ENV-14.falha'));
  const antes = trocas.total;
  const semChave = await esperandoAsFotos({ semChave: true });
  clicar(semChave.passo.lugar, GERAR);
  await assentar();
  assert.deepStrictEqual([trocas.total, semFotos(semChave.passo.lugar)], [antes + 1, avisoSemFotos('ENV-25.continua')]);
});
