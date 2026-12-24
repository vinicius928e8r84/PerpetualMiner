'use strict';

const { emDia, pendente, desconhecido } = require('./publicacao-decisao.js');
const { ARQUIVO_DA_DESCRICAO, ARQUIVO_DA_FICHA } = require('../ficha-da-loja/ficha.js');
const { diferencasDaFichaPublica, nomesDasDiferencas } = require('../ficha-da-loja/ficha-publica.js');

const NOME = 'Ficha da Chrome Web Store';
const COMANDO = 'git pull --ff-only && node --env-file="$HOME/.config/pm-ficha-loja.env" scripts/ficha-da-loja/sincronizar.js';
const REFAZER = `ela só é sincronizada sob demanda, sem workflow: na VPS, na pasta do clone da main, rode \`${COMANDO}\`; se ele disser que a ficha não mudou, a mudança já foi enviada e está em revisão ou foi recusada pela loja (docs/loja/ficha-automatica.md)`;
const QUEM_MUDA = {
  descricao: { caminhos: [ARQUIVO_DA_DESCRICAO] },
  politica: { caminhos: [ARQUIVO_DA_FICHA] },
  resumo: { caminhos: ['manifest.json'], procura: '"description"' },
  capturas: { caminhos: ['docs/loja'] },
  icone: { caminhos: ['docs/loja'] },
  promoPequena: { caminhos: ['docs/loja'] },
  promoGrande: { caminhos: ['docs/loja'] },
};
const SO_COM_PACOTE = ' O resumo não sai por esse comando, vem do manifest.json do pacote: só muda quando uma versão nova da extensão é publicada e aprovada (docs/loja/publicacao.md).';
const IMAGENS_DA_PASTA = ':(glob)docs/loja/*.png';

const emMilissegundos = segundos => Number(segundos) * 1000;

function quandoMudou(ambiente, campo) {
  const { caminhos, procura } = QUEM_MUDA[campo];
  const alvo = caminhos[0] === 'docs/loja' ? [IMAGENS_DA_PASTA] : caminhos;
  const opcoes = procura ? [`-G${procura}`] : [];
  const hora = ambiente.git('log', '-1', '--first-parent', '-m', '--format=%ct', ...opcoes, '--', ...alvo);
  return hora ? emMilissegundos(hora) : null;
}

async function coletarFicha(ambiente) {
  let publica;
  try {
    publica = await ambiente.fichaPublica();
  } catch (erro) {
    return desconhecido(NOME, `não li a página pública da loja: ${erro.message}`, 'confira a conexão com chromewebstore.google.com e rode este check de novo');
  }
  const diferentes = diferencasDaFichaPublica(ambiente.fichaDoRepositorio(), publica);
  if (!diferentes.length) return emDia(NOME, 'a página pública da loja mostra a descrição, o resumo, a política de privacidade e o número de imagens do repositório');
  const aFazer = diferentes.includes('resumo') ? `${REFAZER}.${SO_COM_PACOTE}` : REFAZER;
  const quando = diferentes.map(campo => quandoMudou(ambiente, campo));
  const detalhe = `a página pública da loja difere do repositório em: ${nomesDasDiferencas(diferentes).join(', ')}`;
  if (quando.some(hora => hora === null)) return desconhecido(NOME, `${detalhe}, e não achei na história da main quando isso mudou`, aFazer);
  return pendente(NOME, detalhe, Math.min(...quando), aFazer);
}

module.exports = { NOME, REFAZER, coletarFicha };
