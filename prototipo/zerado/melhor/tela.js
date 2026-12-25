'use strict';

const LANCAMENTO = 'https://github.com/ankitects/anki/releases/download/26.11/';
const INSTALADOR = LANCAMENTO + (/Mac/.test(navigator.userAgent) ? 'anki-26.11-mac-apple.dmg' : 'anki-26.11-win-x64.msi');
const PERMISSOES = { permissions: ['downloads', 'downloads.open'] };
const botao = document.querySelector('button');
const baixados = {};

function mostrar(fase, texto) {
  document.title = `pm-${fase}`;
  botao.textContent = texto;
}

async function terminou(id) {
  for (;;) {
    const [item] = await chrome.downloads.search({ id });
    if (item.state === 'complete') return item;
    if (item.state === 'interrupted') throw new Error(item.error);
    if (item.danger !== 'safe' && item.danger !== 'accepted') document.title = `pm-perigo-${item.danger}`;
    await new Promise(resolve => setTimeout(resolve, 300));
  }
}

async function guardar() {
  if (!await chrome.permissions.request(PERMISSOES)) throw new Error('sem permissão');
  mostrar('baixando', 'Baixando o Anki');
  baixados.conexao = await chrome.downloads.download({ url: chrome.runtime.getURL('perpetualminer.ankiaddon') });
  baixados.anki = await chrome.downloads.download({ url: INSTALADOR });
  await Promise.all([terminou(baixados.conexao), terminou(baixados.anki)]);
  mostrar('abrir', 'Abrir o instalador do Anki');
}

async function abrirOAnki() {
  await chrome.downloads.open(baixados.anki);
  mostrar('ligar', 'Instalei. Ligar o PerpetualMiner');
}

async function conexaoResponde() {
  return fetch('http://127.0.0.1:8766/health').then(resposta => resposta.ok, () => false);
}

async function ligar() {
  await chrome.downloads.open(baixados.conexao);
  mostrar('esperando', 'Agora responda Sim no Anki');
  while (!await conexaoResponde()) await new Promise(resolve => setTimeout(resolve, 1000));
  mostrar('conectado', 'Conectado');
}

const ACOES = { 'pm-guardar': guardar, 'pm-abrir': abrirOAnki, 'pm-ligar': ligar };

botao.addEventListener('click', () => {
  ACOES[document.title]?.().catch(erro => mostrar(`erro ${erro.message}`, 'Não deu certo'));
});
